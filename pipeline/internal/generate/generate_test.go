package generate

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"prolang/internal/content"
	"prolang/internal/gotool"
	"prolang/internal/llm"
	"prolang/internal/validate"
)

const testdata = "../../testdata"

// setup copies catalog-ok into a temp root (inside its own parent so tests can
// check nothing lands next to root) and returns the root, catalog and env.
func setup(t *testing.T) (string, *content.Catalog, validate.Env) {
	t.Helper()
	root := filepath.Join(t.TempDir(), "go")
	copyTree(t, filepath.Join(testdata, "catalog-ok"), root)
	c, err := content.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	allowed, err := gotool.LoadAllowedPackages(filepath.Join(testdata, "manifest.json"))
	if err != nil {
		t.Fatal(err)
	}
	env := validate.Env{Allowed: allowed, Pitfalls: map[string]content.Pitfall{}}
	for _, p := range c.Pitfalls {
		env.Pitfalls[p.ID] = p
	}
	return root, c, env
}

func copyTree(t *testing.T, src, dst string) {
	t.Helper()
	err := filepath.Walk(src, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(src, path)
		target := filepath.Join(dst, rel)
		if info.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		b, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		return os.WriteFile(target, b, 0o644)
	})
	if err != nil {
		t.Fatal(err)
	}
}

// files reads <dir>/<sub>/*.go for each sub into response file entries.
func files(t *testing.T, dir string, subs ...string) []map[string]string {
	t.Helper()
	var out []map[string]string
	for _, sub := range subs {
		fs, err := gotool.ReadDir(filepath.Join(dir, sub), ".go")
		if err != nil {
			t.Fatal(err)
		}
		for name, b := range fs {
			out = append(out, map[string]string{"path": sub + "/" + name, "content": string(b)})
		}
	}
	return out
}

func mustJSON(t *testing.T, v any) json.RawMessage {
	t.Helper()
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func cardReply(t *testing.T) json.RawMessage {
	return mustJSON(t, map[string]any{
		"prompt":         "map은 키로 값을 찾는다. 없는 키를 읽으면 zero value가 나온다.",
		"files":          files(t, filepath.Join(testdata, "catalog-ok/problems/card.maps.001"), "example"),
		"expectedOutput": "2\n0 false\n",
	})
}

func load(t *testing.T, root, id string) *content.Problem {
	t.Helper()
	c, err := content.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	for _, p := range c.Problems {
		if p.ID == id {
			return p
		}
	}
	t.Fatalf("problem %s not written", id)
	return nil
}

// assertClean checks that root holds no leftover temp dirs and that the
// problems directory holds exactly want.
func assertClean(t *testing.T, root string, want ...string) {
	t.Helper()
	entries, err := os.ReadDir(root)
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), ".gen-") {
			t.Errorf("leftover temp dir %s", e.Name())
		}
	}
	entries, err = os.ReadDir(filepath.Join(root, "problems"))
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]bool{}
	for _, e := range entries {
		got[e.Name()] = true
	}
	base := []string{"card.maps.001", "quiz.maps.001", "review.nil-map-write.001", "write.maps.001"}
	for _, id := range append(base, want...) {
		if !got[id] {
			t.Errorf("problems/%s missing", id)
		}
		delete(got, id)
	}
	for id := range got {
		t.Errorf("unexpected problems/%s", id)
	}
}

func TestGenerateWritesValidCandidate(t *testing.T) {
	root, c, env := setup(t)
	m := llm.NewFake(cardReply(t))
	out, err := Generate(context.Background(), m, c, env, root,
		Options{Type: "card", Topic: "goroutine-leak", Count: 1})
	if err != nil {
		t.Fatal(err)
	}
	if len(out.Written) != 1 || out.Written[0] != "card.goroutine-leak.001" || len(out.Failed) != 0 {
		t.Fatalf("outcome %+v", out)
	}
	p := load(t, root, "card.goroutine-leak.001")
	if p.Status != "candidate" || p.Generated == nil || p.Generated.Model != "fake" || p.Generated.At == "" {
		t.Fatalf("status %q, generated %+v", p.Status, p.Generated)
	}
	// A pitfall topic's concepts are both what the problem covers and what the
	// learner must already know (spec section 3.6).
	if strings.Join(p.Pitfalls, ",") != "goroutine-leak" || strings.Join(p.Concepts, ",") != "goroutines" ||
		strings.Join(p.Prereqs, ",") != "goroutines" {
		t.Fatalf("metadata concepts=%v pitfalls=%v prereqs=%v", p.Concepts, p.Pitfalls, p.Prereqs)
	}
	if errs := content.CheckRefs(&content.Catalog{Concepts: c.Concepts, Pitfalls: c.Pitfalls, Problems: []*content.Problem{p}}); len(errs) != 0 {
		t.Fatalf("ref errors: %v", errs)
	}
	req := m.Requests()[0]
	if !strings.Contains(req.User, "goroutine-leak") || !strings.Contains(req.User, "fmt") || req.Schema == nil || req.System == "" {
		t.Fatalf("request lacks topic, imports, schema or system prompt: %+v", req)
	}
	const englishCode = "코드 안 주석과 문자열 리터럴은 영어로 쓴다"
	if !strings.Contains(req.System, englishCode) || !strings.Contains(req.User, englishCode) {
		t.Fatalf("system prompt and request must ask for English code comments and literals")
	}
	assertClean(t, root, "card.goroutine-leak.001")
}

func TestGenerateRetriesWithFindings(t *testing.T) {
	root, c, env := setup(t)
	var wrong map[string]any
	if err := json.Unmarshal(cardReply(t), &wrong); err != nil {
		t.Fatal(err)
	}
	wrong["expectedOutput"] = "not what the example prints\n"
	m := llm.NewFake(mustJSON(t, wrong), cardReply(t))
	out, err := Generate(context.Background(), m, c, env, root,
		Options{Type: "card", Topic: "maps", Count: 1, Attempts: 2})
	if err != nil {
		t.Fatal(err)
	}
	if len(out.Written) != 1 || len(out.Failed) != 0 {
		t.Fatalf("outcome %+v", out)
	}
	reqs := m.Requests()
	if len(reqs) != 2 {
		t.Fatalf("%d requests", len(reqs))
	}
	if !strings.Contains(reqs[1].User, "E_OUTPUT_MISMATCH") || !strings.HasPrefix(reqs[1].User, reqs[0].User) {
		t.Fatalf("retry message lacks the findings:\n%s", reqs[1].User)
	}
	assertClean(t, root, "card.maps.002")
}

func TestGenerateRejectsEscapingPaths(t *testing.T) {
	root, c, env := setup(t)
	parent := filepath.Dir(root)
	evil := map[string]any{}
	abs := map[string]any{}
	for _, r := range []map[string]any{evil, abs} {
		if err := json.Unmarshal(cardReply(t), &r); err != nil {
			t.Fatal(err)
		}
	}
	evil["files"] = append(evil["files"].([]any), map[string]any{"path": "../evil.go", "content": "package main\n"})
	abs["files"] = append(abs["files"].([]any), map[string]any{"path": filepath.Join(parent, "abs.go"), "content": "package main\n"})
	m := llm.NewFake(mustJSON(t, evil), mustJSON(t, abs))
	out, err := Generate(context.Background(), m, c, env, root,
		Options{Type: "card", Topic: "maps", Count: 1, Attempts: 2})
	if err != nil {
		t.Fatal(err)
	}
	if len(out.Written) != 0 || len(out.Failed) != 1 || !strings.Contains(out.Failed[0].Reason, "path") {
		t.Fatalf("outcome %+v", out)
	}
	if u := m.Requests()[1].User; !strings.Contains(u, "E_SCHEMA") || !strings.Contains(u, "../evil.go") {
		t.Fatalf("retry message lacks the path finding:\n%s", u)
	}
	entries, err := os.ReadDir(parent)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 || entries[0].Name() != "go" {
		t.Fatalf("files written next to root: %v", entries)
	}
	for _, p := range []string{"evil.go", "problems/evil.go", "abs.go"} {
		if _, err := os.Stat(filepath.Join(root, p)); err == nil {
			t.Errorf("%s written", p)
		}
	}
	assertClean(t, root)
}

// Review and brief prompts are rewritten in a later task; until then asking
// for them must fail before any model call.
func TestGenerateReviewNotYetMigrated(t *testing.T) {
	root, c, env := setup(t)
	for _, typ := range []string{"review", "brief"} {
		m := llm.NewFake()
		_, err := Generate(context.Background(), m, c, env, root,
			Options{Type: typ, Topic: "goroutine-leak", Count: 1})
		if err == nil || !strings.Contains(err.Error(), "not yet migrated") {
			t.Errorf("%s: err = %v, want \"not yet migrated\"", typ, err)
		}
		if len(m.Requests()) != 0 {
			t.Errorf("%s: model called", typ)
		}
	}
	assertClean(t, root)
}

func TestGenerateContinuesAfterModelError(t *testing.T) {
	root, c, env := setup(t)
	refused := llm.FakeStep{Err: llm.ErrRefused}
	m := llm.NewFakeSteps(refused, refused, refused, llm.FakeStep{Resp: cardReply(t)})
	out, err := Generate(context.Background(), m, c, env, root,
		Options{Type: "card", Topic: "maps", Count: 2})
	if err != nil {
		t.Fatal(err)
	}
	if len(out.Written) != 1 || out.Written[0] != "card.maps.002" || len(out.Failed) != 1 {
		t.Fatalf("outcome %+v", out)
	}
	if f := out.Failed[0]; f.Attempt != 1 || !strings.Contains(f.Reason, "refused") {
		t.Fatalf("failed item %+v", f)
	}
	if n := len(m.Requests()); n != 4 {
		t.Fatalf("%d requests, want 3 attempts + 1", n)
	}
	p := load(t, root, "card.maps.002")
	if strings.Join(p.Concepts, ",") != "maps" || p.Pitfalls == nil || len(p.Pitfalls) != 0 ||
		p.Prereqs == nil || len(p.Prereqs) != 0 {
		t.Fatalf("metadata concepts=%v pitfalls=%v prereqs=%v", p.Concepts, p.Pitfalls, p.Prereqs)
	}
	assertClean(t, root, "card.maps.002")
}

// Output that never matched the schema has nothing to fix: the next attempt
// resends the same message.
func TestGenerateResendsAfterSchemaEnforcementFailure(t *testing.T) {
	root, c, env := setup(t)
	m := llm.NewFakeSteps(llm.FakeStep{Err: llm.ErrSchemaEnforcement}, llm.FakeStep{Resp: cardReply(t)})
	out, err := Generate(context.Background(), m, c, env, root, Options{Type: "card", Topic: "maps", Count: 1})
	if err != nil {
		t.Fatal(err)
	}
	if len(out.Written) != 1 || len(out.Failed) != 0 {
		t.Fatalf("outcome %+v", out)
	}
	rs := m.Requests()
	if len(rs) != 2 || rs[0].User != rs[1].User {
		t.Fatalf("%d requests, want the same message sent twice", len(rs))
	}
	assertClean(t, root, out.Written[0])
}

func TestGenerateNumbersIDs(t *testing.T) {
	root, c, env := setup(t)
	dir := filepath.Join(testdata, "catalog-ok/problems/write.maps.001")
	reply := mustJSON(t, map[string]any{
		"prompt":      "Merge는 두 map을 합친 새 map을 돌려주는 함수인데 본문이 비어 있다.",
		"files":       files(t, dir, "starter", "solution", "tests", "wrong/1"),
		"mode":        "function",
		"explanation": "새 map을 make로 만든 뒤 a, b 순서로 복사한다.",
	})
	m := llm.NewFake(reply, reply)
	out, err := Generate(context.Background(), m, c, env, root,
		Options{Type: "write", Topic: "maps", Count: 2})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(out.Written, ",") != "write.maps.002,write.maps.003" {
		t.Fatalf("outcome %+v", out)
	}
	// The second request knows about the first candidate (duplicate avoidance).
	if u := m.Requests()[1].User; !strings.Contains(u, "write.maps.001") || !strings.Contains(u, "write.maps.002") {
		t.Fatalf("existing problems not listed:\n%s", u)
	}
	assertClean(t, root, "write.maps.002", "write.maps.003")
}

func TestResponseSchemaPerType(t *testing.T) {
	want := map[string][]string{
		"card":   {"prompt", "files", "expectedOutput"},
		"quiz":   {"prompt", "files", "choices", "answer", "explanation"},
		"write":  {"prompt", "files", "mode", "explanation"},
		"review": {"prompt", "files", "issues"},
	}
	allowedKeys := map[string]bool{"type": true, "properties": true, "required": true, "items": true, "enum": true}
	var walk func(t *testing.T, s map[string]any)
	walk = func(t *testing.T, s map[string]any) {
		for k := range s {
			if !allowedKeys[k] {
				t.Errorf("keyword %q not allowed", k)
			}
		}
		if props, ok := s["properties"].(map[string]any); ok {
			req := map[string]bool{}
			for _, r := range s["required"].([]any) {
				req[r.(string)] = true
			}
			for k, p := range props {
				if !req[k] {
					t.Errorf("property %q not required", k)
				}
				walk(t, p.(map[string]any))
			}
		}
		if items, ok := s["items"].(map[string]any); ok {
			walk(t, items)
		}
	}
	for typ, fields := range want {
		t.Run(typ, func(t *testing.T) {
			s := ResponseSchema(typ)
			if _, err := json.Marshal(s); err != nil {
				t.Fatal(err)
			}
			if s["type"] != "object" {
				t.Fatalf("top level %v", s["type"])
			}
			props := s["properties"].(map[string]any)
			if len(props) != len(fields) {
				t.Errorf("got %d properties, want %v", len(props), fields)
			}
			for _, f := range fields {
				if props[f] == nil {
					t.Errorf("missing property %q", f)
				}
			}
			walk(t, s)
		})
	}
	if ResponseSchema("essay") != nil {
		t.Error("unknown type should have no schema")
	}
}

func TestDecodeResponseRejectsSchemaMismatch(t *testing.T) {
	for name, raw := range map[string]string{
		"not json":      `{"prompt":`,
		"missing field": `{"prompt":"x","files":[]}`,
		"extra field":   `{"prompt":"x","files":[],"expectedOutput":"","extra":1}`,
		"wrong type":    `{"prompt":"x","files":[{"path":1,"content":""}],"expectedOutput":""}`,
	} {
		if _, err := decodeResponse("card", []byte(raw)); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	if _, err := decodeResponse("write", []byte(`{"prompt":"x","files":[],"mode":"essay","explanation":""}`)); err == nil {
		t.Error("enum violation accepted")
	}
	if _, err := decodeResponse("quiz", []byte(`{"prompt":"x","files":[],"choices":[],"answer":1.5,"explanation":""}`)); err == nil {
		t.Error("non-integer answer accepted")
	}
}

func TestCheckPath(t *testing.T) {
	ok := map[string][]string{
		"card":   {"example/main.go"},
		"quiz":   {"code/main.go", "code/util-2.go"},
		"write":  {"starter/main.go", "solution/main.go", "tests/main_test.go", "wrong/1/main.go", "wrong/12/main.go"},
		"review": {"code/main.go", "fixed/main.go", "tests/main_test.go", "hidden/hidden_test.go"},
	}
	bad := map[string][]string{
		"card":   {"", "main.go", "code/main.go", "example/sub/main.go", "example/main.txt", "example/.go", "example/_x.go"},
		"quiz":   {"../code/main.go", "/code/main.go", `code\main.go`, "code//main.go", "code/./main.go", "./code/main.go", "code/..", "code/"},
		"write":  {"wrong/main.go", "wrong/a/main.go", "wrong/1/2/main.go", "wrong/../main.go", "tests/x/main_test.go"},
		"review": {"code/../../evil.go", "hidden/a b.go", "fixed/main.go\x00"},
	}
	for typ, paths := range ok {
		for _, p := range paths {
			if err := checkPath(typ, p); err != nil {
				t.Errorf("%s %q rejected: %v", typ, p, err)
			}
		}
	}
	for typ, paths := range bad {
		for _, p := range paths {
			if err := checkPath(typ, p); err == nil {
				t.Errorf("%s %q accepted", typ, p)
			}
		}
	}
}

func TestGenerateRejectsBadTopic(t *testing.T) {
	root, c, env := setup(t)
	for _, opt := range []Options{
		{Type: "card", Topic: "nope", Count: 1},
		{Type: "essay", Topic: "maps", Count: 1},
		{Type: "card", Topic: "maps", Count: 0},
	} {
		m := llm.NewFake()
		if _, err := Generate(context.Background(), m, c, env, root, opt); err == nil {
			t.Errorf("%+v: no error", opt)
		}
		if len(m.Requests()) != 0 {
			t.Errorf("%+v: model called", opt)
		}
	}
	assertClean(t, root)
}

func TestLoadIgnoresGenTempDir(t *testing.T) {
	root, _, _ := setup(t)
	if err := os.MkdirAll(filepath.Join(root, ".gen-123", "card.maps.009"), 0o755); err != nil {
		t.Fatal(err)
	}
	c, err := content.Load(root)
	if err != nil || len(c.Problems) != 4 {
		t.Fatalf("load: %v, %d problems", err, len(c.Problems))
	}
}

func TestGenerateCaseVariantPathsFailOnlyThatCandidate(t *testing.T) {
	root, c, env := setup(t)
	var r map[string]any
	if err := json.Unmarshal(cardReply(t), &r); err != nil {
		t.Fatal(err)
	}
	f := r["files"].([]any)[0].(map[string]any)
	r["files"] = append(r["files"].([]any), map[string]any{"path": "example/Main.go", "content": f["content"]})
	m := llm.NewFake(mustJSON(t, r), cardReply(t))
	out, err := Generate(context.Background(), m, c, env, root,
		Options{Type: "card", Topic: "maps", Count: 2, Attempts: 1})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(out.Written, ",") != "card.maps.002" || len(out.Failed) != 1 ||
		!strings.Contains(out.Failed[0].Reason, "duplicate") {
		t.Fatalf("outcome %+v", out)
	}
	assertClean(t, root, "card.maps.002")
}

func TestWriteCandidateReportsCollidingFilesAsBadReply(t *testing.T) {
	p := &content.Problem{ID: "card.maps.009", Type: "card", Dir: filepath.Join(t.TempDir(), "card.maps.009")}
	err := writeCandidate(p, []fileOut{{"example/main.go", "a"}, {"example/main.go", "b"}})
	var bad *badFileError
	if !errors.As(err, &bad) {
		t.Fatalf("got %v, want a badFileError", err)
	}
}

func TestGenerateRetriesAfterMalformedReply(t *testing.T) {
	root, c, env := setup(t)
	m := llm.NewFakeSteps(
		llm.FakeStep{Resp: json.RawMessage(`{"prompt":`)},
		llm.FakeStep{Resp: json.RawMessage(`{"prompt":"x","files":[]}`)},
		llm.FakeStep{Resp: cardReply(t)},
	)
	out, err := Generate(context.Background(), m, c, env, root,
		Options{Type: "card", Topic: "maps", Count: 1})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(out.Written, ",") != "card.maps.002" || len(out.Failed) != 0 {
		t.Fatalf("outcome %+v", out)
	}
	reqs := m.Requests()
	if u := reqs[1].User; !strings.Contains(u, "E_SCHEMA") || !strings.Contains(u, "not valid JSON") {
		t.Fatalf("second request lacks the parse error:\n%s", u)
	}
	if u := reqs[2].User; !strings.Contains(u, "E_SCHEMA") || !strings.Contains(u, "missing field") {
		t.Fatalf("third request lacks the schema error:\n%s", u)
	}
	assertClean(t, root, "card.maps.002")
}

func TestPrecheckCaseVariantDuplicate(t *testing.T) {
	g := &generator{opt: Options{Type: "review", Topic: "goroutine-leak"}}
	fs := g.precheck("review.goroutine-leak.001", &response{Files: []fileOut{
		{"code/main.go", ""}, {"code/Main.go", ""}, {"fixed/main.go", ""},
	}})
	if len(fs) != 1 || fs[0].Code != "E_SCHEMA" || !strings.Contains(fs[0].Message, "code/Main.go") {
		t.Fatalf("findings %+v", fs)
	}
}
