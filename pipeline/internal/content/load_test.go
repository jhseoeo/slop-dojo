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
		{"practice slot rejects card", func(c *content.Catalog) {
			c.Curriculum.Units[0].Rounds[0].Practice = []string{"card.maps.001"}
		}, "curriculum.basics.r1 E_REF"},
		{"moreCards slot takes only cards", func(c *content.Catalog) {
			c.Curriculum.Units[0].Rounds[0].MoreCards = []string{"quiz.maps.001"}
		}, "curriculum.basics.r1 E_REF"},
		{"assessment slot rejects card", func(c *content.Catalog) {
			c.Curriculum.Units[0].Rounds[0].Assessment = []string{"card.maps.001"}
		}, "curriculum.basics.r1 E_REF"},
		{"optional slot takes only write", func(c *content.Catalog) {
			c.Curriculum.Units[0].Rounds[0].Optional = []string{"quiz.maps.001"}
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
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := mutated(t, tc.mut); !got[tc.want] {
				t.Errorf("missing %q in %v", tc.want, got)
			}
		})
	}
}

func TestCheckRefsAcceptsBothKinds(t *testing.T) {
	got := mutated(t, func(c *content.Catalog) {
		c.Pitfalls[0].Kind = "structure"
		c.Pitfalls[1].Kind = "idiom"
	})
	if len(got) != 0 {
		t.Fatalf("unexpected: %v", got)
	}
}

func TestPitfallKindRequired(t *testing.T) {
	for _, kind := range []string{"", "vet", "Structure"} {
		got := mutated(t, func(c *content.Catalog) { c.Pitfalls[0].Kind = kind })
		if !got["pitfall.nil-map-write E_SCHEMA"] {
			t.Errorf("kind %q: want pitfall.nil-map-write E_SCHEMA, got %v", kind, got)
		}
	}
}

const reviewID = "review.nil-map-write.001"

func TestReviewNeedsMismatch(t *testing.T) {
	got := mutated(t, func(c *content.Catalog) {
		is := &prob(c, reviewID).Review.Issues[0]
		is.Kind, is.HiddenTests = "practice", nil
	})
	if !got[reviewID+" E_SCHEMA"] {
		t.Fatalf("got %v", got)
	}
}

func TestCleanReview(t *testing.T) {
	note := []content.CleanNote{{File: "main.go", Lines: [2]int{1, 1}, Explanation: content.Text{Ko: "x"}}}
	if got := mutated(t, func(c *content.Catalog) { prob(c, reviewID).Review.Clean = note }); !got[reviewID+" E_SCHEMA"] {
		t.Errorf("both issues and clean: got %v", got)
	}
	if got := mutated(t, func(c *content.Catalog) { prob(c, reviewID).Review.Issues = nil }); !got[reviewID+" E_SCHEMA"] {
		t.Errorf("neither issues nor clean: got %v", got)
	}
	clean := func(c *content.Catalog) {
		p := prob(c, reviewID)
		p.Pitfalls, p.Review.Issues, p.Review.Clean = nil, nil, note
		for i := range c.Curriculum.Units {
			for j := range c.Curriculum.Units[i].Rounds {
				r := &c.Curriculum.Units[i].Rounds[j]
				r.Practice, r.Assessment = nil, nil
			}
		}
	}
	if got := mutated(t, clean); len(got) != 0 {
		t.Errorf("clean review outside the curriculum: got %v", got)
	}
	got := mutated(t, func(c *content.Catalog) {
		clean(c)
		c.Curriculum.Units[0].Rounds[0].Practice = []string{reviewID}
	})
	if !got["curriculum.basics.r1 E_REF"] {
		t.Errorf("clean review in a lesson: got %v", got)
	}
}

// A change across files does not say which lesson it is about, neither by its id
// nor by where it is, and waits for the lessons it draws on.
func TestChangeReview(t *testing.T) {
	const id = "review.change.001"
	change := func(c *content.Catalog) *content.Problem {
		p := prob(c, reviewID)
		p.ID, p.Dir, p.Review.Change = id, "", true
		p.Prereqs = append([]string{}, p.Concepts...)
		for _, x := range c.Pitfalls {
			p.Prereqs = append(p.Prereqs, x.Concepts...)
		}
		for i := range c.Curriculum.Units {
			for j := range c.Curriculum.Units[i].Rounds {
				r := &c.Curriculum.Units[i].Rounds[j]
				r.Practice, r.Assessment = nil, nil
			}
		}
		return p
	}
	if got := mutated(t, func(c *content.Catalog) { change(c) }); len(got) != 0 {
		t.Errorf("change outside the curriculum: got %v", got)
	}
	if got := mutated(t, func(c *content.Catalog) { change(c).Prereqs = nil }); !got[id+" E_SCHEMA"] {
		t.Errorf("change without prereqs: got %v", got)
	}
	if got := mutated(t, func(c *content.Catalog) { change(c).Review.Change = false }); !got[id+" E_SCHEMA"] {
		t.Errorf("id of a change on one file: got %v", got)
	}
	if got := mutated(t, func(c *content.Catalog) { change(c).ID = reviewID }); !got[reviewID+" E_SCHEMA"] {
		t.Errorf("change named after a structure: got %v", got)
	}
	got := mutated(t, func(c *content.Catalog) {
		change(c)
		c.Curriculum.Units[0].Rounds[0].Practice = []string{id}
	})
	if !got["curriculum.basics.r1 E_REF"] {
		t.Errorf("change in a lesson: got %v", got)
	}
}

func TestIssueHiddenTestsByKind(t *testing.T) {
	got := mutated(t, func(c *content.Catalog) { prob(c, reviewID).Review.Issues[0].HiddenTests = nil })
	if !got[reviewID+" E_SCHEMA"] {
		t.Errorf("mismatch without hiddenTests: got %v", got)
	}
	got = mutated(t, func(c *content.Catalog) {
		r := prob(c, reviewID).Review
		r.Issues = append(r.Issues, content.Issue{Kind: "practice", Pitfall: "nil-map-write", File: "main.go",
			Lines: [2]int{1, 1}, HiddenTests: []string{"TestX"}})
	})
	if !got[reviewID+" E_SCHEMA"] {
		t.Errorf("practice with hiddenTests: got %v", got)
	}
	got = mutated(t, func(c *content.Catalog) {
		prob(c, reviewID).Review.Issues[0].Kind = "bogus"
	})
	if !got[reviewID+" E_SCHEMA"] {
		t.Errorf("bad issue kind: got %v", got)
	}
}

func TestSummaryShape(t *testing.T) {
	text := content.Text{Ko: "x"}
	cases := map[string]func(s *content.SummarySpec){
		"two choices":  func(s *content.SummarySpec) { s.Choices = []content.Text{text, text} },
		"five choices": func(s *content.SummarySpec) { s.Choices = []content.Text{text, text, text, text, text} },
		"answer high":  func(s *content.SummarySpec) { s.Answer = 3 },
		"answer low":   func(s *content.SummarySpec) { s.Answer = -1 },
	}
	for name, f := range cases {
		got := mutated(t, func(c *content.Catalog) { f(&prob(c, reviewID).Review.Summary) })
		if !got[reviewID+" E_SCHEMA"] {
			t.Errorf("%s: got %v", name, got)
		}
	}
	// 4 choices is allowed.
	got := mutated(t, func(c *content.Catalog) {
		s := &prob(c, reviewID).Review.Summary
		s.Choices = append(s.Choices, text)
	})
	if len(got) != 0 {
		t.Errorf("4 choices: unexpected %v", got)
	}
}

const briefID = "brief.nil-map-write.001"

func addBrief(c *content.Catalog, conds ...content.Condition) *content.Problem {
	pitfalls := []string{}
	for _, cd := range conds {
		pitfalls = append(pitfalls, cd.Pitfall)
	}
	p := &content.Problem{ID: briefID, Type: "brief", Status: "candidate",
		Concepts: []string{"maps"}, Pitfalls: pitfalls, Prereqs: []string{},
		Prompt: content.Text{Ko: "p"},
		Brief:  &content.BriefSpec{Request: content.Text{Ko: "r"}, Conditions: conds}}
	c.Problems = append(c.Problems, p)
	return p
}

func cond(pitfall string) content.Condition {
	return content.Condition{Pitfall: pitfall, Text: content.Text{Ko: "t"}, Explanation: content.Text{Ko: "e"}}
}

func TestBriefShape(t *testing.T) {
	got := mutated(t, func(c *content.Catalog) { addBrief(c, cond("nil-map-write")) })
	if len(got) != 0 {
		t.Fatalf("valid brief: unexpected %v", got)
	}
	got = mutated(t, func(c *content.Catalog) { addBrief(c) })
	if !got[briefID+" E_SCHEMA"] {
		t.Errorf("0 conditions: got %v", got)
	}
	got = mutated(t, func(c *content.Catalog) {
		many := make([]content.Condition, 6)
		for i := range many {
			many[i] = cond("nil-map-write")
		}
		addBrief(c, many...)
	})
	if !got[briefID+" E_SCHEMA"] {
		t.Errorf("6 conditions: got %v", got)
	}
	got = mutated(t, func(c *content.Catalog) { addBrief(c, cond("nope")) })
	if !got[briefID+" E_REF"] {
		t.Errorf("unknown pitfall: got %v", got)
	}
	got = mutated(t, func(c *content.Catalog) {
		addBrief(c, cond("nil-map-write")).Pitfalls = []string{"nil-map-write", "goroutine-leak"}
	})
	if !got[briefID+" E_SCHEMA"] {
		t.Errorf("pitfalls differ from conditions: got %v", got)
	}
}

func TestBriefOnlyInAssessment(t *testing.T) {
	got := mutated(t, func(c *content.Catalog) {
		addBrief(c, cond("nil-map-write"))
		r := &c.Curriculum.Units[0].Rounds[0]
		r.Practice = append(r.Practice, briefID)
	})
	if !got["curriculum.basics.r1 E_REF"] {
		t.Errorf("practice slot: got %v", got)
	}
	got = mutated(t, func(c *content.Catalog) {
		addBrief(c, cond("nil-map-write"))
		r := &c.Curriculum.Units[0].Rounds[0]
		r.Assessment = append(r.Assessment, briefID)
	})
	if len(got) != 0 {
		t.Errorf("assessment slot should accept brief: %v", got)
	}
}

// A review-stage round practises with review problems (card → review → brief).
func TestReviewInPractice(t *testing.T) {
	got := mutated(t, func(c *content.Catalog) {
		r := &c.Curriculum.Units[0].Rounds[0]
		r.Practice = append(r.Practice, "review.nil-map-write.001")
	})
	if len(got) != 0 {
		t.Errorf("practice slot should accept review: %v", got)
	}
}

func TestWriteInOptional(t *testing.T) {
	got := mutated(t, func(c *content.Catalog) {
		c.Curriculum.Units[0].Rounds[0].Optional = []string{"write.maps.001"}
	})
	if len(got) != 0 {
		t.Errorf("optional slot should accept write: %v", got)
	}
}

func TestProblemTextsIncludeNewFields(t *testing.T) {
	c, err := content.Load(okDir)
	if err != nil {
		t.Fatal(err)
	}
	keys := func(p *content.Problem) []string {
		var ks []string
		for _, nt := range content.ProblemTexts(p) {
			ks = append(ks, nt.Key)
		}
		return ks
	}
	want := []string{"review.request", "review.summary.choices[0]", "review.summary.choices[2]",
		"review.summary.explanation", "review.issues[0].explanation", "review.issues[0].instruction"}
	got := keys(prob(c, reviewID))
	for _, w := range want {
		if !containsStr(got, w) {
			t.Errorf("review texts missing %q in %v", w, got)
		}
	}
	b := addBrief(c, cond("nil-map-write"), cond("nil-map-write"))
	got = keys(b)
	for _, w := range []string{"brief.request", "brief.conditions[0].text", "brief.conditions[0].explanation",
		"brief.conditions[1].text", "brief.conditions[1].explanation"} {
		if !containsStr(got, w) {
			t.Errorf("brief texts missing %q in %v", w, got)
		}
	}
	// gradingNote is optional: listed only where it is written.
	if containsStr(got, "brief.conditions[1].gradingNote") {
		t.Errorf("a condition without gradingNote lists one: %v", got)
	}
	b.Brief.Conditions[1].GradingNote = &content.Text{Ko: "글"}
	prob(c, reviewID).Review.Issues[0].GradingNote = &content.Text{Ko: "글"}
	if got := keys(b); !containsStr(got, "brief.conditions[1].gradingNote") {
		t.Errorf("brief texts miss the grading note: %v", got)
	}
	if got := keys(prob(c, reviewID)); !containsStr(got, "review.issues[0].gradingNote") {
		t.Errorf("review texts miss the grading note: %v", got)
	}
}

func containsStr(s []string, v string) bool {
	for _, x := range s {
		if x == v {
			return true
		}
	}
	return false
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
