package validate

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"prolang/internal/content"
)

// examplePrefix starts every line an example prints for a step. The app reads
// the same lines (apps/web/src/review/example.ts).
const examplePrefix = "> "

// readExamples reads examples/, one test file for each issue that has an
// example, and checks what can be checked without running it.
func readExamples(ctx context.Context, env Env, p *content.Problem) (map[string][]byte, []Finding) {
	var fs []Finding
	owner := map[string]int{}
	for i, is := range p.Review.Issues {
		ex := is.Example
		if ex == nil {
			continue
		}
		where := fmt.Sprintf("issues[%d].example", i)
		if is.Kind != "mismatch" {
			fs = append(fs, schema(p, "%s: only a mismatch has an example; practice code gives the right output", where)...)
		}
		if k, taken := owner[ex.File]; taken {
			fs = append(fs, schema(p, "%s: %s already belongs to issues[%d]", where, ex.File, k)...)
		}
		owner[ex.File] = i
		if len(ex.Steps) == 0 {
			fs = append(fs, schema(p, "%s: no steps", where)...)
		}
		for k, s := range ex.Steps {
			if strings.TrimSpace(s.Out) == "" || strings.TrimSpace(s.Out) != s.Out || strings.Contains(s.Out, "\n") {
				fs = append(fs, schema(p, "%s.steps[%d]: out %q must be one line without spaces around it", where, k, s.Out)...)
			}
			if strings.Contains(s.Does.Ko+s.Does.En, "`") {
				fs = append(fs, schema(p, "%s.steps[%d]: say what happens in the words of the situation, without code", where, k)...)
			}
		}
	}
	if _, err := os.Stat(filepath.Join(p.Dir, "examples")); err != nil && len(owner) == 0 {
		return nil, fs
	}
	files, f := checkDir(ctx, env, p, dirCheck{name: "examples", imports: true, learner: true})
	fs = append(fs, f...)
	for _, name := range sortedKeys(files) {
		if _, ok := owner[name]; !ok {
			fs = append(fs, schema(p, "examples/%s: no issue has this example", name)...)
		} else if !env.lang().isTest(name) {
			fs = append(fs, schema(p, "examples/%s: test files must be named %s", name, env.lang().testFile())...)
		}
	}
	for i, is := range p.Review.Issues {
		if is.Example != nil && len(files) > 0 && files[is.Example.File] == nil {
			fs = append(fs, schema(p, "issues[%d].example: file %q is not in examples/", i, is.Example.File)...)
		}
	}
	return files, fs
}

// checkExamples runs each example as the browser does. On code/ it must print
// the outputs in problem.json, and on fixed/ as many, not all the same:
// otherwise it shows nothing that is wrong.
func checkExamples(ctx context.Context, env Env, p *content.Problem, code, fixed, examples map[string][]byte) []Finding {
	var fs []Finding
	for i, is := range p.Review.Issues {
		if is.Example == nil {
			continue
		}
		test := map[string][]byte{is.Example.File: examples[is.Example.File]}
		if err := env.lang().testContract(ctx, code, test); err != nil {
			fs = append(fs, Finding{p.ID, "E_TEST_CONTRACT", "examples/: " + err.Error()})
			continue
		}
		var want []string
		for _, s := range is.Example.Steps {
			want = append(want, s.Out)
		}
		got, f := runExample(ctx, env, p, "code", merge(code, test))
		if f != nil {
			fs = append(fs, *f)
			continue
		}
		if !slices.Equal(got, want) {
			fs = append(fs, Finding{p.ID, "E_EXAMPLE", fmt.Sprintf("issues[%d].example: code/ prints %q, problem.json says %q", i, got, want)})
			continue
		}
		after, f := runExample(ctx, env, p, "fixed", merge(fixed, test))
		if f != nil {
			fs = append(fs, *f)
			continue
		}
		if len(after) != len(got) || slices.Equal(after, got) {
			fs = append(fs, Finding{p.ID, "E_EXAMPLE", fmt.Sprintf("issues[%d].example: fixed/ prints %q; it must answer the same steps, at least one of them differently", i, after)})
		}
	}
	return fs
}

// runExample returns what an example prints for its steps.
func runExample(ctx context.Context, env Env, p *content.Problem, dir string, files map[string][]byte) ([]string, *Finding) {
	res, f := toolIn(ctx, env, p, dir, files, opTestResults)
	switch {
	case f != nil:
		return nil, f
	case res.TimedOut:
		return nil, &Finding{p.ID, "E_TIMEOUT", dir + "/ + examples/: " + env.lang().label(opTest) + " exceeded " + env.timeout().String()}
	case res.ExitCode != 0:
		return nil, &Finding{p.ID, "E_EXAMPLE", dir + "/ + examples/: an example prints and checks nothing, but it fails:\n" + clip(env.lang().printed(res)+res.Stderr)}
	}
	var out []string
	for _, line := range strings.Split(env.lang().printed(res), "\n") {
		if s, ok := strings.CutPrefix(line, examplePrefix); ok {
			out = append(out, s)
		}
	}
	return out, nil
}
