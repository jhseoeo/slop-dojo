package validate

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"prolang/internal/content"
)

// validateWrite checks a write problem: the hidden tests honor the browser
// runner contract, the solution passes them, every wrong/<n> variant and the
// untouched starter fail them, and the starter at least compiles with them.
func validateWrite(ctx context.Context, env Env, p *content.Problem) []Finding {
	var fs []Finding
	if m := p.Write.Mode; m != "blank" && m != "function" {
		fs = append(fs, schema(p, "write mode %q, want blank or function", m)...)
	}

	starter, f := checkDir(ctx, env, p, dirCheck{name: "starter", imports: true, learner: true})
	fs = append(fs, f...)
	solution, f := checkDir(ctx, env, p, dirCheck{name: "solution", imports: true, learner: true})
	fs = append(fs, f...)
	tests, f := checkDir(ctx, env, p, dirCheck{name: "tests", imports: true, learner: true})
	fs = append(fs, f...)

	wrongs, f := readWrongs(ctx, env, p, true)
	fs = append(fs, f...)
	wrongNames := sortedMapKeys(wrongs)

	// File naming: tests/ holds only test files, learner code none.
	suffix := env.lang().testSuffix()
	for _, name := range sortedKeys(tests) {
		if !strings.HasSuffix(name, suffix) {
			fs = append(fs, schema(p, "tests/%s: test files must end in %s", name, suffix)...)
		}
	}
	code := map[string]map[string][]byte{"starter": starter, "solution": solution}
	for _, n := range wrongNames {
		code["wrong/"+n] = wrongs[n]
	}
	for _, dir := range sortedMapKeys(code) {
		for _, name := range sortedKeys(code[dir]) {
			if strings.HasSuffix(name, suffix) {
				fs = append(fs, schema(p, "%s/%s: learner code must not be a %s file", dir, name, suffix)...)
			}
			if _, clash := tests[name]; clash {
				fs = append(fs, schema(p, "%s/%s: same file name exists in tests/", dir, name)...)
			}
		}
	}
	if rejected(fs) {
		return fs
	}

	// Test contract, checked against solution + tests.
	if err := env.lang().testContract(ctx, solution, tests); err != nil {
		return append(fs, Finding{p.ID, "E_TEST_CONTRACT", err.Error()})
	}

	// Starter: must compile with the tests, and the tests must fail on it.
	res, f2 := toolIn(ctx, env, p, "starter", merge(starter, tests), opCompileTests)
	switch {
	case f2 != nil:
		return append(fs, *f2)
	case res.TimedOut:
		fs = append(fs, Finding{p.ID, "E_TIMEOUT", "starter/: compile check exceeded " + env.timeout().String()})
	case res.ExitCode != 0:
		fs = append(fs, Finding{p.ID, "E_STARTER_BROKEN",
			"starter/ + tests/ do not compile:\n" + clip(res.Stdout+res.Stderr)})
	default:
		res, f2 = toolIn(ctx, env, p, "starter", merge(starter, tests), opTest)
		if f2 != nil {
			return append(fs, *f2)
		}
		if !res.TimedOut && res.ExitCode == 0 {
			fs = append(fs, Finding{p.ID, "E_STARTER_PASSES", "tests pass on the untouched starter/"})
		}
	}

	// Solution must pass.
	res, f2 = toolIn(ctx, env, p, "solution", merge(solution, tests), opTest)
	if f2 != nil {
		return append(fs, *f2)
	}
	switch {
	case res.TimedOut:
		fs = append(fs, Finding{p.ID, "E_TIMEOUT", "solution/: " + env.lang().label(opTest) + " exceeded " + env.timeout().String()})
	case res.ExitCode != 0:
		fs = append(fs, Finding{p.ID, "E_SOLUTION_FAILS",
			fmt.Sprintf("solution/ fails the tests (exit %d):\n%s", res.ExitCode, clip(res.Stdout+res.Stderr))})
	}

	// Every wrong answer must fail (a timeout counts: the browser would too).
	for _, n := range wrongNames {
		files := merge(wrongs[n], tests)
		res, f2 = toolIn(ctx, env, p, "wrong/"+n, files, opCompileTests)
		if f2 != nil {
			return append(fs, *f2)
		}
		if !res.TimedOut && res.ExitCode != 0 {
			fs = append(fs, Finding{p.ID, "E_WRONG_BROKEN",
				fmt.Sprintf("wrong/%s/ + tests/ do not compile (a wrong answer must compile and fail behaviorally):\n%s", n, clip(res.Stdout+res.Stderr))})
			continue
		}
		res, f2 = toolIn(ctx, env, p, "wrong/"+n, files, opTest)
		if f2 != nil {
			return append(fs, *f2)
		}
		if !res.TimedOut && res.ExitCode == 0 {
			fs = append(fs, Finding{p.ID, "E_WRONG_PASSES", fmt.Sprintf("wrong/%s/ passes the tests", n)})
		}
	}
	return fs
}

// readWrongs reads wrong/<n>/: each subdirectory is one wrong answer, and there
// must be at least one. imports enforces the browser's import allow-list.
func readWrongs(ctx context.Context, env Env, p *content.Problem, imports bool) (map[string]map[string][]byte, []Finding) {
	entries, err := os.ReadDir(filepath.Join(p.Dir, "wrong"))
	if err != nil {
		return nil, schema(p, "wrong/: cannot read directory: %v", err)
	}
	var fs []Finding
	wrongs := map[string]map[string][]byte{}
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		files, f := checkDir(ctx, env, p, dirCheck{name: "wrong/" + e.Name(), imports: imports})
		fs = append(fs, f...)
		wrongs[e.Name()] = files
	}
	if len(wrongs) == 0 {
		fs = append(fs, schema(p, "wrong/: needs at least one wrong/<n>/ variant")...)
	}
	return wrongs, fs
}

func merge(a, b map[string][]byte) map[string][]byte {
	out := make(map[string][]byte, len(a)+len(b))
	for k, v := range a {
		out[k] = v
	}
	for k, v := range b {
		out[k] = v
	}
	return out
}

func sortedMapKeys(m map[string]map[string][]byte) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// clip bounds command output included in a finding message.
func clip(s string) string {
	const max = 2000
	if len(s) > max {
		return s[:max] + "\n...(truncated)"
	}
	return s
}
