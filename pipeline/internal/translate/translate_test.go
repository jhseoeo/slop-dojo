package translate

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"prolang/internal/content"
	"prolang/internal/llm"
)

func copyCatalog(t *testing.T) string {
	t.Helper()
	src := "../../testdata/catalog-ok"
	dst := filepath.Join(t.TempDir(), "go")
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
	return dst
}

func loadProblem(t *testing.T, root, id string) *content.Problem {
	t.Helper()
	cat, err := content.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	for _, p := range cat.Problems {
		if p.ID == id {
			return p
		}
	}
	t.Fatalf("no problem %s", id)
	return nil
}

type item struct {
	Key string `json:"key"`
	En  string `json:"en"`
}

func reply(items ...item) json.RawMessage {
	b, _ := json.Marshal(map[string]any{"items": items})
	return b
}

func readFile(t *testing.T, path string) []byte {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

const reviewID = "review.nil-map-write.001"

func TestTranslateFillsAll(t *testing.T) {
	root := copyCatalog(t)
	p := loadProblem(t, root, reviewID)
	p.Prompt.Ko = "`counts` 함수의 문제를 찾아라.\n\n```go\nm[k]++\n```"
	if err := content.SaveProblem(p); err != nil {
		t.Fatal(err)
	}
	p = loadProblem(t, root, reviewID)
	m := llm.NewFake(reply(
		item{"prompt", "Find the problem in `counts`.\n\n```go\nm[k]++\n```"},
		item{"review.request", "I asked the AI for a word counter."},
		item{"review.summary.choices[0]", "Returns a map of counts."},
		item{"review.summary.choices[1]", "Returns the words sorted."},
		item{"review.summary.choices[2]", "Returns the words deduplicated."},
		item{"review.summary.explanation", "It tallies words into a map."},
		item{"review.issues[0].explanation", "counts is a nil map."},
		item{"review.issues[0].instruction", "Tell the AI to initialise the map with make."},
	))
	if err := Translate(context.Background(), m, p); err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(p.Prompt.En, "Find the problem") || p.Review.Issues[0].Explanation.En == "" {
		t.Fatalf("in-memory problem not filled: %+v", p.Prompt)
	}
	got := loadProblem(t, root, reviewID)
	if got.Prompt.En != p.Prompt.En || got.Review.Issues[0].Explanation.En != "counts is a nil map." {
		t.Fatalf("not saved: %+v", got.Prompt)
	}
	reqs := m.Requests()
	if len(reqs) != 1 || !strings.Contains(reqs[0].User, "review.issues[0].explanation") || reqs[0].System == "" || reqs[0].Schema == nil {
		t.Fatalf("bad request: %+v", reqs)
	}
}

func TestTranslateOnlySendsMissing(t *testing.T) {
	root := copyCatalog(t)
	p := loadProblem(t, root, "quiz.maps.001")
	p.Prompt.En = "Already English."
	if err := content.SaveProblem(p); err != nil {
		t.Fatal(err)
	}
	p = loadProblem(t, root, "quiz.maps.001")
	m := llm.NewFake(reply(item{"quiz.explanation", "Two remain."}))
	if err := Translate(context.Background(), m, p); err != nil {
		t.Fatal(err)
	}
	if reqs := m.Requests(); strings.Contains(reqs[0].User, `"prompt"`) {
		t.Fatalf("prompt was resent: %s", reqs[0].User)
	}
	if p.Prompt.En != "Already English." || p.Quiz.Explanation.En != "Two remain." {
		t.Fatalf("got %+v %+v", p.Prompt, p.Quiz.Explanation)
	}
}

func TestTranslateNothingToDo(t *testing.T) {
	root := copyCatalog(t)
	p := loadProblem(t, root, "quiz.maps.001")
	p.Prompt.En, p.Quiz.Explanation.En = "a", "b"
	if err := content.SaveProblem(p); err != nil {
		t.Fatal(err)
	}
	before := readFile(t, filepath.Join(p.Dir, "problem.json"))
	m := llm.NewFakeErr(errors.New("must not be called"))
	if err := Translate(context.Background(), m, p); err != nil {
		t.Fatal(err)
	}
	if len(m.Requests()) != 0 || !bytes.Equal(before, readFile(t, filepath.Join(p.Dir, "problem.json"))) {
		t.Fatal("model called or file rewritten")
	}
}

func TestTranslateRejectsBadResponses(t *testing.T) {
	good := item{"prompt", "Q"}
	cases := map[string]llm.FakeStep{
		"missing key":   {Resp: reply(good)},
		"extra key":     {Resp: reply(good, item{"quiz.explanation", "E"}, item{"write.explanation", "X"})},
		"duplicate key": {Resp: reply(good, good, item{"quiz.explanation", "E"})},
		"empty en":      {Resp: reply(good, item{"quiz.explanation", "  "})},
		"not json":      {Resp: json.RawMessage(`nope`)},
		"unknown field": {Resp: json.RawMessage(`{"items":[],"extra":1}`)},
		"model error":   {Err: errors.New("boom")},
	}
	for name, step := range cases {
		t.Run(name, func(t *testing.T) {
			root := copyCatalog(t)
			p := loadProblem(t, root, "quiz.maps.001")
			path := filepath.Join(p.Dir, "problem.json")
			before := readFile(t, path)
			if err := Translate(context.Background(), llm.NewFakeSteps(step), p); err == nil {
				t.Fatal("want error")
			}
			if !bytes.Equal(before, readFile(t, path)) {
				t.Fatal("file changed")
			}
			if p.Prompt.En != "" || p.Quiz.Explanation.En != "" {
				t.Fatal("in-memory problem changed")
			}
		})
	}
}

func TestTranslateRejectsMissingKey(t *testing.T) {
	root := copyCatalog(t)
	p := loadProblem(t, root, reviewID)
	path := filepath.Join(p.Dir, "problem.json")
	before := readFile(t, path)
	err := Translate(context.Background(), llm.NewFake(reply(item{"prompt", "Find it."})), p)
	if err == nil || !strings.Contains(err.Error(), "review.request") {
		t.Fatalf("got %v", err)
	}
	if !bytes.Equal(before, readFile(t, path)) {
		t.Fatal("file changed")
	}
}

func TestTranslateRejectsCodeSpanChange(t *testing.T) {
	root := copyCatalog(t)
	p := loadProblem(t, root, "quiz.maps.001")
	p.Quiz.Explanation.Ko = "`delete(m, k)`로 키를 지웠다."
	if err := content.SaveProblem(p); err != nil {
		t.Fatal(err)
	}
	p = loadProblem(t, root, "quiz.maps.001")
	path := filepath.Join(p.Dir, "problem.json")
	before := readFile(t, path)
	m := llm.NewFake(reply(item{"prompt", "What prints?"}, item{"quiz.explanation", "`delete(m, key)` removed the key."}))
	err := Translate(context.Background(), m, p)
	if err == nil || !strings.Contains(err.Error(), "quiz.explanation") {
		t.Fatalf("got %v", err)
	}
	if !bytes.Equal(before, readFile(t, path)) || p.Prompt.En != "" {
		t.Fatal("state changed on failure")
	}
}

func catalogReply(t *testing.T, root string) json.RawMessage {
	t.Helper()
	cat, err := content.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	var items []item
	for _, nt := range content.CatalogTexts(cat) {
		items = append(items, item{nt.Key, "EN " + nt.Key})
	}
	return reply(items...)
}

func TestTranslateCatalog(t *testing.T) {
	root := copyCatalog(t)
	resp := catalogReply(t, root)
	m := llm.NewFake(resp)
	if err := TranslateCatalogTexts(context.Background(), m, root); err != nil {
		t.Fatal(err)
	}
	cat, err := content.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	if cat.Concepts[0].Name.En != "EN concepts[maps].name" ||
		cat.Pitfalls[0].Summary.En != "EN pitfalls[nil-map-write].summary" ||
		cat.Pitfalls[1].Name.En != "EN pitfalls[goroutine-leak].name" ||
		cat.Curriculum.Units[0].Title.En != "EN units[basics].title" {
		t.Fatalf("catalog not translated: %+v", cat)
	}
	// Second run: nothing missing, no model call.
	m2 := llm.NewFakeErr(errors.New("must not be called"))
	if err := TranslateCatalogTexts(context.Background(), m2, root); err != nil || len(m2.Requests()) != 0 {
		t.Fatalf("err %v, requests %d", err, len(m2.Requests()))
	}
}

func TestTranslateCatalogAllOrNothing(t *testing.T) {
	root := copyCatalog(t)
	names := []string{"concepts.json", "pitfalls.json", "curriculum.json"}
	before := map[string][]byte{}
	for _, n := range names {
		before[n] = readFile(t, filepath.Join(root, n))
	}
	// Pitfall summary gets a code span the translation drops.
	cat, _ := content.Load(root)
	cat.Pitfalls[0].Summary.Ko = "`make`로 초기화한다."
	if err := content.SavePitfalls(root, cat.Pitfalls); err != nil {
		t.Fatal(err)
	}
	before["pitfalls.json"] = readFile(t, filepath.Join(root, "pitfalls.json"))
	err := TranslateCatalogTexts(context.Background(), llm.NewFake(catalogReply(t, root)), root)
	if err == nil || !strings.Contains(err.Error(), "pitfalls[nil-map-write].summary") {
		t.Fatalf("got %v", err)
	}
	for _, n := range names {
		if !bytes.Equal(before[n], readFile(t, filepath.Join(root, n))) {
			t.Fatalf("%s changed", n)
		}
	}
}

func TestTranslateCatalogRejectsKeyMismatch(t *testing.T) {
	root := copyCatalog(t)
	err := TranslateCatalogTexts(context.Background(), llm.NewFake(reply(item{"concepts[maps].name", "Maps"})), root)
	if err == nil {
		t.Fatal("want error")
	}
}
