package validate

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"prolang/internal/content"
	"prolang/internal/gotool"
	"prolang/internal/tstool"
)

// sourceTimeout bounds the commands that only read the text.
const sourceTimeout = 60 * time.Second

type tsLang struct{}

func (tsLang) ext() string              { return ".ts" }
func (tsLang) testSuffix() string       { return ".test.ts" }
func (tsLang) lintOps() []op            { return []op{opVet} }
func (tsLang) vetsCode() bool           { return true }
func (tsLang) testDecl(n string) string { return fmt.Sprintf("test(%q, ...)", n) }
func (tsLang) label(o op) string {
	if o == opVet {
		return "tsc and eslint"
	}
	return "the test run"
}

// run: an unhandled rejection fails the test that made it in every test run,
// so opTestStrict is the same run as opTest.
func (tsLang) run(ctx context.Context, env Env, files map[string][]byte, o op) (toolResult, error) {
	switch o {
	case opRun:
		return tsDo(ctx, env.runTimeout(), "run", files)
	case opBuild, opCompileTests:
		return tsDo(ctx, env.timeout(), "check", files)
	case opVet:
		if r, err := tsDo(ctx, env.timeout(), "check", files); err != nil || r.TimedOut || r.ExitCode != 0 {
			return r, err
		}
		return tsDo(ctx, env.timeout(), "lint", files)
	default:
		return tsDo(ctx, env.timeout(), "test", files)
	}
}

// tsDo runs one command and puts its report in the shape of a finished
// process, so the rules read it as they read go's.
func tsDo(ctx context.Context, timeout time.Duration, command string, files map[string][]byte) (toolResult, error) {
	var rep tstool.Report
	timedOut, err := tstool.Do(ctx, timeout, command, files, &rep)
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

// checkFiles: every file is formatted by prettier with its default options, imports only
// its neighbors (and vitest, in tests), and holds no Hangul (learner dirs). A
// directory with code has a main.ts, the file the runner starts.
func (tsLang) checkFiles(ctx context.Context, _ Env, p *content.Problem, c dirCheck, files map[string][]byte) []Finding {
	var report map[string]tstool.Source
	if timedOut, err := tstool.Do(ctx, sourceTimeout, "source", files, &report); err != nil || timedOut {
		return []Finding{{p.ID, "E_TOOL", fmt.Sprintf("%s/: cannot read the source files: %v", c.name, err)}}
	}
	var fs []Finding
	isTest := func(name string) bool { return strings.HasSuffix(name, tsLang{}.testSuffix()) }
	code := false
	for _, name := range sortedKeys(files) {
		path := c.name + "/" + name
		src := report[name]
		code = code || !isTest(name)
		if src.Error != "" {
			fs = append(fs, Finding{p.ID, "E_SCHEMA", path + ": cannot parse: " + src.Error})
		} else if !src.Formatted {
			fs = append(fs, Finding{p.ID, "E_FORMAT", path + ": not formatted; run prettier on it"})
		}
		for _, spec := range src.Imports {
			neighbor := strings.HasPrefix(spec, "./") && !strings.ContainsAny(spec[2:], "/.")
			if !neighbor && !(isTest(name) && spec == "vitest") {
				fs = append(fs, Finding{p.ID, "E_IMPORT", fmt.Sprintf(
					"%s: import not allowed: %s (only ./name, and vitest in tests)", path, spec)})
			}
		}
		if c.learner {
			fs = append(fs, hangulFinding(p, path, hangulTextLines(files[name]))...)
		}
	}
	if _, ok := files["main.ts"]; code && !ok {
		fs = append(fs, schema(p, "%s/: no main.ts", c.name)...)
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

func (l tsLang) testContract(ctx context.Context, _, tests map[string][]byte) error {
	names, err := l.testNames(ctx, tests)
	if err == nil && len(names) == 0 {
		err = errors.New("no tests")
	}
	return err
}

func (tsLang) testNames(ctx context.Context, tests map[string][]byte) (map[string]bool, error) {
	var n tstool.Names
	if timedOut, err := tstool.Do(ctx, sourceTimeout, "names", tests, &n); err != nil || timedOut {
		return nil, fmt.Errorf("%w: cannot read the test names: %v", errTool, err)
	}
	if len(n.Unsupported) > 0 {
		return nil, fmt.Errorf("every test needs its own name, written as a plain string at the top level or in a describe: %s", strings.Join(n.Unsupported, ", "))
	}
	have := map[string]bool{}
	for _, name := range n.Names {
		have[name] = true
	}
	return have, nil
}
