package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"prolang/internal/content"
	"prolang/internal/llm"
)

func tr(items ...[2]string) json.RawMessage {
	var list []map[string]string
	for _, it := range items {
		list = append(list, map[string]string{"key": it[0], "en": it[1]})
	}
	b, _ := json.Marshal(map[string]any{"items": list})
	return b
}

func TestCLITranslateProblems(t *testing.T) {
	root := copyCatalog(t)
	m := llm.NewFakeSteps(
		llm.FakeStep{Resp: tr([2]string{"prompt", "What prints?"}, [2]string{"quiz.explanation", "Two remain."})},
		llm.FakeStep{Err: errors.New("boom")},
	)
	useModel(t, m)
	// quiz first (ok), then card (model error), then unknown id.
	code, out, _ := cli(t, "translate", "--root", root, "quiz.maps.001", "card.maps.001", "nope.x.001")
	if code != 1 {
		t.Fatalf("code %d\n%s", code, out)
	}
	for _, want := range []string{"TRANSLATED quiz.maps.001", "FAILED card.maps.001: model: boom", "FAILED nope.x.001: unknown problem id"} {
		if !strings.Contains(out, want) {
			t.Errorf("missing %q in\n%s", want, out)
		}
	}
	cat, _ := content.Load(root)
	for _, p := range cat.Problems {
		if p.ID == "quiz.maps.001" && p.Prompt.En != "What prints?" {
			t.Errorf("quiz not saved: %+v", p.Prompt)
		}
		if p.ID == "card.maps.001" && p.Prompt.En != "" {
			t.Errorf("card changed")
		}
	}
}

// reviewItems translates every Text of the catalog's review problem.
func reviewItems() [][2]string {
	return [][2]string{{"prompt", "d"}, {"review.request", "r"},
		{"review.summary.choices[0]", "c0"}, {"review.summary.choices[1]", "c1"}, {"review.summary.choices[2]", "c2"},
		{"review.summary.explanation", "s"}, {"review.issues[0].explanation", "e"}, {"review.issues[0].instruction", "i"}}
}

func TestCLITranslateDefaultsToMissing(t *testing.T) {
	root := copyCatalog(t)
	fillEn(t, root, "quiz.maps.001")
	m := llm.NewFakeSteps(
		llm.FakeStep{Resp: tr([2]string{"prompt", "a"})},
		llm.FakeStep{Resp: tr(reviewItems()...)},
		llm.FakeStep{Resp: tr([2]string{"prompt", "b"}, [2]string{"write.explanation", "c"})},
	)
	useModel(t, m)
	code, out, errOut := cli(t, "translate", "--root", root)
	if code != 0 {
		t.Fatalf("code %d\n%s%s", code, out, errOut)
	}
	if strings.Contains(out, "quiz.maps.001") || strings.Count(out, "TRANSLATED") != 3 || len(m.Requests()) != 3 {
		t.Fatalf("out:\n%s", out)
	}
	// Running again has nothing to do and makes no call.
	useModel(t, llm.NewFakeErr(errors.New("must not be called")))
	if code, out, _ := cli(t, "translate", "--root", root); code != 0 || out != "" {
		t.Fatalf("code %d out %q", code, out)
	}
}

func TestCLITranslateCatalog(t *testing.T) {
	root := copyCatalog(t)
	cat, _ := content.Load(root)
	var items [][2]string
	for _, nt := range content.CatalogTexts(cat) {
		items = append(items, [2]string{nt.Key, "EN"})
	}
	useModel(t, llm.NewFake(tr(items...)))
	code, out, _ := cli(t, "translate", "--root", root, "--catalog")
	if code != 0 || !strings.Contains(out, "TRANSLATED catalog") {
		t.Fatalf("code %d\n%s", code, out)
	}
	b, _ := os.ReadFile(filepath.Join(root, "concepts.json"))
	if !bytes.Contains(b, []byte(`"en": "EN"`)) {
		t.Fatalf("concepts.json:\n%s", b)
	}

	root = copyCatalog(t)
	before, _ := os.ReadFile(filepath.Join(root, "pitfalls.json"))
	useModel(t, llm.NewFake(tr([2]string{"concepts[maps].name", "Maps"})))
	code, out, _ = cli(t, "translate", "--root", root, "--catalog")
	after, _ := os.ReadFile(filepath.Join(root, "pitfalls.json"))
	if code != 1 || !strings.Contains(out, "FAILED catalog:") || !bytes.Equal(before, after) {
		t.Fatalf("code %d\n%s", code, out)
	}
}

func TestCLITranslateFlags(t *testing.T) {
	root := copyCatalog(t)
	if code, _, _ := cli(t, "translate", "--root", root, "--catalog", "quiz.maps.001"); code != 2 {
		t.Fatalf("code %d", code)
	}
	if code, _, _ := cli(t, "translate", "--bogus"); code != 2 {
		t.Fatalf("code %d", code)
	}
}
