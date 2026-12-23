package validate

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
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
//  1. code/ and fixed/ hold no _test.go file; tests/ and hidden/ hold only
//     _test.go files, with no file name shared between them.
//  2. Issues point at real lines and known pitfalls, their alsoLines belong to
//     no other line list, and every hiddenTests name is a
//     `func Name(t *testing.T)` in hidden/. The code an issue tells the learner
//     to write is the code in fixed/.
//  3. code/ builds and code/ + tests/ pass (E_VISIBLE_FAILS otherwise).
//  4. code/ + hidden/ fail: every mismatch issue is exposed by at least one of
//     its hidden tests (E_NOT_DETECTED) and no failing test is unlisted
//     (E_UNMAPPED_FAILURE).
//  5. fixed/ is clean under vet and staticcheck and passes tests/ + hidden/
//     with the race detector (E_FIXED_NOT_CLEAN).
//
// A clean review (nothing to fix) has no fixed/: code/ must pass hidden/ (rule 4
// with no listed test) and takes the place of fixed/ in rule 5.
func validateReview(ctx context.Context, env Env, p *content.Problem) ([]Finding, bool) {
	fs := reviewFindings(ctx, env, p)
	return fs, true
}

func reviewFindings(ctx context.Context, env Env, p *content.Problem) []Finding {
	var fs []Finding
	code, f := checkDir(env, p, dirCheck{name: "code", imports: true, learner: true})
	fs = append(fs, f...)
	tests, f := checkDir(env, p, dirCheck{name: "tests", imports: true, learner: true})
	fs = append(fs, f...)
	hidden, f := checkDir(env, p, dirCheck{name: "hidden"})
	fs = append(fs, f...)
	fixed := code
	if len(p.Review.Clean) == 0 {
		fixed, f = checkDir(env, p, dirCheck{name: "fixed", learner: true})
		fs = append(fs, f...)
	} else if _, err := os.Stat(filepath.Join(p.Dir, "fixed")); err == nil {
		fs = append(fs, schema(p, "fixed/: a review with nothing to fix has no fixed/")...)
	}

	// Rule 1: file naming.
	for _, d := range []struct {
		dir   string
		files map[string][]byte
		test  bool
	}{{"tests", tests, true}, {"hidden", hidden, true}, {"code", code, false}, {"fixed", fixed, false}} {
		for _, name := range sortedKeys(d.files) {
			isTest := strings.HasSuffix(name, "_test.go")
			switch {
			case d.test && !isTest:
				fs = append(fs, schema(p, "%s/%s: test files must end in _test.go", d.dir, name)...)
			case !d.test && isTest:
				fs = append(fs, schema(p, "%s/%s: must not be a _test.go file", d.dir, name)...)
			}
		}
	}
	for _, name := range sortedKeys(hidden) {
		if _, clash := tests[name]; clash {
			fs = append(fs, schema(p, "hidden/%s: same file name exists in tests/", name)...)
		}
	}
	if rejected(fs) {
		return fs
	}

	// Rule 2: issues and hidden test names.
	fs = append(fs, checkIssues(env, p, code)...)
	fs = append(fs, checkAlsoLines(p, code)...)
	fs = append(fs, checkHiddenNames(p, hidden)...)
	fs = append(fs, checkShownFix(p, code, fixed)...)
	if rejected(fs) {
		return fs
	}

	// Rule 3: code builds, tests/ follow the browser runner's contract and pass.
	if bs := buildCode(ctx, env, p, code); len(bs) > 0 {
		return append(fs, bs...)
	}
	w, err := gotool.NewWorkspace(merge(code, tests))
	if err != nil {
		return append(fs, schema(p, "code+tests: %v", err)...)
	}
	cerr := gotool.CheckTestContract(ctx, w, tests)
	w.Close()
	if cerr != nil {
		return append(fs, Finding{p.ID, "E_TEST_CONTRACT", "tests/: " + cerr.Error()})
	}
	res, f2 := goIn(ctx, env, p, "tests", merge(code, tests), "test", "-count=1", ".")
	switch {
	case f2 != nil:
		return append(fs, *f2)
	case res.TimedOut:
		return append(fs, Finding{p.ID, "E_TIMEOUT", "code/ + tests/: go test exceeded " + env.timeout().String()})
	case res.ExitCode != 0:
		return append(fs, Finding{p.ID, "E_VISIBLE_FAILS", "code/ fails the visible tests in tests/:\n" + clip(res.Stdout+res.Stderr)})
	}

	// Rule 4: the hidden tests expose each mismatch, and only those.
	if hs := checkHidden(ctx, env, p, code, hidden); len(hs) > 0 {
		return append(fs, hs...)
	}

	// Rule 5.
	return append(fs, checkFixedClean(ctx, env, p, fixed, merge(tests, hidden))...)
}

// checkHiddenNames requires every hiddenTests name to be a top-level
// `func Name(t *testing.T)` in hidden/.
func checkHiddenNames(p *content.Problem, hidden map[string][]byte) []Finding {
	have := map[string]bool{}
	for _, name := range sortedKeys(hidden) {
		f, err := parser.ParseFile(token.NewFileSet(), name, hidden[name], 0)
		if err != nil {
			return schema(p, "hidden/%s: cannot parse: %v", name, err)
		}
		for _, d := range f.Decls {
			if fn, ok := d.(*ast.FuncDecl); ok && fn.Recv == nil && isTestSignature(fn) {
				have[fn.Name.Name] = true
			}
		}
	}
	var fs []Finding
	for i, is := range p.Review.Issues {
		for _, n := range is.HiddenTests {
			if !have[n] {
				fs = append(fs, schema(p, "issues[%d]: hidden test %q is not a func %s(t *testing.T) in hidden/", i, n, n)...)
			}
		}
	}
	return fs
}

func isTestSignature(fn *ast.FuncDecl) bool {
	if !strings.HasPrefix(fn.Name.Name, "Test") {
		return false
	}
	ps := fn.Type.Params.List
	if len(ps) != 1 || len(ps[0].Names) > 1 || fn.Type.Results != nil {
		return false
	}
	star, ok := ps[0].Type.(*ast.StarExpr)
	if !ok {
		return false
	}
	sel, ok := star.X.(*ast.SelectorExpr)
	if !ok {
		return false
	}
	pkg, ok := sel.X.(*ast.Ident)
	return ok && pkg.Name == "testing" && sel.Sel.Name == "T"
}

// checkHidden runs code/ + hidden/ and compares the failing tests with the
// issues' hiddenTests.
func checkHidden(ctx context.Context, env Env, p *content.Problem, code, hidden map[string][]byte) []Finding {
	res, f := goIn(ctx, env, p, "hidden", merge(code, hidden), "test", "-count=1", "-json", ".")
	switch {
	case f != nil:
		return []Finding{*f}
	case res.TimedOut:
		return []Finding{{p.ID, "E_TIMEOUT", "code/ + hidden/: go test exceeded " + env.timeout().String()}}
	case res.Overflow:
		return schema(p, "code/ + hidden/: test output exceeds %d bytes; hidden tests must be quiet", gotool.MaxOutputBytes)
	}
	failed := failedTests(res.Stdout, res.ExitCode)
	if len(failed) == 0 && res.ExitCode != 0 {
		return schema(p, "code/ + hidden/: go test failed without a failing test (does hidden/ compile?):\n%s", clip(res.Stdout+res.Stderr))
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

// testEvent is the part of a `go test -json` line that matters here.
type testEvent struct {
	Action string
	Test   string
}

// failedTests returns the top-level tests that failed in `go test -json`
// output. Subtests are left out: their parent fails with them. If the binary
// died (a panic) without any test being reported failed, the test that was
// running last is the one that failed. Lines that are not JSON are skipped.
func failedTests(out string, exitCode int) map[string]bool {
	failed := map[string]bool{}
	var running []string
	sc := bufio.NewScanner(strings.NewReader(out))
	sc.Buffer(make([]byte, 0, 64<<10), 1<<20)
	for sc.Scan() {
		var ev testEvent
		if json.Unmarshal(sc.Bytes(), &ev) != nil || ev.Test == "" || strings.Contains(ev.Test, "/") {
			continue
		}
		switch ev.Action {
		case "run":
			running = append(running, ev.Test)
		case "fail":
			failed[ev.Test] = true
			running = removeName(running, ev.Test)
		case "pass", "skip":
			running = removeName(running, ev.Test)
		}
	}
	if len(failed) == 0 && exitCode != 0 && len(running) > 0 {
		failed[running[len(running)-1]] = true
	}
	return failed
}

func removeName(s []string, name string) []string {
	out := s[:0]
	for _, x := range s {
		if x != name {
			out = append(out, x)
		}
	}
	return out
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
		max := lineCount(code[is.File])
		for k, a := range is.AlsoLines {
			where := fmt.Sprintf("issues[%d].alsoLines[%d]", i, k)
			at := place{is.File, a.Line}
			if a.Line < 1 || a.Line > max {
				fs = append(fs, Finding{p.ID, "E_LINES_RANGE", fmt.Sprintf("%s: line %d outside 1..%d of %s", where, a.Line, max, is.File)})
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
	values := map[string]bool{"true": true, "false": true, "nil": true, "null": true}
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

// checkFixedClean requires fixed/ to pass vet and staticcheck silently and,
// together with the visible and hidden tests, the race detector.
func checkFixedClean(ctx context.Context, env Env, p *content.Problem, fixed, allTests map[string][]byte) []Finding {
	var fs []Finding
	dirty := func(step string, res gotool.CmdResult) {
		switch {
		case res.TimedOut:
			fs = append(fs, Finding{p.ID, "E_TIMEOUT", fmt.Sprintf("fixed/: %s exceeded %s", step, env.timeout())})
		case res.ExitCode != 0 || strings.TrimSpace(res.Stdout+res.Stderr) != "":
			fs = append(fs, Finding{p.ID, "E_FIXED_NOT_CLEAN",
				fmt.Sprintf("fixed/: %s not clean (exit %d):\n%s", step, res.ExitCode, clip(res.Stdout+res.Stderr))})
		}
	}
	w, err := gotool.NewWorkspace(fixed)
	if err != nil {
		return schema(p, "fixed/: %v", err)
	}
	vet := w.Go(ctx, env.timeout(), "vet", ".")
	dirty("go vet", vet)
	if vet.TimedOut || vet.ExitCode != 0 {
		w.Close()
		return fs // does not build or vet; the rest would only repeat it
	}
	dirty("staticcheck", w.Staticcheck(ctx, env.timeout()))
	w.Close()

	res, f := goIn(ctx, env, p, "fixed", merge(fixed, allTests), "test", "-race", "-count=1", ".")
	if f != nil {
		return append(fs, *f)
	}
	switch {
	case res.TimedOut:
		fs = append(fs, Finding{p.ID, "E_TIMEOUT", "fixed/ + tests/ + hidden/: go test -race exceeded " + env.timeout().String()})
	case res.ExitCode != 0:
		fs = append(fs, Finding{p.ID, "E_FIXED_NOT_CLEAN",
			"fixed/ + tests/ + hidden/: go test -race fails:\n" + clip(res.Stdout+res.Stderr)})
	}
	return fs
}

// buildCode checks that the files of code/ compile: E_TIMEOUT on a timeout,
// E_SCHEMA with the compiler output otherwise. Vet is not run, since some
// pitfalls make vet fail by design.
func buildCode(ctx context.Context, env Env, p *content.Problem, code map[string][]byte) []Finding {
	res, f := goIn(ctx, env, p, "code", code, "build", "-o", "/dev/null", ".")
	switch {
	case f != nil:
		return []Finding{*f}
	case res.TimedOut:
		return []Finding{{p.ID, "E_TIMEOUT", "code/: compile check exceeded " + env.timeout().String()}}
	case res.ExitCode != 0:
		return []Finding{{p.ID, "E_SCHEMA", "code/ does not compile:\n" + clip(res.Stdout+res.Stderr)}}
	}
	return nil
}
