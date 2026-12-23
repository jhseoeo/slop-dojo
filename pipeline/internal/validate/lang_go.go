package validate

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"strings"

	"prolang/internal/content"
	"prolang/internal/gotool"
)

type goLang struct{}

func (goLang) ext() string              { return ".go" }
func (goLang) isTest(name string) bool  { return strings.HasSuffix(name, "_test.go") }
func (goLang) testFile() string         { return "*_test.go" }
func (goLang) lintOps() []op            { return []op{opVet, opLint} }
func (goLang) vetsCode() bool           { return false }
func (goLang) testDecl(n string) string { return fmt.Sprintf("func %s(t *testing.T)", n) }
func (goLang) label(o op) string {
	switch o {
	case opVet:
		return "go vet"
	case opLint:
		return "staticcheck"
	case opTestStrict:
		return "go test -race"
	}
	return "go test"
}

var goArgs = map[op][]string{
	opRun:          {"run", "."},
	opBuild:        {"build", "-o", "/dev/null", "."},
	opCompileTests: {"test", "-count=1", "-run", "^$", "."},
	opTest:         {"test", "-count=1", "."},
	opTestResults:  {"test", "-count=1", "-json", "."},
	opTestStrict:   {"test", "-race", "-count=1", "."},
	opVet:          {"vet", "."},
}

func (goLang) run(ctx context.Context, env Env, files map[string][]byte, o op) (toolResult, error) {
	w, err := gotool.NewWorkspace(files)
	if err != nil {
		return toolResult{}, err
	}
	defer w.Close()
	switch o {
	case opRun:
		return toolResult{CmdResult: w.Go(ctx, env.runTimeout(), goArgs[o]...)}, nil
	case opLint:
		return toolResult{CmdResult: w.Staticcheck(ctx, env.timeout())}, nil
	}
	r := toolResult{CmdResult: w.Go(ctx, env.timeout(), goArgs[o]...)}
	if o == opTestResults {
		r.Failed = failedTests(r.Stdout, r.ExitCode)
	}
	return r, nil
}

// checkFiles: every file is gofmt-clean, imports are on the browser's
// allow-list (host-only dirs: standard library only), comments and string
// literals hold no Hangul (learner dirs) and every file is `package main`.
func (goLang) checkFiles(_ context.Context, env Env, p *content.Problem, c dirCheck, files map[string][]byte) []Finding {
	var fs []Finding
	for _, name := range sortedKeys(files) {
		one := map[string][]byte{name: files[name]}
		path := c.name + "/" + name
		if len(gotool.CheckGofmt(one)) > 0 {
			fs = append(fs, Finding{p.ID, "E_GOFMT", path + ": not gofmt-clean"})
		}
		if c.imports {
			if bad := gotool.CheckImports(one, env.Allowed); len(bad) > 0 {
				fs = append(fs, Finding{p.ID, "E_IMPORT",
					path + ": import not allowed: " + strings.Join(bad, ", ")})
			}
		} else if bad := gotool.CheckStdImports(one); len(bad) > 0 {
			fs = append(fs, Finding{p.ID, "E_IMPORT",
				path + ": import not in the standard library: " + strings.Join(bad, ", ")})
		}
		if c.learner {
			fs = append(fs, hangulFinding(p, path, hangulLines(files[name]))...)
		}
		f, err := parser.ParseFile(token.NewFileSet(), name, files[name], parser.PackageClauseOnly)
		if err != nil {
			fs = append(fs, Finding{p.ID, "E_SCHEMA", path + ": cannot parse package clause: " + err.Error()})
		} else if f.Name.Name != "main" {
			fs = append(fs, Finding{p.ID, "E_SCHEMA", fmt.Sprintf("%s: package %s, want package main", path, f.Name.Name)})
		}
	}
	return fs
}

func (goLang) testContract(ctx context.Context, code, tests map[string][]byte) error {
	w, err := gotool.NewWorkspace(merge(code, tests))
	if err != nil {
		return err
	}
	defer w.Close()
	return gotool.CheckTestContract(ctx, w, tests)
}

// testNames returns the top-level `func Name(t *testing.T)` of tests.
func (goLang) testNames(_ context.Context, tests map[string][]byte) (map[string]bool, error) {
	have := map[string]bool{}
	for _, name := range sortedKeys(tests) {
		f, err := parser.ParseFile(token.NewFileSet(), name, tests[name], 0)
		if err != nil {
			return nil, fmt.Errorf("%s: cannot parse: %v", name, err)
		}
		for _, d := range f.Decls {
			if fn, ok := d.(*ast.FuncDecl); ok && fn.Recv == nil && isTestSignature(fn) {
				have[fn.Name.Name] = true
			}
		}
	}
	return have, nil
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

// testEvent is the part of a `go test -json` line that matters here.
type testEvent struct {
	Action string
	Test   string
	Output string
}

// printed joins the output events of `go test -json`.
func (goLang) printed(r toolResult) string {
	var b strings.Builder
	for _, line := range strings.Split(r.Stdout, "\n") {
		var ev testEvent
		if json.Unmarshal([]byte(line), &ev) == nil && ev.Action == "output" {
			b.WriteString(ev.Output)
		}
	}
	return b.String()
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
