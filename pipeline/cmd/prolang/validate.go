package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"slices"
	"sync"

	"prolang/internal/content"
	"prolang/internal/gotool"
	"prolang/internal/validate"
)

// commonFlags are the flags shared by validate and approve.
type commonFlags struct {
	root, manifest, lang string
}

func (c *commonFlags) register(fs *flag.FlagSet) {
	fs.StringVar(&c.lang, "lang", "", "go, typescript or python (default: the name of the root directory if it is one of these, else go)")
	fs.StringVar(&c.root, "root", "", "content directory (default <repo>/content/<lang>)")
	fs.StringVar(&c.manifest, "manifest", "", "Go toolchain manifest (default <repo>/toolchain/go/dist/go1.27.4/manifest.json)")
}

// findRepoRoot walks up from dir to the first directory holding a .git entry
// (a directory, or a file in worktrees).
func findRepoRoot(dir string) (string, error) {
	for d := dir; ; d = filepath.Dir(d) {
		if _, err := os.Lstat(filepath.Join(d, ".git")); err == nil {
			return d, nil
		}
		if filepath.Dir(d) == d {
			return "", fmt.Errorf("no .git found above %s; pass --root and --manifest", dir)
		}
	}
}

// languages are the ones content can be in.
var languages = []string{"go", "typescript", "python"}

// resolve fills in default paths; the repo root is only searched for when a
// default is needed.
func (c *commonFlags) resolve() error {
	if c.lang == "" {
		c.lang = "go"
		if base := filepath.Base(c.root); slices.Contains(languages, base) {
			c.lang = base
		}
	}
	if !slices.Contains(languages, c.lang) {
		return fmt.Errorf("--lang %q: want go, typescript or python", c.lang)
	}
	if c.root != "" && c.manifest != "" {
		return nil
	}
	wd, err := os.Getwd()
	if err != nil {
		return err
	}
	repo, err := findRepoRoot(wd)
	if err != nil {
		return err
	}
	if c.root == "" {
		c.root = filepath.Join(repo, "content", c.lang)
	}
	if c.manifest == "" {
		c.manifest = filepath.Join(repo, "toolchain", "go", "dist", "go1.27.4", "manifest.json")
	}
	return nil
}

// session is a loaded catalog plus the validation environment.
type session struct {
	cat  *content.Catalog
	env  validate.Env
	byID map[string]*content.Problem
}

func (c *commonFlags) open() (*session, error) {
	if err := c.resolve(); err != nil {
		return nil, err
	}
	cat, err := content.Load(c.root)
	if err != nil {
		return nil, err
	}
	var allowed map[string]bool
	if c.lang == "go" { // TypeScript has no packages to allow
		allowed, err = gotool.LoadAllowedPackages(c.manifest)
		if errors.Is(err, gotool.ErrNoManifest) {
			return nil, fmt.Errorf("E_NO_MANIFEST: %s not found; run `pnpm toolchain:build` first", c.manifest)
		}
		if err != nil {
			return nil, err
		}
	}
	s := &session{
		cat:  cat,
		env:  validate.Env{Lang: c.lang, Allowed: allowed, Pitfalls: map[string]content.Pitfall{}},
		byID: map[string]*content.Problem{},
	}
	for _, p := range cat.Pitfalls {
		s.env.Pitfalls[p.ID] = p
	}
	for _, p := range cat.Problems {
		s.byID[p.ID] = p
	}
	return s, nil
}

// check runs the validator and the i18n check for one problem.
func (s *session) check(ctx context.Context, p *content.Problem, requireEn bool) validate.Result {
	r := validate.ValidateProblem(ctx, s.env, p)
	r.Findings = append(r.Findings, validate.CheckI18n(p, requireEn)...)
	if r.Findings == nil {
		r.Findings = []validate.Finding{} // JSON: [] not null
	}
	return r
}

// checkAll checks the problems and returns the results in the same order. The
// go command uses every core by itself; the tools that run in Node use one, so
// those problems are checked a few at a time.
func (s *session) checkAll(ctx context.Context, probs []*content.Problem) []validate.Result {
	atOnce := 4
	if s.env.Lang == "go" {
		atOnce = 1
	}
	results := make([]validate.Result, len(probs))
	slots := make(chan struct{}, atOnce)
	var wg sync.WaitGroup
	for i, p := range probs {
		slots <- struct{}{}
		if ctx.Err() != nil {
			break
		}
		wg.Go(func() {
			defer func() { <-slots }()
			results[i] = s.check(ctx, p, p.Status == "approved")
		})
	}
	wg.Wait()
	return results
}

// refErrorsFor returns the catalog's ref errors, restricted to the given
// problem ids when ids is non-empty.
func (s *session) refErrorsFor(ids []string) []content.RefError {
	all := content.CheckRefs(s.cat)
	out := []content.RefError{} // JSON: [] not null
	want := map[string]bool{}
	for _, id := range ids {
		want[id] = true
	}
	for _, e := range all {
		if len(ids) == 0 || want[e.Where] {
			out = append(out, e)
		}
	}
	return out
}

type validateReport struct {
	RefErrors []content.RefError `json:"refErrors"`
	Results   []validate.Result  `json:"results"`
}

func runValidate(args []string, stdout, stderr io.Writer) int {
	fs := flag.NewFlagSet("validate", flag.ContinueOnError)
	fs.SetOutput(stderr)
	fs.Usage = func() {
		fmt.Fprintln(stderr, "usage: prolang validate [--lang LANG] [--root DIR] [--manifest FILE] [--json] [id...]  (flags before ids)")
		fs.PrintDefaults()
	}
	var cf commonFlags
	cf.register(fs)
	asJSON := fs.Bool("json", false, "print one JSON object instead of text")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	ids := fs.Args()

	s, err := cf.open()
	if err != nil {
		fmt.Fprintln(stderr, "error:", err)
		return 1
	}
	probs := s.cat.Problems
	if len(ids) > 0 {
		probs = nil
		for _, id := range ids {
			p, ok := s.byID[id]
			if !ok {
				fmt.Fprintf(stderr, "error: unknown problem id %q\n", id)
				return 1
			}
			probs = append(probs, p)
		}
	}

	rep := validateReport{RefErrors: s.refErrorsFor(ids), Results: []validate.Result{}}
	ctx, stop := interruptContext()
	defer stop()
	failed := len(rep.RefErrors) > 0
	rep.Results = append(rep.Results, s.checkAll(ctx, probs)...)
	if ctx.Err() != nil { // findings from killed commands mean nothing
		fmt.Fprintln(stderr, "error: interrupted; no results reported")
		return 1
	}
	for _, r := range rep.Results {
		failed = failed || len(r.Findings) > 0
	}

	if *asJSON {
		enc := json.NewEncoder(stdout)
		enc.SetIndent("", "  ")
		if err := enc.Encode(rep); err != nil {
			fmt.Fprintln(stderr, "error:", err)
			return 1
		}
	} else {
		printReport(stdout, rep)
	}
	if failed {
		return 1
	}
	return 0
}

func printReport(w io.Writer, rep validateReport) {
	// Group ref errors by location, keeping first-seen order.
	var order []string
	byWhere := map[string][]content.RefError{}
	for _, e := range rep.RefErrors {
		if _, ok := byWhere[e.Where]; !ok {
			order = append(order, e.Where)
		}
		byWhere[e.Where] = append(byWhere[e.Where], e)
	}
	findings := map[string][]validate.Finding{}
	for _, r := range rep.Results {
		findings[r.ProblemID] = r.Findings
	}
	// A problem with ref errors gets one FAIL block holding its findings too.
	for _, where := range order {
		fmt.Fprintf(w, "FAIL %s\n", where)
		for _, e := range byWhere[where] {
			fmt.Fprintf(w, "  %s %s\n", e.Code, e.Detail)
		}
		for _, f := range findings[where] {
			fmt.Fprintf(w, "  %s %s\n", f.Code, f.Message)
		}
	}
	for _, r := range rep.Results {
		if _, done := byWhere[r.ProblemID]; done {
			continue
		}
		switch {
		case len(r.Findings) > 0:
			fmt.Fprintf(w, "FAIL %s\n", r.ProblemID)
			for _, f := range r.Findings {
				fmt.Fprintf(w, "  %s %s\n", f.Code, f.Message)
			}
		case r.NeedsHumanReview:
			fmt.Fprintf(w, "HUMAN %s\n", r.ProblemID)
		default:
			fmt.Fprintf(w, "PASS %s\n", r.ProblemID)
		}
	}
}
