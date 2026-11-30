package content_test

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"prolang/internal/content"
)

const okDir = "../../testdata/catalog-ok"

func TestLoadOK(t *testing.T) {
	c, err := content.Load(okDir)
	if err != nil {
		t.Fatal(err)
	}
	if len(c.Pitfalls) != 2 || len(c.Problems) != 4 {
		t.Fatalf("got %d pitfalls, %d problems", len(c.Pitfalls), len(c.Problems))
	}
	if len(c.Concepts) != 3 || len(c.Curriculum.Units) != 1 {
		t.Fatalf("got %d concepts, %d units", len(c.Concepts), len(c.Curriculum.Units))
	}
	for _, p := range c.Problems {
		if filepath.Base(p.Dir) != p.ID {
			t.Errorf("Dir %q not filled for %s", p.Dir, p.ID)
		}
	}
	if errs := content.CheckRefs(c); len(errs) != 0 {
		t.Fatalf("unexpected: %v", errs)
	}
}

func TestLoadRejectsUnknownFields(t *testing.T) {
	if _, err := content.Load("../../testdata/catalog-bad-fields"); err == nil {
		t.Fatal("expected error for unknown field")
	} else if !strings.Contains(err.Error(), "extra") {
		t.Fatalf("error should mention the field: %v", err)
	}
}

func TestLoadRejectsUnknownRefs(t *testing.T) {
	c, err := content.Load("../../testdata/catalog-bad-refs")
	if err != nil {
		t.Fatal(err)
	}
	codes := map[string]bool{}
	for _, e := range content.CheckRefs(c) {
		codes[e.Where+" "+e.Code] = true
	}
	for _, want := range []string{
		"review.nil-map-write.001 E_REF", // issues names a pitfall that is not listed
		"curriculum.basics.r1 E_REF",     // review problem in the card slot
		"card.slices.001 E_SCHEMA",       // type=card but a quiz spec
	} {
		if !codes[want] {
			t.Errorf("missing %q in %v", want, codes)
		}
	}
}

func TestSaveProblemRoundTrip(t *testing.T) {
	c, err := content.Load(okDir)
	if err != nil {
		t.Fatal(err)
	}
	tmp := t.TempDir()
	for _, p := range c.Problems {
		want, err := os.ReadFile(filepath.Join(p.Dir, "problem.json"))
		if err != nil {
			t.Fatal(err)
		}
		q := *p
		q.Dir = filepath.Join(tmp, p.ID)
		if err := os.MkdirAll(q.Dir, 0o755); err != nil {
			t.Fatal(err)
		}
		if err := content.SaveProblem(&q); err != nil {
			t.Fatal(err)
		}
		got, err := os.ReadFile(filepath.Join(q.Dir, "problem.json"))
		if err != nil {
			t.Fatal(err)
		}
		if string(got) != string(want) {
			t.Errorf("%s round trip differs:\n--- got\n%s\n--- want\n%s", p.ID, got, want)
		}
	}
}

func TestSaveProblemDoesNotEscapeHTML(t *testing.T) {
	dir := t.TempDir()
	p := &content.Problem{ID: "card.maps.001", Type: "card", Dir: dir,
		Prompt: content.Text{Ko: "a < b && c > d"}}
	if err := content.SaveProblem(p); err != nil {
		t.Fatal(err)
	}
	b, _ := os.ReadFile(filepath.Join(dir, "problem.json"))
	if !strings.Contains(string(b), "a < b && c > d") || !strings.HasSuffix(string(b), "}\n") {
		t.Fatalf("unexpected output: %q", b)
	}
}

// mutated loads the ok catalog, applies f, and returns the "Where Code" set.
func mutated(t *testing.T, f func(c *content.Catalog)) map[string]bool {
	t.Helper()
	c, err := content.Load(okDir)
	if err != nil {
		t.Fatal(err)
	}
	f(c)
	got := map[string]bool{}
	for _, e := range content.CheckRefs(c) {
		got[e.Where+" "+e.Code] = true
	}
	return got
}

func prob(c *content.Catalog, id string) *content.Problem {
	for _, p := range c.Problems {
		if p.ID == id {
			return p
		}
	}
	panic("no problem " + id)
}

func TestCheckRefsRules(t *testing.T) {
	cases := []struct {
		name string
		mut  func(c *content.Catalog)
		want string
	}{
		{"duplicate concept", func(c *content.Catalog) { c.Concepts = append(c.Concepts, c.Concepts[0]) }, "concept.maps E_SCHEMA"},
		{"duplicate pitfall", func(c *content.Catalog) { c.Pitfalls = append(c.Pitfalls, c.Pitfalls[0]) }, "pitfall.nil-map-write E_SCHEMA"},
		{"duplicate problem", func(c *content.Catalog) { c.Problems = append(c.Problems, c.Problems[0]) }, "card.maps.001 E_SCHEMA"},
		{"problem unknown concept", func(c *content.Catalog) { prob(c, "quiz.maps.001").Concepts = []string{"nope"} }, "quiz.maps.001 E_REF"},
		{"problem unknown pitfall", func(c *content.Catalog) { prob(c, "quiz.maps.001").Pitfalls = []string{"nope"} }, "quiz.maps.001 E_REF"},
		{"problem unknown prereq", func(c *content.Catalog) { prob(c, "quiz.maps.001").Prereqs = []string{"nope"} }, "quiz.maps.001 E_REF"},
		{"round unknown problem", func(c *content.Catalog) { c.Curriculum.Units[0].Rounds[0].Practice = []string{"quiz.maps.404"} }, "curriculum.basics.r1 E_REF"},
		{"round unknown concept", func(c *content.Catalog) { c.Curriculum.Units[0].Rounds[0].Concepts = []string{"nope"} }, "curriculum.basics.r1 E_REF"},
		{"practice slot rejects review", func(c *content.Catalog) {
			c.Curriculum.Units[0].Rounds[0].Practice = []string{"review.nil-map-write.001"}
		}, "curriculum.basics.r1 E_REF"},
		{"assessment slot rejects card", func(c *content.Catalog) {
			c.Curriculum.Units[0].Rounds[0].Assessment = []string{"card.maps.001"}
		}, "curriculum.basics.r1 E_REF"},
		{"duplicate unit", func(c *content.Catalog) {
			u := c.Curriculum.Units[0]
			u.Rounds = []content.Round{{ID: "r2", Card: "card.maps.001"}}
			c.Curriculum.Units = append(c.Curriculum.Units, u)
		}, "curriculum.basics E_SCHEMA"},
		{"duplicate round in a unit", func(c *content.Catalog) {
			c.Curriculum.Units[0].Rounds = append(c.Curriculum.Units[0].Rounds, c.Curriculum.Units[0].Rounds[0])
		}, "curriculum.basics.r1 E_SCHEMA"},
		{"duplicate round across units", func(c *content.Catalog) {
			c.Curriculum.Units = append(c.Curriculum.Units,
				content.Unit{ID: "more", Rounds: []content.Round{{ID: "r1", Card: "card.maps.001"}}})
		}, "curriculum.more.r1 E_SCHEMA"},
		{"pitfall unknown concept", func(c *content.Catalog) { c.Pitfalls[0].Concepts = []string{"nope"} }, "pitfall.nil-map-write E_REF"},
		{"type matches no spec", func(c *content.Catalog) { prob(c, "quiz.maps.001").Quiz = nil }, "quiz.maps.001 E_SCHEMA"},
		{"two specs", func(c *content.Catalog) { prob(c, "quiz.maps.001").Card = &content.CardSpec{} }, "quiz.maps.001 E_SCHEMA"},
		{"unknown type", func(c *content.Catalog) { prob(c, "quiz.maps.001").Type = "essay" }, "quiz.maps.001 E_SCHEMA"},
		{"dir differs from id", func(c *content.Catalog) { prob(c, "quiz.maps.001").Dir = "somewhere/else" }, "quiz.maps.001 E_SCHEMA"},
		{"bad id format", func(c *content.Catalog) { prob(c, "quiz.maps.001").ID = "quiz.maps.1" }, "quiz.maps.1 E_SCHEMA"},
		{"id type prefix mismatch", func(c *content.Catalog) {
			p := prob(c, "quiz.maps.001")
			p.Type, p.Quiz, p.Card = "card", nil, &content.CardSpec{}
		}, "quiz.maps.001 E_SCHEMA"},
		{"bad status", func(c *content.Catalog) { prob(c, "quiz.maps.001").Status = "draft" }, "quiz.maps.001 E_SCHEMA"},
		{"review pitfalls differ from issues", func(c *content.Catalog) {
			prob(c, "review.nil-map-write.001").Pitfalls = []string{"goroutine-leak"}
		}, "review.nil-map-write.001 E_SCHEMA"},
		{"review issue unknown pitfall", func(c *content.Catalog) {
			prob(c, "review.nil-map-write.001").Review.Issues[0].Pitfall = "nope"
		}, "review.nil-map-write.001 E_REF"},
		{"review without issues", func(c *content.Catalog) {
			prob(c, "review.nil-map-write.001").Review.Issues = nil
		}, "review.nil-map-write.001 E_SCHEMA"},
		{"difficulty too low", func(c *content.Catalog) { c.Pitfalls[0].Difficulty = 0 }, "pitfall.nil-map-write E_SCHEMA"},
		{"difficulty too high", func(c *content.Catalog) { c.Pitfalls[0].Difficulty = 4 }, "pitfall.nil-map-write E_SCHEMA"},
		{"bad detection", func(c *content.Catalog) { c.Pitfalls[0].Detection = "magic" }, "pitfall.nil-map-write E_SCHEMA"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := mutated(t, tc.mut); !got[tc.want] {
				t.Errorf("missing %q in %v", tc.want, got)
			}
		})
	}
}

func TestCheckRefsAcceptsAllDetections(t *testing.T) {
	got := mutated(t, func(c *content.Catalog) {
		c.Pitfalls[0].Detection = "vet"
		c.Pitfalls[1].Detection = "static"
		c.Pitfalls[1].Difficulty = 3
	})
	if len(got) != 0 {
		t.Fatalf("unexpected: %v", got)
	}
}

func TestSaveCatalogRoundTrip(t *testing.T) {
	root := t.TempDir()
	names := []string{"concepts.json", "pitfalls.json", "curriculum.json"}
	for _, n := range names {
		b, err := os.ReadFile(filepath.Join("..", "..", "testdata", "catalog-ok", n))
		if err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(root, n), b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.Mkdir(filepath.Join(root, "problems"), 0o755); err != nil {
		t.Fatal(err)
	}
	cat, err := content.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	if err := content.SaveConcepts(root, cat.Concepts); err != nil {
		t.Fatal(err)
	}
	if err := content.SavePitfalls(root, cat.Pitfalls); err != nil {
		t.Fatal(err)
	}
	if err := content.SaveCurriculum(root, cat.Curriculum); err != nil {
		t.Fatal(err)
	}
	for _, n := range names {
		want, _ := os.ReadFile(filepath.Join("..", "..", "testdata", "catalog-ok", n))
		got, _ := os.ReadFile(filepath.Join(root, n))
		if string(want) != string(got) {
			t.Errorf("%s changed on round trip:\n%s", n, got)
		}
	}
}
