package validate

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"prolang/internal/content"
	"prolang/internal/gotool"
)

// validateReview checks a review problem against the rules below, in order;
// the first group that fails ends the run. The second result is always true:
// a human must read the summary question.
//
//  1. code/ and fixed/ hold no test file; tests/ and hidden/ hold only
//     test files, with no file name shared between them.
//  2. Issues point at real lines and known pitfalls, their alsoLines belong to
//     no other line list, and every hiddenTests name is a
//     test in hidden/. The code an issue tells the learner
//     to write is the code in fixed/.
//  3. code/ builds and code/ + tests/ pass (E_VISIBLE_FAILS otherwise).
//  4. code/ + hidden/ fail: every mismatch issue is exposed by at least one of
//     its hidden tests (E_NOT_DETECTED) and no failing test is unlisted
//     (E_UNMAPPED_FAILURE).
//  5. fixed/ is clean under the language's lint tools (Go: vet and staticcheck;
//     TypeScript: eslint) and passes tests/ + hidden/ under the strict test run
//     (Go: the race detector) (E_FIXED_NOT_CLEAN).
//  6. Each issue's example prints the outputs written in problem.json on code/
//     and other ones on fixed/ (E_EXAMPLE), see example.go.
//
// In TypeScript code/ must be clean under eslint too (E_TOOL_CATCHES): what a
// common tool points out is not worth asking a person about.
//
// A review of a change across files also has before/, the files before the
// change, checked with rule 2: see checkChange.
//
// A clean review (nothing to fix) has no fixed/: code/ must pass hidden/ (rule 4
// with no listed test) and takes the place of fixed/ in rule 5.
func validateReview(ctx context.Context, env Env, p *content.Problem) ([]Finding, bool) {
	fs := reviewFindings(ctx, env, p)
	return fs, true
}

func reviewFindings(ctx context.Context, env Env, p *content.Problem) []Finding {
	var fs []Finding
	code, f := checkDir(ctx, env, p, dirCheck{name: "code", imports: true, learner: true})
	fs = append(fs, f...)
	tests, f := checkDir(ctx, env, p, dirCheck{name: "tests", imports: true, learner: true})
	fs = append(fs, f...)
	hidden, f := checkDir(ctx, env, p, dirCheck{name: "hidden"})
	fs = append(fs, f...)
	fixed := code
	if len(p.Review.Clean) == 0 {
		fixed, f = checkDir(ctx, env, p, dirCheck{name: "fixed", learner: true})
		fs = append(fs, f...)
	} else if _, err := os.Stat(filepath.Join(p.Dir, "fixed")); err == nil {
		fs = append(fs, schema(p, "fixed/: a review with nothing to fix has no fixed/")...)
	}

	// Rule 1: file naming.
	lang := env.lang()
	for _, d := range []struct {
		dir   string
		files map[string][]byte
		test  bool
	}{{"tests", tests, true}, {"hidden", hidden, true}, {"code", code, false}, {"fixed", fixed, false}} {
		for _, name := range sortedKeys(d.files) {
			isTest := lang.isTest(name)
			switch {
			case d.test && !isTest:
				fs = append(fs, schema(p, "%s/%s: test files must be named %s", d.dir, name, lang.testFile())...)
			case !d.test && isTest:
				fs = append(fs, schema(p, "%s/%s: must not be a %s file", d.dir, name, lang.testFile())...)
			}
		}
	}
	for _, name := range sortedKeys(hidden) {
		if _, clash := tests[name]; clash {
			fs = append(fs, schema(p, "hidden/%s: same file name exists in tests/", name)...)
		}
	}
	var before map[string][]byte
	if p.Review.Change {
		before, f = checkDir(ctx, env, p, dirCheck{name: "before", imports: true, learner: true})
		fs = append(fs, f...)
	} else if _, err := os.Stat(filepath.Join(p.Dir, "before")); err == nil {
		fs = append(fs, schema(p, "before/: only a review with change has before/")...)
	}
	examples, f := readExamples(ctx, env, p)
	fs = append(fs, f...)
	if rejected(fs) {
		return fs
	}

	// Rule 2: issues and hidden test names.
	fs = append(fs, checkIssues(env, p, code)...)
	fs = append(fs, checkAlsoLines(p, code)...)
	fs = append(fs, checkHiddenNames(ctx, env, p, hidden)...)
	fs = append(fs, checkShownFix(p, code, fixed)...)
	if p.Review.Change {
		fs = append(fs, checkChange(p, before, code)...)
	}
	if rejected(fs) {
		return fs
	}
	if p.Review.Change {
		if bs := buildCode(ctx, env, p, "before", before); len(bs) > 0 {
			return append(fs, bs...)
		}
	}

	// Rule 3: code builds, tests/ follow the browser runner's contract and pass.
	if bs := buildCode(ctx, env, p, "code", code); len(bs) > 0 {
		return append(fs, bs...)
	}
	if env.lang().vetsCode() {
		res, f := toolIn(ctx, env, p, "code", code, opVet)
		switch {
		case f != nil:
			return append(fs, *f)
		case res.TimedOut:
			return append(fs, Finding{p.ID, "E_TIMEOUT", "code/: " + env.lang().label(opVet) + " exceeded " + env.timeout().String()})
		case res.ExitCode != 0:
			return append(fs, Finding{p.ID, "E_TOOL_CATCHES", "code/: " + env.lang().label(opVet) + " already points at something:\n" + clip(res.Stdout+res.Stderr)})
		}
	}
	if err := env.lang().testContract(ctx, code, tests); err != nil {
		return append(fs, Finding{p.ID, "E_TEST_CONTRACT", "tests/: " + err.Error()})
	}
	res, f2 := toolIn(ctx, env, p, "tests", merge(code, tests), opTest)
	switch {
	case f2 != nil:
		return append(fs, *f2)
	case res.TimedOut:
		return append(fs, Finding{p.ID, "E_TIMEOUT", "code/ + tests/: " + env.lang().label(opTest) + " exceeded " + env.timeout().String()})
	case res.ExitCode != 0:
		return append(fs, Finding{p.ID, "E_VISIBLE_FAILS", "code/ fails the visible tests in tests/:\n" + clip(res.Stdout+res.Stderr)})
	}

	// Rule 4: the hidden tests expose each mismatch, and only those.
	if hs := checkHidden(ctx, env, p, code, hidden); len(hs) > 0 {
		return append(fs, hs...)
	}

	// Rule 5.
	if cs := checkFixedClean(ctx, env, p, fixed, merge(tests, hidden)); len(cs) > 0 {
		return append(fs, cs...)
	}

	// Rule 6.
	return append(fs, checkExamples(ctx, env, p, code, fixed, examples)...)
}

// checkHiddenNames requires every hiddenTests name to be a test in hidden/.
func checkHiddenNames(ctx context.Context, env Env, p *content.Problem, hidden map[string][]byte) []Finding {
	have, err := env.lang().testNames(ctx, hidden)
	if err != nil {
		return schema(p, "hidden/%v", err)
	}
	var fs []Finding
	for i, is := range p.Review.Issues {
		for _, n := range is.HiddenTests {
			if !have[n] {
				fs = append(fs, schema(p, "issues[%d]: hidden test %q is not a %s in hidden/", i, n, env.lang().testDecl(n))...)
			}
		}
	}
	return fs
}

// checkHidden runs code/ + hidden/ and compares the failing tests with the
// issues' hiddenTests.
func checkHidden(ctx context.Context, env Env, p *content.Problem, code, hidden map[string][]byte) []Finding {
	res, f := toolIn(ctx, env, p, "hidden", merge(code, hidden), opTestResults)
	switch {
	case f != nil:
		return []Finding{*f}
	case res.TimedOut:
		return []Finding{{p.ID, "E_TIMEOUT", "code/ + hidden/: " + env.lang().label(opTest) + " exceeded " + env.timeout().String()}}
	case res.Overflow:
		return schema(p, "code/ + hidden/: test output exceeds %d bytes; hidden tests must be quiet", gotool.MaxOutputBytes)
	}
	failed := res.Failed
	if len(failed) == 0 && res.ExitCode != 0 {
		return schema(p, "code/ + hidden/: %s failed without a failing test (does hidden/ compile?):\n%s", env.lang().label(opTest), clip(res.Stdout+res.Stderr))
	}

	var fs []Finding
	listed := map[string]bool{}
	for i, is := range p.Review.Issues {
		hit := false
		for _, n := range is.HiddenTests {
			listed[n] = true
			hit = hit || failed[n]
		}
		if is.Kind == "mismatch" && !hit {
			fs = append(fs, Finding{p.ID, "E_NOT_DETECTED", fmt.Sprintf(
				"issues[%d]: none of the hidden tests %v fails on code/ (pitfall %s)", i, is.HiddenTests, is.Pitfall)})
		}
	}
	var unmapped []string
	for n := range failed {
		if !listed[n] {
			unmapped = append(unmapped, n)
		}
	}
	sort.Strings(unmapped)
	if len(unmapped) > 0 {
		fs = append(fs, Finding{p.ID, "E_UNMAPPED_FAILURE", fmt.Sprintf(
			"hidden tests fail on code/ but no issue lists them: %s", strings.Join(unmapped, ", "))})
	}
	return fs
}

// checkIssues validates each issue's file, line range and pitfall references.
func checkIssues(env Env, p *content.Problem, code map[string][]byte) []Finding {
	var fs []Finding
	inProblem := map[string]bool{}
	for _, id := range p.Pitfalls {
		inProblem[id] = true
	}
	for i, is := range p.Review.Issues {
		where := fmt.Sprintf("issues[%d]", i)
		src, ok := code[is.File]
		if !ok {
			fs = append(fs, Finding{p.ID, "E_LINES_RANGE", fmt.Sprintf("%s: file %q is not in code/", where, is.File)})
		} else if n := lineCount(src); is.Lines[0] < 1 || is.Lines[0] > is.Lines[1] || is.Lines[1] > n {
			fs = append(fs, Finding{p.ID, "E_LINES_RANGE",
				fmt.Sprintf("%s: lines %v outside 1..%d of %s", where, is.Lines, n, is.File)})
		}
		_, known := env.Pitfalls[is.Pitfall]
		if !inProblem[is.Pitfall] || !known {
			fs = append(fs, Finding{p.ID, "E_REF", fmt.Sprintf("%s: pitfall %q is not in the problem's pitfalls and the catalog", where, is.Pitfall)})
		}
	}
	for i, n := range p.Review.Clean {
		where := fmt.Sprintf("clean[%d]", i)
		if src, ok := code[n.File]; !ok {
			fs = append(fs, Finding{p.ID, "E_LINES_RANGE", fmt.Sprintf("%s: file %q is not in code/", where, n.File)})
		} else if max := lineCount(src); n.Lines[0] < 1 || n.Lines[0] > n.Lines[1] || n.Lines[1] > max {
			fs = append(fs, Finding{p.ID, "E_LINES_RANGE",
				fmt.Sprintf("%s: lines %v outside 1..%d of %s", where, n.Lines, max, n.File)})
		}
	}
	return fs
}

// checkAlsoLines requires every alsoLines entry to be a real line that no
// issue's lines and no other entry claims: the grader decides which issue a
// mark is about from its line alone, before reading what it says.
func checkAlsoLines(p *content.Problem, code map[string][]byte) []Finding {
	var fs []Finding
	type place struct {
		file string
		line int
	}
	taken := map[place]string{}
	for i, is := range p.Review.Issues {
		for n := is.Lines[0]; n <= is.Lines[1]; n++ {
			taken[place{is.File, n}] = fmt.Sprintf("the lines of issues[%d]", i)
		}
	}
	for i, is := range p.Review.Issues {
		for k, a := range is.AlsoLines {
			file := a.File
			if file == "" {
				file = is.File
			}
			src, ok := code[file]
			max := lineCount(src)
			where := fmt.Sprintf("issues[%d].alsoLines[%d]", i, k)
			at := place{file, a.Line}
			if !ok && a.File != "" {
				fs = append(fs, Finding{p.ID, "E_LINES_RANGE", fmt.Sprintf("%s: file %q is not in code/", where, file)})
			} else if a.Line < 1 || a.Line > max {
				fs = append(fs, Finding{p.ID, "E_LINES_RANGE", fmt.Sprintf("%s: line %d outside 1..%d of %s", where, a.Line, max, file)})
			} else if by, ok := taken[at]; ok {
				fs = append(fs, schema(p, "%s: line %d is already in %s", where, a.Line, by)...)
			} else {
				taken[at] = where
			}
			if strings.TrimSpace(a.Why) == "" {
				fs = append(fs, schema(p, "%s: why is empty", where)...)
			}
		}
	}
	return fs
}

// A change is worth choosing files in from three on; past five it takes longer to
// read than to judge.
const minChangeFiles, maxChangeFiles = 3, 5

// checkChange requires the two sides of a change to be one: every file of
// before/ is still in code/ (the screen has no place for a removed file) and at
// least one line differs.
func checkChange(p *content.Problem, before, code map[string][]byte) []Finding {
	var fs []Finding
	if n := len(code); n < minChangeFiles || n > maxChangeFiles {
		fs = append(fs, schema(p, "code/: a change across files has %d..%d files, got %d", minChangeFiles, maxChangeFiles, n)...)
	}
	changed := len(code) != len(before)
	for _, name := range sortedKeys(before) {
		after, ok := code[name]
		if !ok {
			fs = append(fs, schema(p, "before/%s: not in code/; a change cannot remove a file", name)...)
			continue
		}
		changed = changed || string(after) != string(before[name])
	}
	if !changed {
		fs = append(fs, schema(p, "before/: same files as code/; nothing changed")...)
	}
	return fs
}

// checkShownFix requires the fix an issue shows to be the one in fixed/, the
// only one that is run: code quoted in the instruction must be in code/ or
// fixed/, and every line of a code block in the explanation must be in fixed/.
// It cannot tell whether an instruction in plain words works.
func checkShownFix(p *content.Problem, code, fixed map[string][]byte) []Finding {
	squeeze := func(s string) string { return strings.Join(strings.Fields(s), "") }
	in := func(files map[string][]byte, s string) bool {
		for _, src := range files {
			if strings.Contains(squeeze(string(src)), squeeze(s)) {
				return true
			}
		}
		return false
	}
	// Values an instruction may name as a result: "it comes out as `null`".
	values := map[string]bool{"true": true, "false": true, "nil": true, "null": true, "undefined": true}
	var fs []Finding
	for i, is := range p.Review.Issues {
		for _, text := range []string{is.Instruction.Ko, is.Instruction.En} {
			for _, m := range inlineSpan.FindAllStringSubmatch(text, -1) {
				for _, part := range strings.Split(m[1], "...") {
					if !values[part] && !in(code, part) && !in(fixed, part) {
						fs = append(fs, schema(p, "issues[%d].instruction: `%s` is in neither code/ nor fixed/; ask for the fix that fixed/ makes", i, m[1])...)
						break
					}
				}
			}
		}
		for _, text := range []string{is.Explanation.Ko, is.Explanation.En} {
			for _, m := range fencedBlock.FindAllStringSubmatch(text, -1) {
				_, body, _ := strings.Cut(m[1], "\n") // after the language name
				for _, line := range strings.Split(body, "\n") {
					if !strings.HasPrefix(strings.TrimSpace(line), "//") && !in(fixed, line) {
						fs = append(fs, schema(p, "issues[%d].explanation: code block line %q is not in fixed/", i, strings.TrimSpace(line))...)
					}
				}
			}
		}
	}
	return fs
}

func lineCount(b []byte) int {
	n := strings.Count(string(b), "\n")
	if len(b) > 0 && b[len(b)-1] != '\n' {
		n++
	}
	return n
}

// checkFixedClean requires fixed/ to pass the lint tools silently and, together
// with the visible and hidden tests, the strict test run.
func checkFixedClean(ctx context.Context, env Env, p *content.Problem, fixed, allTests map[string][]byte) []Finding {
	var fs []Finding
	dirty := func(step string, res toolResult) {
		switch {
		case res.TimedOut:
			fs = append(fs, Finding{p.ID, "E_TIMEOUT", fmt.Sprintf("fixed/: %s exceeded %s", step, env.timeout())})
		case res.ExitCode != 0 || strings.TrimSpace(res.Stdout+res.Stderr) != "":
			fs = append(fs, Finding{p.ID, "E_FIXED_NOT_CLEAN",
				fmt.Sprintf("fixed/: %s not clean (exit %d):\n%s", step, res.ExitCode, clip(res.Stdout+res.Stderr))})
		}
	}
	for i, lint := range env.lang().lintOps() {
		res, f := toolIn(ctx, env, p, "fixed", fixed, lint)
		if f != nil {
			return append(fs, *f)
		}
		dirty(env.lang().label(lint), res)
		if i == 0 && (res.TimedOut || res.ExitCode != 0) {
			return fs // does not build or vet; the rest would only repeat it
		}
	}

	strict := env.lang().label(opTestStrict)
	res, f := toolIn(ctx, env, p, "fixed", merge(fixed, allTests), opTestStrict)
	if f != nil {
		return append(fs, *f)
	}
	switch {
	case res.TimedOut:
		fs = append(fs, Finding{p.ID, "E_TIMEOUT", "fixed/ + tests/ + hidden/: " + strict + " exceeded " + env.timeout().String()})
	case res.ExitCode != 0:
		fs = append(fs, Finding{p.ID, "E_FIXED_NOT_CLEAN",
			"fixed/ + tests/ + hidden/: " + strict + " fails:\n" + clip(res.Stdout+res.Stderr)})
	}
	return fs
}

// buildCode checks that the files of dir compile: E_TIMEOUT on a timeout,
// E_SCHEMA with the compiler output otherwise.
func buildCode(ctx context.Context, env Env, p *content.Problem, dir string, files map[string][]byte) []Finding {
	res, f := toolIn(ctx, env, p, dir, files, opBuild)
	switch {
	case f != nil:
		return []Finding{*f}
	case res.TimedOut:
		return []Finding{{p.ID, "E_TIMEOUT", dir + "/: compile check exceeded " + env.timeout().String()}}
	case res.ExitCode != 0:
		return []Finding{{p.ID, "E_SCHEMA", dir + "/ does not compile:\n" + clip(res.Stdout+res.Stderr)}}
	}
	return nil
}
