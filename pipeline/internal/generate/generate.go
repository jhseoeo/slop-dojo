// Package generate asks a model for new learning problems, assembles each
// reply as a candidate problem directory, runs the real validators on it,
// retries with the findings as feedback, and atomically moves only fully
// validated candidates into the content tree. Model output is untrusted: its
// file paths are checked before anything is written, and a failed candidate
// leaves nothing behind.
package generate

import (
	"context"
	"embed"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"syscall"
	"text/template"
	"time"
	"unicode/utf8"

	"prolang/internal/content"
	"prolang/internal/llm"
	"prolang/internal/validate"
)

//go:embed prompts/*.md
var promptFS embed.FS

var prompts = template.Must(template.New("").ParseFS(promptFS, "prompts/*.md"))

const systemPrompt = `너는 Go 교육자다. Go 문법은 알지만 AI가 쓴 코드를 읽고 검토하는 법을 배우는 개발자를 위해 표준 수준의 학습 문제를 만든다.
요청한 JSON 스키마에 맞는 응답 하나만 낸다. 텍스트 필드는 모두 한국어로 쓴다.
코드 안 주석과 문자열 리터럴은 영어로 쓴다 (코드는 언어와 무관하게 하나다).
코드는 실무에서 볼 법한 자연스러운 Go로 쓰고, 정답이나 함정을 주석으로 드러내지 않는다.
요청에 적힌 자동 검증 규칙을 모두 지킨다. 응답은 그대로 실행되고 검사된다.`

const defaultAttempts = 3

// Options selects what to generate.
type Options struct {
	Type     string // card|quiz|write|review
	Topic    string // pitfall id for review; concept or pitfall id otherwise
	Count    int    // candidates to generate
	Attempts int    // max attempts per candidate; zero means 3
}

// Outcome lists the written problem ids and the candidates that failed.
type Outcome struct {
	Written     []string
	HumanReview []string // subset of Written that needs a human to read (always empty today)
	Failed      []FailedItem
}

// FailedItem is a candidate that used up its attempts. Attempt is the 1-based
// candidate number within the run; Reason describes the last failure.
type FailedItem struct {
	Attempt int
	Reason  string
}

var topicID = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)

// Generate produces up to opt.Count validated candidates of opt.Type for
// opt.Topic under root/problems. Bad options or an unknown topic fail before
// any model call. A candidate whose attempts all fail is recorded in Failed
// and the run continues; an error is returned only for cancellation or file
// system failures, together with what was done so far.
func Generate(ctx context.Context, m llm.Model, c *content.Catalog, env validate.Env, root string, opt Options) (Outcome, error) {
	if opt.Attempts == 0 {
		opt.Attempts = defaultAttempts
	}
	switch {
	case opt.Type == "review" || opt.Type == "brief":
		// The prompts and reply schema still describe the old review format.
		return Outcome{}, fmt.Errorf("generating %s problems is not yet migrated to the structure/instruction format", opt.Type)
	case ResponseSchema(opt.Type) == nil:
		return Outcome{}, fmt.Errorf("unknown problem type %q (want card|quiz|write|review)", opt.Type)
	case opt.Count < 1:
		return Outcome{}, fmt.Errorf("count %d: must be at least 1", opt.Count)
	case opt.Attempts < 1:
		return Outcome{}, fmt.Errorf("attempts %d: must be at least 1", opt.Attempts)
	case !topicID.MatchString(opt.Topic):
		return Outcome{}, fmt.Errorf("topic %q is not a kebab-case id", opt.Topic)
	}
	g, err := newGenerator(m, c, env, root, opt)
	if err != nil {
		return Outcome{}, err
	}
	var out Outcome
	for i := 1; i <= opt.Count; i++ {
		if g.next > 999 {
			return out, fmt.Errorf("no ids left for %s.%s (max 999)", opt.Type, opt.Topic)
		}
		id := fmt.Sprintf("%s.%s.%03d", opt.Type, opt.Topic, g.next)
		human, reason, err := g.candidate(ctx, id)
		if err != nil {
			return out, err
		}
		if reason != "" {
			out.Failed = append(out.Failed, FailedItem{Attempt: i, Reason: reason})
			continue
		}
		out.Written = append(out.Written, id)
		if human {
			out.HumanReview = append(out.HumanReview, id)
		}
		g.next++
	}
	return out, nil
}

// promptData fills the prompt templates.
type promptData struct {
	ID       string
	Name     string
	Pitfall  bool
	Summary  string
	Concepts string
	Allowed  string
	Existing []string
}

type generator struct {
	m        llm.Model
	env      validate.Env
	root     string
	opt      Options
	cat      *content.Catalog // concepts and pitfalls, for the reference check
	concepts []string
	pitfalls []string
	prereqs  []string // a pitfall topic's concepts (spec §3.6); empty for a concept topic
	data     promptData
	next     int
}

func newGenerator(m llm.Model, c *content.Catalog, env validate.Env, root string, opt Options) (*generator, error) {
	g := &generator{m: m, env: env, root: root, opt: opt,
		cat:      &content.Catalog{Concepts: c.Concepts, Pitfalls: c.Pitfalls},
		pitfalls: []string{}, prereqs: []string{}}
	conceptName := map[string]string{}
	for _, x := range c.Concepts {
		conceptName[x.ID] = x.Name.Ko
	}
	g.data = promptData{ID: opt.Topic, Allowed: allowedList(env.Allowed)}
	if pf, ok := findPitfall(c, opt.Topic); ok {
		g.pitfalls = []string{pf.ID}
		g.concepts = append([]string{}, pf.Concepts...)
		g.prereqs = append([]string{}, pf.Concepts...)
		g.data.Pitfall, g.data.Name, g.data.Summary = true, pf.Name.Ko, pf.Summary.Ko
		var names []string
		for _, id := range pf.Concepts {
			names = append(names, fmt.Sprintf("%s (%s)", id, conceptName[id]))
		}
		g.data.Concepts = strings.Join(names, ", ")
	} else if name, ok := conceptName[opt.Topic]; ok {
		if opt.Type == "review" {
			return nil, fmt.Errorf("review needs a pitfall topic; %q is a concept", opt.Topic)
		}
		g.concepts = []string{opt.Topic}
		g.data.Name = name
	} else {
		return nil, fmt.Errorf("unknown topic %q: not a pitfall or concept id", opt.Topic)
	}

	prefix := opt.Type + "." + opt.Topic + "."
	for _, p := range c.Problems {
		if strings.HasPrefix(p.ID, prefix) {
			g.data.Existing = append(g.data.Existing, summary(p.ID, p.Prompt.Ko))
		}
	}
	next, err := nextNumber(filepath.Join(root, "problems"), prefix)
	if err != nil {
		return nil, err
	}
	g.next = next
	return g, nil
}

func findPitfall(c *content.Catalog, id string) (content.Pitfall, bool) {
	for _, p := range c.Pitfalls {
		if p.ID == id {
			return p, true
		}
	}
	return content.Pitfall{}, false
}

// allowedList is the sorted import allow-list without internal and vendor
// packages, which learner code can never import anyway.
func allowedList(allowed map[string]bool) string {
	var out []string
	for pkg := range allowed {
		segs := strings.Split(pkg, "/")
		if segs[0] == "vendor" || contains(segs, "internal") {
			continue
		}
		out = append(out, pkg)
	}
	sort.Strings(out)
	return strings.Join(out, ", ")
}

func contains(s []string, v string) bool {
	for _, x := range s {
		if x == v {
			return true
		}
	}
	return false
}

// summary is "<id>: <first line of the Korean prompt>" for duplicate avoidance.
func summary(id, prompt string) string {
	line, _, _ := strings.Cut(strings.TrimSpace(prompt), "\n")
	return id + ": " + clip(line, 200)
}

// nextNumber returns 1 + the highest NNN among problems/<prefix>NNN.
func nextNumber(problems, prefix string) (int, error) {
	entries, err := os.ReadDir(problems)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return 0, err
	}
	max := 0
	re := regexp.MustCompile(`^` + regexp.QuoteMeta(prefix) + `([0-9]{3})$`)
	for _, e := range entries {
		if m := re.FindStringSubmatch(e.Name()); m != nil {
			n, _ := strconv.Atoi(m[1])
			if n > max {
				max = n
			}
		}
	}
	return max + 1, nil
}

// candidate runs up to opt.Attempts attempts for one problem id. It returns a
// non-empty reason if every attempt failed, and an error only for
// cancellation or file system failures.
func (g *generator) candidate(ctx context.Context, id string) (human bool, reason string, err error) {
	var feedback []validate.Finding
	var last string
	for a := 1; a <= g.opt.Attempts; a++ {
		if err := ctx.Err(); err != nil {
			return false, "", err
		}
		user, err := g.userMessage(feedback)
		if err != nil {
			return false, "", err
		}
		raw, err := g.m.Complete(ctx, llm.Request{System: systemPrompt, User: user, Schema: ResponseSchema(g.opt.Type)})
		if err != nil {
			if ctx.Err() != nil {
				return false, "", ctx.Err()
			}
			// Refusals and API errors carry nothing to fix; retry with the
			// previous feedback (if any).
			last = "model error: " + err.Error()
			continue
		}
		r, err := decodeResponse(g.opt.Type, raw)
		if err != nil {
			feedback = []validate.Finding{{ProblemID: id, Code: "E_SCHEMA", Message: err.Error()}}
		} else {
			fs, human, err := g.tryWrite(ctx, id, r)
			if err != nil {
				return false, "", err
			}
			if len(fs) == 0 {
				g.data.Existing = append(g.data.Existing, summary(id, r.Prompt))
				return human, "", nil
			}
			feedback = fs
		}
		last = describe(feedback)
	}
	return false, fmt.Sprintf("%d attempt(s) failed; last: %s", g.opt.Attempts, last), nil
}

// userMessage is the type's prompt plus, after a failed attempt, a section
// listing the findings to fix.
func (g *generator) userMessage(feedback []validate.Finding) (string, error) {
	var t strings.Builder
	if err := prompts.ExecuteTemplate(&t, g.opt.Type+".md", g.data); err != nil {
		return "", err
	}
	var b strings.Builder
	b.WriteString(strings.TrimSpace(t.String()) + "\n")
	if len(feedback) > 0 {
		b.WriteString("\n## 이전 시도의 검증 실패\n\n이전 응답은 아래 검증을 통과하지 못했다. 모든 항목을 고친 완성된 응답 전체를 다시 보내라.\n\n")
		for _, f := range feedback {
			msg := strings.ReplaceAll(clip(f.Message, 2000), "\n", "\n  ")
			fmt.Fprintf(&b, "- %s: %s\n", f.Code, msg)
		}
	}
	return b.String(), nil
}

// tryWrite assembles the reply in a temp dir under root, validates it there
// and, if it passes, renames it to root/problems/<id>. It returns the findings
// of a rejected candidate; the temp dir is always removed.
func (g *generator) tryWrite(ctx context.Context, id string, r *response) ([]validate.Finding, bool, error) {
	if fs := g.precheck(id, r); len(fs) > 0 {
		return fs, false, nil
	}
	if err := os.MkdirAll(filepath.Join(g.root, "problems"), 0o755); err != nil {
		return nil, false, err
	}
	// Beside problems/ (content.Load never sees it) and on the same file
	// system, so the final rename is atomic.
	tmp, err := os.MkdirTemp(g.root, ".gen-*")
	if err != nil {
		return nil, false, err
	}
	defer os.RemoveAll(tmp)

	p := g.problem(id, r, filepath.Join(tmp, id))
	if err := writeCandidate(p, r.Files); err != nil {
		var bad *badFileError
		if errors.As(err, &bad) {
			return []validate.Finding{{ProblemID: id, Code: "E_SCHEMA", Message: bad.Error()}}, false, nil
		}
		return nil, false, err
	}
	fs := g.refFindings(p)
	res := validate.ValidateProblem(ctx, g.env, p)
	fs = append(fs, res.Findings...)
	fs = append(fs, validate.CheckI18n(p, false)...)
	if err := ctx.Err(); err != nil {
		return nil, false, err // findings from a cancelled run mean nothing
	}
	if len(fs) > 0 {
		return fs, false, nil
	}
	dst := filepath.Join(g.root, "problems", id)
	if _, err := os.Lstat(dst); err == nil {
		return nil, false, fmt.Errorf("%s appeared while generating; not overwriting", dst)
	}
	if err := os.Rename(p.Dir, dst); err != nil {
		return nil, false, err
	}
	return nil, res.NeedsHumanReview, nil
}

// precheck enforces the path rules and, for review, that every issue names
// the topic pitfall, before anything is written.
func (g *generator) precheck(id string, r *response) []validate.Finding {
	var fs []validate.Finding
	seen := map[string]bool{}
	for _, f := range r.Files {
		if err := checkPath(g.opt.Type, f.Path); err != nil {
			fs = append(fs, validate.Finding{ProblemID: id, Code: "E_SCHEMA", Message: err.Error()})
		} else if key := strings.ToLower(f.Path); seen[key] {
			fs = append(fs, validate.Finding{ProblemID: id, Code: "E_SCHEMA", Message: fmt.Sprintf("path %q: duplicate", f.Path)})
		}
		seen[strings.ToLower(f.Path)] = true // case-insensitive file systems (APFS) would collide
	}
	if g.opt.Type == "review" {
		for i, is := range r.Issues {
			if is.Pitfall != g.opt.Topic {
				fs = append(fs, validate.Finding{ProblemID: id, Code: "E_REF",
					Message: fmt.Sprintf("issues[%d]: pitfall %q, but every issue must name %q", i, is.Pitfall, g.opt.Topic)})
			}
		}
	}
	return fs
}

// problem builds the candidate's problem.json content from the reply.
func (g *generator) problem(id string, r *response, dir string) *content.Problem {
	p := &content.Problem{
		ID:        id,
		Type:      g.opt.Type,
		Status:    "candidate",
		Concepts:  append([]string{}, g.concepts...),
		Pitfalls:  append([]string{}, g.pitfalls...),
		Prereqs:   append([]string{}, g.prereqs...),
		Prompt:    content.Text{Ko: r.Prompt},
		Generated: &content.Provenance{Model: g.m.Name(), At: time.Now().UTC().Format(time.RFC3339)},
		Dir:       dir,
	}
	switch g.opt.Type {
	case "card":
		p.Card = &content.CardSpec{ExpectedOutput: r.ExpectedOutput}
	case "quiz":
		p.Quiz = &content.QuizSpec{Choices: append([]string{}, r.Choices...), Answer: r.Answer,
			Explanation: content.Text{Ko: r.Explanation}}
	case "write":
		p.Write = &content.WriteSpec{Mode: r.Mode, Explanation: content.Text{Ko: r.Explanation}}
	case "review":
		issues := []content.Issue{}
		for _, is := range r.Issues {
			issues = append(issues, content.Issue{Pitfall: is.Pitfall, File: is.File,
				Lines: [2]int{is.StartLine, is.EndLine}, Explanation: content.Text{Ko: is.Explanation}})
		}
		p.Review = &content.ReviewSpec{Issues: issues}
	}
	return p
}

// refFindings runs the catalog cross-checks (id format, references, spec
// shape) on the candidate alone.
func (g *generator) refFindings(p *content.Problem) []validate.Finding {
	cat := *g.cat
	cat.Problems = []*content.Problem{p}
	var fs []validate.Finding
	for _, e := range content.CheckRefs(&cat) {
		if e.Where == p.ID {
			fs = append(fs, validate.Finding{ProblemID: p.ID, Code: e.Code, Message: e.Detail})
		}
	}
	return fs
}

// badFileError is a write failure caused by the reply's file list (a
// non-local path, or two paths naming the same file) rather than by the
// environment; it fails the attempt, not the run.
type badFileError struct {
	path string
	err  error
}

func (e *badFileError) Error() string { return fmt.Sprintf("path %q: cannot write: %v", e.path, e.err) }

// writeCandidate creates p.Dir with the reply's files and problem.json. Paths
// were checked by precheck; IsLocal and O_EXCL are a second line of defense.
func writeCandidate(p *content.Problem, files []fileOut) error {
	if err := os.Mkdir(p.Dir, 0o755); err != nil {
		return err
	}
	for _, f := range files {
		rel := filepath.FromSlash(f.Path)
		if !filepath.IsLocal(rel) {
			return &badFileError{f.Path, errors.New("not a local path")}
		}
		path := filepath.Join(p.Dir, rel)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			if errors.Is(err, fs.ErrExist) || errors.Is(err, syscall.ENOTDIR) {
				return &badFileError{f.Path, err}
			}
			return err
		}
		fh, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
		if errors.Is(err, fs.ErrExist) {
			return &badFileError{f.Path, err}
		}
		if err != nil {
			return err
		}
		_, werr := fh.WriteString(f.Content)
		if err := fh.Close(); werr == nil {
			werr = err
		}
		if werr != nil {
			return werr
		}
	}
	return content.SaveProblem(p)
}

// describe is a one-line summary of findings for FailedItem.Reason.
func describe(fs []validate.Finding) string {
	parts := make([]string, len(fs))
	for i, f := range fs {
		parts[i] = f.Code + " " + strings.ReplaceAll(clip(f.Message, 300), "\n", " ")
	}
	return strings.Join(parts, "; ")
}

// clip shortens s to at most max bytes on a rune boundary.
func clip(s string, max int) string {
	if len(s) <= max {
		return s
	}
	for max > 0 && !utf8.RuneStart(s[max]) {
		max--
	}
	return s[:max] + "...(truncated)"
}
