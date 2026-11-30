package gotool

import (
	"bytes"
	"context"
	"fmt"
	"go/format"
	"go/parser"
	"go/token"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

// ContractTimeout bounds the `go test -list .` call in CheckTestContract.
const ContractTimeout = 60 * time.Second

var (
	looseTestRe  = regexp.MustCompile(`^\s*func\s+(?:Test|Example|Fuzz|Benchmark)\w*`)
	strictTestRe = regexp.MustCompile(`^func (Test[A-Z0-9_]\w*)\(\w+ \*testing\.T\)`)
)

// CheckGofmt returns the (sorted) names of files that are not gofmt-clean.
// Files that do not parse count as not clean.
func CheckGofmt(files map[string][]byte) []string {
	bad := []string{}
	for _, name := range sortedNames(files) {
		out, err := format.Source(files[name])
		if err != nil || !bytes.Equal(out, files[name]) {
			bad = append(bad, name)
		}
	}
	return bad
}

// CheckImports returns the sorted, de-duplicated import paths not in allowed.
func CheckImports(files map[string][]byte, allowed map[string]bool) []string {
	seen := map[string]bool{}
	for _, name := range sortedNames(files) {
		f, err := parser.ParseFile(token.NewFileSet(), name, files[name], parser.ImportsOnly)
		if err != nil {
			continue // syntax errors surface via gofmt/compile checks
		}
		for _, imp := range f.Imports {
			p, err := strconv.Unquote(imp.Path.Value)
			if err == nil && !allowed[p] {
				seen[p] = true
			}
		}
	}
	bad := make([]string, 0, len(seen))
	for p := range seen {
		bad = append(bad, p)
	}
	sort.Strings(bad)
	return bad
}

// CheckStdImports returns the sorted imports of files that are not in the
// standard library: those whose first path element contains a dot (a module
// path such as example.com/x). Host-only code has no allow-list, but with
// GOFLAGS=-mod=mod and the network open such an import would be downloaded
// and run.
func CheckStdImports(files map[string][]byte) []string {
	seen := map[string]bool{}
	for _, name := range sortedNames(files) {
		f, err := parser.ParseFile(token.NewFileSet(), name, files[name], parser.ImportsOnly)
		if err != nil {
			continue // syntax errors surface via gofmt/compile checks
		}
		for _, imp := range f.Imports {
			p, err := strconv.Unquote(imp.Path.Value)
			if first, _, _ := strings.Cut(p, "/"); err == nil && strings.Contains(first, ".") {
				seen[p] = true
			}
		}
	}
	bad := make([]string, 0, len(seen))
	for p := range seen {
		bad = append(bad, p)
	}
	sort.Strings(bad)
	return bad
}

// CheckTestContract enforces the browser-runner test rules: only top-level
// `func TestXxx(t *testing.T)` declared at column 0, unaliased `testing`
// import, and the strict-regex name set must equal `go test -list .` output.
// testFiles are checked statically; the workspace w must already contain them
// (plus whatever they test) since `go test -list .` runs there with
// ContractTimeout.
func CheckTestContract(ctx context.Context, w *Workspace, testFiles map[string][]byte) error {
	strictNames := map[string]bool{}
	for _, fname := range sortedNames(testFiles) {
		src := testFiles[fname]
		for i, line := range strings.Split(string(src), "\n") {
			if !looseTestRe.MatchString(line) {
				continue
			}
			m := strictTestRe.FindStringSubmatch(line)
			if m == nil {
				return fmt.Errorf("%s:%d: not an allowed test declaration (only column-0 `func TestXxx(t *testing.T)`; no Example/Fuzz/Benchmark/TestMain): %q", fname, i+1, strings.TrimSpace(line))
			}
			strictNames[m[1]] = true
		}
		f, err := parser.ParseFile(token.NewFileSet(), fname, src, parser.ImportsOnly)
		if err != nil {
			return fmt.Errorf("%s: %w", fname, err)
		}
		for _, imp := range f.Imports {
			if p, _ := strconv.Unquote(imp.Path.Value); p == "testing" && imp.Name != nil {
				return fmt.Errorf("%s: `testing` must be imported without an alias (got %q)", fname, imp.Name.Name)
			}
		}
	}

	r := w.Go(ctx, ContractTimeout, "test", "-list", ".")
	if r.TimedOut {
		return fmt.Errorf("go test -list timed out after %v", ContractTimeout)
	}
	if r.ExitCode != 0 {
		return fmt.Errorf("go test -list . failed (exit %d):\n%s%s", r.ExitCode, r.Stdout, r.Stderr)
	}
	listed := map[string]bool{}
	for _, line := range strings.Split(r.Stdout, "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "ok ") || strings.HasPrefix(line, "ok\t") {
			continue
		}
		listed[line] = true
	}
	var missing, extra []string
	for n := range strictNames {
		if !listed[n] {
			missing = append(missing, n)
		}
	}
	for n := range listed {
		if !strictNames[n] {
			extra = append(extra, n)
		}
	}
	if len(missing)+len(extra) > 0 {
		sort.Strings(missing)
		sort.Strings(extra)
		return fmt.Errorf("test names differ from `go test -list .`: found by regex only %v, listed by go only %v", missing, extra)
	}
	return nil
}
