package validate

import (
	"context"
	"errors"
	"fmt"
	"path/filepath"
	"strings"
	"time"

	"prolang/internal/content"
	"prolang/internal/gotool"
	"prolang/internal/nodetool"
)

// sourceTimeout bounds the commands that only read the text.
const sourceTimeout = 60 * time.Second

// nodeLang is a language whose tools run in Node: package nodetool.
type nodeLang struct {
	host       nodetool.Host
	suffix     string // of source files; the file the runner starts is main + suffix
	test       func(name string) bool
	testGlob   string
	decl       string // fmt pattern with the test's name
	formatter  string
	checks     string // what opVet runs
	strict     string // the command for opTestStrict
	namesRule  string // which tests the browser runner can count
	importRule string
	// mayImport tells whether a file may import spec. neighbors are the
	// problem's own files without their suffix.
	mayImport func(spec string, inTest bool, neighbors map[string]bool) bool
}

var tsLang = nodeLang{
	host:      nodetool.TypeScript,
	suffix:    ".ts",
	test:      func(name string) bool { return strings.HasSuffix(name, ".test.ts") },
	testGlob:  "*.test.ts",
	decl:      "test(%q, ...)",
	formatter: "prettier",
	checks:    "tsc and eslint",
	// An unhandled rejection fails the test that made it in every test run.
	strict:     "test",
	namesRule:  "written as a plain string at the top level or in a describe",
	importRule: "only ./name, and vitest in tests",
	mayImport: func(spec string, inTest bool, _ map[string]bool) bool {
		neighbor := strings.HasPrefix(spec, "./") && !strings.ContainsAny(spec[2:], "/.")
		return neighbor || inTest && spec == "vitest"
	},
}

var pyLang = nodeLang{
	host:       nodetool.Python,
	suffix:     ".py",
	test:       func(name string) bool { return strings.HasPrefix(name, "test_") && strings.HasSuffix(name, ".py") },
	testGlob:   "test_*.py",
	decl:       "def %s() -> None",
	formatter:  "ruff format",
	checks:     "pyright and ruff",
	strict:     "strict",
	namesRule:  "written as a plain def at the top level, without a decorator",
	importRule: "only the problem's own files, pytest in tests, and the standard modules listed in lang_node.go",
	mayImport: func(spec string, inTest bool, neighbors map[string]bool) bool {
		return pyModules[spec] || neighbors[spec] || inTest && spec == "pytest"
	},
}

// pyModules are the standard modules a Python problem may import. All of them
// work in the browser: what needs threads, sockets, processes or a time zone
// database is not here. packages/py-runner/src/harness.py loads them ahead.
var pyModules = func() map[string]bool {
	m := map[string]bool{}
	for _, n := range strings.Fields(`
		abc asyncio bisect collections collections.abc contextlib copy csv dataclasses datetime decimal enum
		functools hashlib heapq io itertools json logging math operator pathlib random re secrets statistics
		string sys tempfile textwrap time types typing unicodedata uuid`) {
		m[n] = true
	}
	return m
}()

func (l nodeLang) ext() string              { return l.suffix }
func (l nodeLang) isTest(name string) bool  { return l.test(name) }
func (l nodeLang) testFile() string         { return l.testGlob }
func (l nodeLang) lintOps() []op            { return []op{opVet} }
func (l nodeLang) vetsCode() bool           { return true }
func (l nodeLang) testDecl(n string) string { return fmt.Sprintf(l.decl, n) }
func (l nodeLang) label(o op) string {
	if o == opVet {
		return l.checks
	}
	return "the test run"
}

func (l nodeLang) printed(r toolResult) string { return r.Stdout }

func (l nodeLang) run(ctx context.Context, env Env, files map[string][]byte, o op) (toolResult, error) {
	switch o {
	case opRun:
		return l.do(ctx, env.runTimeout(), "run", files)
	case opBuild, opCompileTests:
		return l.do(ctx, env.timeout(), "check", files)
	case opVet:
		if r, err := l.do(ctx, env.timeout(), "check", files); err != nil || r.TimedOut || r.ExitCode != 0 {
			return r, err
		}
		return l.do(ctx, env.timeout(), "lint", files)
	case opTestStrict:
		return l.do(ctx, env.timeout(), l.strict, files)
	default:
		return l.do(ctx, env.timeout(), "test", files)
	}
}

// do runs one command and puts its report in the shape of a finished
// process, so the rules read it as they read go's.
func (l nodeLang) do(ctx context.Context, timeout time.Duration, command string, files map[string][]byte) (toolResult, error) {
	var rep nodetool.Report
	timedOut, err := l.host.Do(ctx, timeout, command, files, &rep)
	if err != nil {
		return toolResult{}, fmt.Errorf("%w: %w", errTool, err)
	}
	r := toolResult{CmdResult: gotool.CmdResult{
		ExitCode: rep.ExitCode, Stdout: rep.Stdout, Stderr: rep.Stderr, TimedOut: timedOut, Overflow: rep.Truncated,
	}}
	for _, d := range rep.Diagnostics {
		r.ExitCode = 1
		r.Stderr += d.String() + "\n"
	}
	for _, m := range rep.Messages {
		r.ExitCode = 1
		r.Stderr += m + "\n"
	}
	if len(rep.Tests) > 0 { // none ran: the files broke first, which no test is to blame for
		r.Failed = map[string]bool{}
		for _, n := range rep.Names.Names {
			r.Failed[n] = true
		}
		for _, t := range rep.Tests {
			if t.Passed {
				delete(r.Failed, t.Name)
			} else {
				r.Stderr += "FAIL " + t.Name + "\n" + t.Output + "\n"
			}
		}
	}
	return r, nil
}

// checkFiles: every file is formatted, imports only what the language allows
// (importRule), and holds no Hangul (learner dirs). A directory with code has a
// main file, the one the runner starts.
func (l nodeLang) checkFiles(ctx context.Context, _ Env, p *content.Problem, c dirCheck, files map[string][]byte) []Finding {
	var report map[string]nodetool.Source
	if timedOut, err := l.host.Do(ctx, sourceTimeout, "source", files, &report); err != nil || timedOut {
		return []Finding{{p.ID, "E_TOOL", fmt.Sprintf("%s/: cannot read the source files: %v", c.name, err)}}
	}
	var fs []Finding
	neighbors := map[string]bool{}
	for _, pattern := range []string{"*/*", "*/*/*"} { // code/main.py, wrong/1/main.py
		paths, _ := filepath.Glob(filepath.Join(p.Dir, pattern+l.suffix))
		for _, path := range paths {
			neighbors[strings.TrimSuffix(filepath.Base(path), l.suffix)] = true
		}
	}
	code := false
	for _, name := range sortedKeys(files) {
		path := c.name + "/" + name
		src := report[name]
		code = code || !l.test(name)
		if src.Error != "" {
			fs = append(fs, Finding{p.ID, "E_SCHEMA", path + ": cannot be used: " + src.Error})
		} else if !src.Formatted {
			fs = append(fs, Finding{p.ID, "E_FORMAT", path + ": not formatted; run " + l.formatter + " on it"})
		}
		for _, spec := range src.Imports {
			if !l.mayImport(spec, l.test(name), neighbors) {
				fs = append(fs, Finding{p.ID, "E_IMPORT", fmt.Sprintf("%s: import not allowed: %s (%s)", path, spec, l.importRule)})
			}
		}
		if c.learner {
			fs = append(fs, hangulFinding(p, path, hangulTextLines(files[name]))...)
		}
	}
	if _, ok := files["main"+l.suffix]; code && !ok {
		fs = append(fs, schema(p, "%s/: no main%s", c.name, l.suffix)...)
	}
	return fs
}

// hangulTextLines returns the lines of src that hold Hangul anywhere: a name in
// Hangul is no more use to an English reader than a comment.
func hangulTextLines(src []byte) []int {
	var lines []int
	for i, line := range strings.Split(string(src), "\n") {
		if strings.ContainsFunc(line, isHangul) {
			lines = append(lines, i+1)
		}
	}
	return lines
}

func (l nodeLang) testContract(ctx context.Context, _, tests map[string][]byte) error {
	names, err := l.testNames(ctx, tests)
	if err == nil && len(names) == 0 {
		err = errors.New("no tests")
	}
	return err
}

func (l nodeLang) testNames(ctx context.Context, tests map[string][]byte) (map[string]bool, error) {
	var n nodetool.Names
	if timedOut, err := l.host.Do(ctx, sourceTimeout, "names", tests, &n); err != nil || timedOut {
		return nil, fmt.Errorf("%w: cannot read the test names: %v", errTool, err)
	}
	if len(n.Unsupported) > 0 {
		return nil, fmt.Errorf("every test needs its own name, %s: %s", l.namesRule, strings.Join(n.Unsupported, ", "))
	}
	have := map[string]bool{}
	for _, name := range n.Names {
		have[name] = true
	}
	return have, nil
}
