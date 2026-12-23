package validate

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"prolang/internal/content"
	"prolang/internal/gotool"
)

// validateBrief checks a brief problem. CheckRefs already checked its shape;
// an optional code/ gets the common directory checks and must build, and the
// optional proof (briefProof) must hold. A brief always needs a human to read
// its conditions, so the second result is true.
func validateBrief(ctx context.Context, env Env, p *content.Problem) ([]Finding, bool) {
	files, err := gotool.ReadDir(filepath.Join(p.Dir, "code"), env.lang().ext())
	if err != nil && !os.IsNotExist(err) {
		return schema(p, "code/: cannot read directory: %v", err), true
	}
	var fs []Finding
	if len(files) > 0 {
		code, f := checkDir(ctx, env, p, dirCheck{name: "code", imports: true, learner: true})
		if rejected(f) {
			return f, true
		}
		fs = buildCode(ctx, env, p, code)
	}
	for _, d := range []string{"tests", "hidden", "wrong", "fixed"} {
		if _, err := os.Stat(filepath.Join(p.Dir, d)); err == nil {
			return append(fs, briefProof(ctx, env, p)...), true
		}
	}
	return fs, true
}

// briefProof shows that the conditions matter. wrong/<n>/ is what an AI may
// write when a condition is left out of the request, fixed/ is what it writes
// when all are stated. None of it is shipped.
//
//  1. Every wrong/<n>/ is clean under the vet step and passes tests/, the tests one
//     would write from the request alone (E_VISIBLE_FAILS): neither tools nor
//     ordinary tests point at the missing condition.
//  2. Every wrong/<n>/ fails hidden/ (E_WRONG_PASSES).
//  3. fixed/ is clean and passes both (E_FIXED_NOT_CLEAN).
func briefProof(ctx context.Context, env Env, p *content.Problem) []Finding {
	tests, fs := checkDir(ctx, env, p, dirCheck{name: "tests"})
	hidden, f := checkDir(ctx, env, p, dirCheck{name: "hidden"})
	fs = append(fs, f...)
	fixed, f := checkDir(ctx, env, p, dirCheck{name: "fixed"})
	fs = append(fs, f...)
	wrongs, f := readWrongs(ctx, env, p, false)
	fs = append(fs, f...)
	if n := len(p.Brief.Conditions); len(wrongs) > 0 && len(wrongs) < n {
		fs = append(fs, schema(p, "wrong/: %d variants for %d conditions, want at least one each", len(wrongs), n)...)
	}

	suffix := env.lang().testSuffix()
	code := map[string]map[string][]byte{"fixed": fixed}
	for n, files := range wrongs {
		code["wrong/"+n] = files
	}
	for _, dir := range sortedMapKeys(code) {
		for _, name := range sortedKeys(code[dir]) {
			if strings.HasSuffix(name, suffix) {
				fs = append(fs, schema(p, "%s/%s: must not be a %s file", dir, name, suffix)...)
			}
		}
	}
	for _, d := range []struct {
		dir   string
		files map[string][]byte
	}{{"tests", tests}, {"hidden", hidden}} {
		for _, name := range sortedKeys(d.files) {
			if !strings.HasSuffix(name, suffix) {
				fs = append(fs, schema(p, "%s/%s: test files must end in %s", d.dir, name, suffix)...)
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

	for _, n := range sortedMapKeys(wrongs) {
		fs = append(fs, checkBriefWrong(ctx, env, p, "wrong/"+n, wrongs[n], tests, hidden)...)
	}
	return append(fs, checkFixedClean(ctx, env, p, fixed, merge(tests, hidden))...)
}

// checkBriefWrong checks rules 1 and 2 of briefProof for one variant.
func checkBriefWrong(ctx context.Context, env Env, p *content.Problem, dir string, code, tests, hidden map[string][]byte) []Finding {
	for _, step := range []struct {
		what, failCode string
		files          map[string][]byte
		op             op
	}{
		{env.lang().label(opVet), "E_WRONG_BROKEN", code, opVet},
		{"tests/", "E_VISIBLE_FAILS", merge(code, tests), opTest},
	} {
		res, f := toolIn(ctx, env, p, dir, step.files, step.op)
		switch {
		case f != nil:
			return []Finding{*f}
		case res.TimedOut:
			return []Finding{{p.ID, "E_TIMEOUT", fmt.Sprintf("%s/: %s exceeded %s", dir, step.what, env.timeout())}}
		case res.ExitCode != 0:
			return []Finding{{p.ID, step.failCode, fmt.Sprintf(
				"%s/: %s already catches the missing condition:\n%s", dir, step.what, clip(res.Stdout+res.Stderr))}}
		}
	}
	res, f := toolIn(ctx, env, p, dir, merge(code, hidden), opTestResults)
	switch {
	case f != nil:
		return []Finding{*f}
	case res.TimedOut:
		return []Finding{{p.ID, "E_TIMEOUT", fmt.Sprintf("%s/ + hidden/: %s exceeded %s", dir, env.lang().label(opTest), env.timeout())}}
	case res.ExitCode == 0:
		return []Finding{{p.ID, "E_WRONG_PASSES", dir + "/ passes the hidden tests: leaving the condition out changes nothing"}}
	case len(res.Failed) == 0:
		return []Finding{{p.ID, "E_WRONG_BROKEN", fmt.Sprintf(
			"%s/ + hidden/: %s failed without a failing test (does hidden/ compile?):\n%s", dir, env.lang().label(opTest), clip(res.Stdout+res.Stderr))}}
	}
	return nil
}
