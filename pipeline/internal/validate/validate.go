// Package validate checks generated problems against the content rules: each
// problem type has its own validator, built on a few shared directory checks.
package validate

import (
	"context"
	"fmt"
	"go/parser"
	"go/token"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"

	"prolang/internal/content"
	"prolang/internal/gotool"
)

// Defaults from the Global Constraints.
const (
	defaultTimeout    = 60 * time.Second
	defaultRunTimeout = 10 * time.Second
)

// Env carries what validators need besides the problem itself.
type Env struct {
	Allowed    map[string]bool // importable packages (manifest packages + unsafe)
	Timeout    time.Duration   // per go build/test/vet command; zero means 60s
	RunTimeout time.Duration   // per program run; zero means 10s
	Pitfalls   map[string]content.Pitfall
}

func (e Env) timeout() time.Duration {
	if e.Timeout > 0 {
		return e.Timeout
	}
	return defaultTimeout
}

func (e Env) runTimeout() time.Duration {
	if e.RunTimeout > 0 {
		return e.RunTimeout
	}
	return defaultRunTimeout
}

// Finding is one validation failure.
type Finding struct {
	ProblemID string `json:"problemId"`
	Code      string `json:"code"`    // E_GOFMT, E_IMPORT, E_OUTPUT_MISMATCH, E_TIMEOUT, E_SCHEMA, E_WRONG_BROKEN, ...
	Message   string `json:"message"` // developer-facing detail
}

// Result is the outcome for one problem; no findings means it passed.
type Result struct {
	ProblemID        string    `json:"problemId"`
	Findings         []Finding `json:"findings"`
	NeedsHumanReview bool      `json:"needsHumanReview"` // review (summary question) and brief (conditions) need a human
}

// ValidateProblem dispatches on the problem type.
func ValidateProblem(ctx context.Context, env Env, p *content.Problem) Result {
	r := Result{ProblemID: p.ID}
	switch p.Type {
	case "card":
		if p.Card == nil {
			r.Findings = schema(p, "card problem has no card spec")
		} else {
			r.Findings = validateCard(ctx, env, p)
		}
	case "quiz":
		if p.Quiz == nil {
			r.Findings = schema(p, "quiz problem has no quiz spec")
		} else {
			r.Findings = validateQuiz(ctx, env, p)
		}
	case "write":
		if p.Write == nil {
			r.Findings = schema(p, "write problem has no write spec")
		} else {
			r.Findings = validateWrite(ctx, env, p)
		}
	case "review":
		if p.Review == nil {
			r.Findings = schema(p, "review problem has no review spec")
		} else {
			r.Findings, r.NeedsHumanReview = validateReview(ctx, env, p)
		}
	case "brief":
		if p.Brief == nil {
			r.Findings = schema(p, "brief problem has no brief spec")
		} else {
			r.Findings, r.NeedsHumanReview = validateBrief(ctx, env, p)
		}
	default:
		r.Findings = schema(p, "unknown problem type %q", p.Type)
	}
	return r
}

func schema(p *content.Problem, format string, args ...any) []Finding {
	return []Finding{{ProblemID: p.ID, Code: "E_SCHEMA", Message: fmt.Sprintf(format, args...)}}
}

// dirCheck describes the common checks for one problem subdirectory.
type dirCheck struct {
	name    string // subdirectory of the problem directory, e.g. "example"
	imports bool   // enforce the import allow-list; host-only dirs get standard library only
	learner bool   // shipped to the learner: comments and literals must be English
}

// checkDir reads <p.Dir>/<name>/*.go and applies the common checks: the dir
// has .go files, every file is gofmt-clean, imports are on the allow-list
// (host-only dirs: standard library only), comments and string literals hold
// no Hangul (learner dirs) and every file is `package main`. It returns the
// files for further use; the findings name the offending file.
func checkDir(env Env, p *content.Problem, c dirCheck) (map[string][]byte, []Finding) {
	files, err := gotool.ReadDir(filepath.Join(p.Dir, c.name))
	if err != nil {
		return nil, schema(p, "%s/: cannot read directory: %v", c.name, err)
	}
	if len(files) == 0 {
		return nil, schema(p, "%s/: no .go files", c.name)
	}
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
			if lines := hangulLines(files[name]); len(lines) > 0 {
				fs = append(fs, Finding{p.ID, "E_I18N", fmt.Sprintf(
					"%s:%s: Korean in a comment or string literal; code is shared across languages, write it in English",
					path, joinInts(lines))})
			}
		}
		f, err := parser.ParseFile(token.NewFileSet(), name, files[name], parser.PackageClauseOnly)
		if err != nil {
			fs = append(fs, Finding{p.ID, "E_SCHEMA", path + ": cannot parse package clause: " + err.Error()})
		} else if f.Name.Name != "main" {
			fs = append(fs, Finding{p.ID, "E_SCHEMA", fmt.Sprintf("%s: package %s, want package main", path, f.Name.Name)})
		}
	}
	return files, fs
}

// runMain runs `go run .` on files. It returns stdout and, if the run did not
// produce a usable output, a finding: E_TIMEOUT alone on timeout, otherwise
// E_OUTPUT_MISMATCH for output past gotool.MaxOutputBytes (the browser runner
// limit) or, carrying stderr, for a non-zero exit.
func runMain(ctx context.Context, env Env, p *content.Problem, dir string, files map[string][]byte) (string, *Finding) {
	w, err := gotool.NewWorkspace(files)
	if err != nil {
		return "", &Finding{p.ID, "E_SCHEMA", dir + "/: " + err.Error()}
	}
	defer w.Close()
	res := w.Go(ctx, env.runTimeout(), "run", ".")
	if res.TimedOut {
		return "", &Finding{p.ID, "E_TIMEOUT", fmt.Sprintf("%s/: run exceeded %s", dir, env.runTimeout())}
	}
	if res.Overflow {
		return "", &Finding{p.ID, "E_OUTPUT_MISMATCH",
			fmt.Sprintf("%s/: output exceeds 64 KiB, the browser runner limit", dir)}
	}
	if res.ExitCode != 0 {
		return "", &Finding{p.ID, "E_OUTPUT_MISMATCH",
			fmt.Sprintf("%s/: run failed (exit %d): %s", dir, res.ExitCode, res.Stderr)}
	}
	return res.Stdout, nil
}

func joinInts(ns []int) string {
	parts := make([]string, len(ns))
	for i, n := range ns {
		parts[i] = strconv.Itoa(n)
	}
	return strings.Join(parts, ",")
}

func sortedKeys(m map[string][]byte) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

// rejected reports whether the common checks already found problems; code that
// failed them (unlisted import, not gofmt, wrong package) must not be built or
// run. Later validators reuse this before any execution.
func rejected(fs []Finding) bool { return len(fs) > 0 }
