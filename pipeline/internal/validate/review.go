package validate

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"prolang/internal/content"
	"prolang/internal/gotool"
)

// vetPos matches a vet diagnostic position such as `./main.go:12:2:`.
var vetPos = regexp.MustCompile(`(?m)^(?:vet: )?(\S+?\.go):(\d+):`)

// validateReview checks a review problem: code/ compiles, every issue points
// at real lines and a known pitfall, each pitfall is detectable at the marked
// lines (vet/race/test; static needs a human), and fixed/ is clean.
func validateReview(ctx context.Context, env Env, p *content.Problem) ([]Finding, bool) {
	var fs []Finding
	if len(p.Review.Issues) == 0 {
		fs = append(fs, schema(p, "review has no issues")...)
	}

	code, f := checkDir(env, p, dirCheck{name: "code", imports: true, learner: true})
	fs = append(fs, f...)
	fixed, f := checkDir(env, p, dirCheck{name: "fixed", learner: true})
	fs = append(fs, f...)
	detect, f := readDetect(env, p)
	fs = append(fs, f...)

	// File naming: detect/ holds only _test.go files, code and fixed none.
	for _, name := range sortedKeys(detect) {
		if !strings.HasSuffix(name, "_test.go") {
			fs = append(fs, schema(p, "detect/%s: test files must end in _test.go", name)...)
		}
	}
	for _, d := range []struct {
		dir   string
		files map[string][]byte
	}{{"code", code}, {"fixed", fixed}} {
		dir, files := d.dir, d.files
		for _, name := range sortedKeys(files) {
			if strings.HasSuffix(name, "_test.go") {
				fs = append(fs, schema(p, "%s/%s: must not be a _test.go file", dir, name)...)
			}
			if _, clash := detect[name]; clash {
				fs = append(fs, schema(p, "%s/%s: same file name exists in detect/", dir, name)...)
			}
		}
	}
	if rejected(fs) {
		return fs, false
	}

	// code/ must compile (not vet: vet pitfalls make vet fail by design).
	res, f2 := goIn(ctx, env, p, "code", code, "build", "-o", "/dev/null", ".")
	switch {
	case f2 != nil:
		return append(fs, *f2), false
	case res.TimedOut:
		return append(fs, Finding{p.ID, "E_TIMEOUT", "code/: compile check exceeded " + env.timeout().String()}), false
	case res.ExitCode != 0:
		return append(fs, Finding{p.ID, "E_SCHEMA", "code/ does not compile:\n" + clip(res.Stdout+res.Stderr)}), false
	}

	issueFs, kinds := checkIssues(env, p, code)
	fs = append(fs, issueFs...)
	if len(issueFs) == 0 {
		fs = append(fs, detectPitfalls(ctx, env, p, code, detect, kinds)...)
	}
	fs = append(fs, checkFixedClean(ctx, env, p, fixed, detect)...)
	return fs, len(kinds["static"]) > 0
}

// readDetect loads detect/ if it exists and has .go files; otherwise nil.
func readDetect(env Env, p *content.Problem) (map[string][]byte, []Finding) {
	files, err := gotool.ReadDir(filepath.Join(p.Dir, "detect"))
	if err != nil && !os.IsNotExist(err) {
		return nil, schema(p, "detect/: cannot read directory: %v", err)
	}
	if len(files) == 0 {
		return nil, nil
	}
	return checkDir(env, p, dirCheck{name: "detect"})
}

// checkIssues validates each issue's file, line range and pitfall references,
// and returns the issues grouped by detection kind.
func checkIssues(env Env, p *content.Problem, code map[string][]byte) ([]Finding, map[string][]content.Issue) {
	var fs []Finding
	kinds := map[string][]content.Issue{}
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
			continue
		}
		kinds[is.Kind] = append(kinds[is.Kind], is) // Task 2 rewrites validation
	}
	return fs, kinds
}

func lineCount(b []byte) int {
	n := strings.Count(string(b), "\n")
	if len(b) > 0 && b[len(b)-1] != '\n' {
		n++
	}
	return n
}

// detectPitfalls runs one detection per kind present among the issues.
func detectPitfalls(ctx context.Context, env Env, p *content.Problem, code, detect map[string][]byte, kinds map[string][]content.Issue) []Finding {
	var fs []Finding
	for _, kind := range sortedIssueKinds(kinds) {
		switch kind {
		case "vet":
			fs = append(fs, detectVet(ctx, env, p, code, kinds[kind])...)
		case "race", "test":
			fs = append(fs, detectByTest(ctx, env, p, code, detect, kind)...)
		case "static":
			// No automatic detection; a human confirms it.
		default:
			fs = append(fs, schema(p, "unknown detection %q", kind)...)
		}
	}
	return fs
}

func sortedIssueKinds(m map[string][]content.Issue) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func detectVet(ctx context.Context, env Env, p *content.Problem, code map[string][]byte, issues []content.Issue) []Finding {
	res, f := goIn(ctx, env, p, "code", code, "vet", ".")
	if f != nil {
		return []Finding{*f}
	}
	if res.TimedOut {
		return []Finding{{p.ID, "E_TIMEOUT", "code/: go vet exceeded " + env.timeout().String()}}
	}
	out := res.Stdout + res.Stderr
	type pos struct {
		file string
		line int
	}
	var positions []pos
	for _, m := range vetPos.FindAllStringSubmatch(out, -1) {
		n, _ := strconv.Atoi(m[2])
		positions = append(positions, pos{filepath.Base(m[1]), n})
	}
	var fs []Finding
	for _, is := range issues {
		inside := false
		for _, ps := range positions {
			if ps.file == is.File && ps.line >= is.Lines[0] && ps.line <= is.Lines[1] {
				inside = true
			}
		}
		switch {
		case inside:
		case len(positions) > 0:
			fs = append(fs, Finding{p.ID, "E_DETECTED_OUTSIDE",
				fmt.Sprintf("go vet reports outside %s:%d-%d (pitfall %s):\n%s", is.File, is.Lines[0], is.Lines[1], is.Pitfall, clip(out))})
		default:
			fs = append(fs, Finding{p.ID, "E_NOT_DETECTED",
				fmt.Sprintf("go vet reports nothing for %s:%d-%d (pitfall %s)", is.File, is.Lines[0], is.Lines[1], is.Pitfall)})
		}
	}
	return fs
}

// detectByTest runs code/ + detect/ for a race or test pitfall: the tests must
// fail (and, for race, the race detector must say so).
func detectByTest(ctx context.Context, env Env, p *content.Problem, code, detect map[string][]byte, kind string) []Finding {
	if len(detect) == 0 {
		return schema(p, "detect/ is required for %s detection but has no files", kind)
	}
	files := merge(code, detect)
	res, f := goIn(ctx, env, p, "detect", files, "test", "-count=1", "-run", "^$", ".")
	switch {
	case f != nil:
		return []Finding{*f}
	case res.TimedOut:
		return []Finding{{p.ID, "E_TIMEOUT", "detect/: compile check exceeded " + env.timeout().String()}}
	case res.ExitCode != 0:
		return schema(p, "detect/ does not compile with code/:\n%s", clip(res.Stdout+res.Stderr))
	}
	args := []string{"test", "-count=1", "."}
	if kind == "race" {
		args = []string{"test", "-race", "-count=1", "."}
	}
	res, f = goIn(ctx, env, p, "detect", files, args...)
	if f != nil {
		return []Finding{*f}
	}
	out := res.Stdout + res.Stderr
	switch {
	case res.TimedOut:
		return []Finding{{p.ID, "E_TIMEOUT", fmt.Sprintf("detect/: go %s exceeded %s", strings.Join(args, " "), env.timeout())}}
	case res.ExitCode == 0:
		return []Finding{{p.ID, "E_NOT_DETECTED", fmt.Sprintf("detect/ tests pass on code/ (%s pitfall not exposed)", kind)}}
	case kind == "race" && !strings.Contains(out, "WARNING: DATA RACE"):
		return []Finding{{p.ID, "E_NOT_DETECTED", "detect/ tests fail on code/ but no data race was reported:\n" + clip(out)}}
	}
	return nil
}

// checkFixedClean requires fixed/ to pass vet and staticcheck silently and,
// when detect/ exists, to pass the detect tests under the race detector.
func checkFixedClean(ctx context.Context, env Env, p *content.Problem, fixed, detect map[string][]byte) []Finding {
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

	if len(detect) > 0 {
		res, f := goIn(ctx, env, p, "fixed", merge(fixed, detect), "test", "-race", "-count=1", ".")
		if f != nil {
			return append(fs, *f)
		}
		switch {
		case res.TimedOut:
			fs = append(fs, Finding{p.ID, "E_TIMEOUT", "fixed/ + detect/: go test -race exceeded " + env.timeout().String()})
		case res.ExitCode != 0:
			fs = append(fs, Finding{p.ID, "E_FIXED_NOT_CLEAN",
				"fixed/ + detect/: go test -race fails:\n" + clip(res.Stdout+res.Stderr)})
		}
	}
	return fs
}
