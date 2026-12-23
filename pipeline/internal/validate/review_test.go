package validate

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strings"
	"testing"
	"time"

	"prolang/internal/content"
)

var reviewEnv = Env{
	Allowed: map[string]bool{"fmt": true, "sync": true, "testing": true, "unsafe": true},
	Timeout: 90 * time.Second,
	Pitfalls: map[string]content.Pitfall{
		"nil-map-write": {ID: "nil-map-write", Kind: "structure"},
	},
}

// reviewSlots caps how many review fixtures run go commands at once, so they
// do not starve timing-sensitive tests running in parallel with them.
var reviewSlots = make(chan struct{}, 4)

// checkReview validates a review fixture and compares exact finding codes;
// sub, if set, must appear in the first finding's message. Fixtures are
// independent, so the subtests run in parallel.
func checkReview(t *testing.T, id, sub string, want ...string) Result {
	t.Helper()
	t.Parallel()
	reviewSlots <- struct{}{}
	defer func() { <-reviewSlots }()
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-review", id))
	r := ValidateProblem(context.Background(), reviewEnv, p)
	if want == nil {
		want = []string{}
	}
	if got := codes(r); !reflect.DeepEqual(got, want) {
		t.Fatalf("codes = %v, want %v\nfindings: %+v", got, want, r.Findings)
	}
	for _, f := range r.Findings {
		if f.ProblemID != p.ID {
			t.Errorf("finding %s has ProblemID %q", f.Code, f.ProblemID)
		}
	}
	if sub != "" && !strings.Contains(r.Findings[0].Message, sub) {
		t.Errorf("message %q should contain %q", r.Findings[0].Message, sub)
	}
	return r
}

func rid(n int) string { return fmt.Sprintf("review.nil-map-write.%03d", n) }

// Visible tests pass on code/, the hidden test fails on it, fixed/ is clean.
// A review always needs a human to read the summary question.
func TestReviewOK(t *testing.T) {
	if r := checkReview(t, rid(1), ""); !r.NeedsHumanReview {
		t.Error("review must always set NeedsHumanReview")
	}
}

func TestReviewVisibleFails(t *testing.T) {
	checkReview(t, rid(2), "TestCountWordsNil", "E_VISIBLE_FAILS")
}

func TestReviewHiddenPasses(t *testing.T) {
	checkReview(t, rid(3), "TestCountWords", "E_NOT_DETECTED")
}

func TestReviewUnknownHiddenName(t *testing.T) {
	checkReview(t, rid(4), "TestNoSuchTest", "E_SCHEMA")
}

func TestReviewUnmappedFailure(t *testing.T) {
	checkReview(t, rid(5), "TestCountTriples", "E_UNMAPPED_FAILURE")
}

func TestReviewFixedNotClean(t *testing.T) {
	checkReview(t, rid(6), "staticcheck", "E_FIXED_NOT_CLEAN")
}

// _test.go files in code/, a name shared by tests/ and hidden/.
func TestReviewFileLayout(t *testing.T) {
	r := checkReview(t, rid(7), "code/extra_test.go: must not be a *_test.go file", "E_SCHEMA", "E_SCHEMA")
	if !strings.Contains(r.Findings[1].Message, "hidden/main_test.go: same file name exists in tests/") {
		t.Errorf("second finding: %s", r.Findings[1].Message)
	}
}

// tests/ runs in the learner's browser, so it must follow the runner's test contract.
func TestReviewVisibleTestContract(t *testing.T) {
	checkReview(t, rid(8), "TestMain", "E_TEST_CONTRACT")
}

// hidden/ runs on the host with network access: only the standard library.
func TestReviewHiddenStdlibOnly(t *testing.T) {
	checkReview(t, rid(9), "hidden/hidden_test.go: import not in the standard library: example.com/counts", "E_IMPORT")
}

func TestReviewCodeDoesNotCompile(t *testing.T) {
	checkReview(t, rid(10), "undefinedThing", "E_SCHEMA")
}

func TestReviewMissingFixed(t *testing.T) {
	checkReview(t, rid(11), "fixed/", "E_SCHEMA")
}

func TestReviewUnknownPitfall(t *testing.T) {
	checkReview(t, rid(12), "p-other", "E_REF", "E_REF")
}

func TestReviewHiddenDoesNotCompile(t *testing.T) {
	checkReview(t, rid(13), "undefinedHelper", "E_SCHEMA")
}

func TestReviewNilSpec(t *testing.T) {
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-review", rid(1)))
	p.Review = nil
	r := ValidateProblem(context.Background(), reviewEnv, p)
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) {
		t.Fatalf("codes = %v", got)
	}
}

func TestFailedTests(t *testing.T) {
	lines := func(ev ...string) string { return strings.Join(ev, "\n") + "\n" }
	cases := []struct {
		name string
		out  string
		exit int
		want []string
	}{
		{"fails", lines(
			`{"Action":"run","Test":"TestA"}`, `{"Action":"fail","Test":"TestA"}`,
			`{"Action":"run","Test":"TestB"}`, `{"Action":"pass","Test":"TestB"}`,
			`{"Action":"fail"}`), 1, []string{"TestA"}},
		{"all pass", lines(`{"Action":"run","Test":"TestA"}`, `{"Action":"pass","Test":"TestA"}`, `{"Action":"pass"}`), 0, nil},
		{"panic without a fail event takes the last run", lines(
			`{"Action":"run","Test":"TestA"}`, `{"Action":"pass","Test":"TestA"}`,
			`{"Action":"run","Test":"TestB"}`, `{"Action":"output","Test":"TestB","Output":"panic: boom\n"}`,
			`{"Action":"fail"}`), 1, []string{"TestB"}},
		{"non-JSON lines are skipped", "FAIL\tprolang [build failed]\n" + lines(`{"Action":"fail"}`), 1, nil},
	}
	for _, tc := range cases {
		got := failedTests(tc.out, tc.exit)
		var names []string
		for n := range got {
			names = append(names, n)
		}
		sort.Strings(names)
		if !reflect.DeepEqual(names, tc.want) {
			t.Errorf("%s: failed = %v, want %v", tc.name, names, tc.want)
		}
	}
}

// A helper in hidden/ is not a test: it cannot be named by hiddenTests.
func TestCheckHiddenNamesNeedsTestPrefix(t *testing.T) {
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-review", rid(1)))
	p.Review.Issues[0].HiddenTests = []string{"helper"}
	src := []byte("package main\n\nimport \"testing\"\n\nfunc helper(t *testing.T) {}\n")
	fs := checkHiddenNames(context.Background(), reviewEnv, p, map[string][]byte{"h_test.go": src})
	if got := len(fs); got != 1 || fs[0].Code != "E_SCHEMA" {
		t.Fatalf("findings: %+v", fs)
	}
}

// cleanProblem turns the passing fixture into one with nothing to fix: its
// fixed/ code becomes code/.
func cleanProblem(t *testing.T) *content.Problem {
	t.Helper()
	src := filepath.Join("..", "..", "testdata", "problems-review", rid(1))
	p := loadOne(t, src)
	p.Dir = t.TempDir()
	for from, to := range map[string]string{"fixed": "code", "tests": "tests", "hidden": "hidden"} {
		if err := os.CopyFS(filepath.Join(p.Dir, to), os.DirFS(filepath.Join(src, from))); err != nil {
			t.Fatal(err)
		}
	}
	p.Pitfalls = []string{}
	p.Review.Issues = nil
	p.Review.Clean = []content.CleanNote{{File: "main.go", Lines: [2]int{1, 1}, Explanation: content.Text{Ko: "괜찮다"}}}
	return p
}

func TestReviewClean(t *testing.T) {
	src := filepath.Join("..", "..", "testdata", "problems-review", rid(1))
	for _, tc := range []struct {
		name string
		f    func(p *content.Problem) error
		want []string
	}{
		{"ok", func(p *content.Problem) error { return nil }, []string{}},
		{"hidden test fails", func(p *content.Problem) error {
			if err := os.RemoveAll(filepath.Join(p.Dir, "code")); err != nil {
				return err
			}
			return os.CopyFS(filepath.Join(p.Dir, "code"), os.DirFS(filepath.Join(src, "code")))
		}, []string{"E_UNMAPPED_FAILURE"}},
		{"has fixed", func(p *content.Problem) error { return os.Mkdir(filepath.Join(p.Dir, "fixed"), 0o755) }, []string{"E_SCHEMA"}},
		{"lines outside", func(p *content.Problem) error { p.Review.Clean[0].Lines = [2]int{1, 999}; return nil }, []string{"E_LINES_RANGE"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			reviewSlots <- struct{}{}
			defer func() { <-reviewSlots }()
			p := cleanProblem(t)
			if err := tc.f(p); err != nil {
				t.Fatal(err)
			}
			r := ValidateProblem(context.Background(), reviewEnv, p)
			if got := codes(r); !reflect.DeepEqual(got, tc.want) {
				t.Errorf("codes = %v, want %v\nfindings: %+v", got, tc.want, r.Findings)
			}
		})
	}
}

// A mark's line decides its issue before anyone reads it, so an accepted line
// must exist and belong to one issue only.
func TestAlsoLines(t *testing.T) {
	code := map[string][]byte{"main.go": []byte("1\n2\n3\n4\n5\n6\n7\n8\n"), "b.go": []byte("1\n2\n")}
	also := func(lines ...int) (out []content.AlsoLine) {
		for _, n := range lines {
			out = append(out, content.AlsoLine{Line: n, Why: "이유"})
		}
		return out
	}
	for _, tc := range []struct {
		name          string
		first, second []content.AlsoLine
		file          string // of the second issue
		want          []string
	}{
		{"none", nil, nil, "main.go", nil},
		{"ok", also(1, 8), also(4), "main.go", nil},
		{"own line", also(3), nil, "main.go", []string{"E_SCHEMA"}},
		{"line of a later issue", also(6), nil, "main.go", []string{"E_SCHEMA"}},
		{"line of an earlier issue", nil, also(2), "main.go", []string{"E_SCHEMA"}},
		{"same line number in another file", also(6), nil, "b.go", nil},
		{"listed twice", also(4, 4), nil, "main.go", []string{"E_SCHEMA"}},
		{"accepted for two issues", also(4), also(4), "main.go", []string{"E_SCHEMA"}},
		{"before the file", also(0), nil, "main.go", []string{"E_LINES_RANGE"}},
		{"after the file", also(9), nil, "main.go", []string{"E_LINES_RANGE"}},
		{"no reason", []content.AlsoLine{{Line: 4, Why: " "}}, nil, "main.go", []string{"E_SCHEMA"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			second := content.Issue{File: tc.file, Lines: [2]int{6, 7}, AlsoLines: tc.second}
			if tc.file == "b.go" {
				second.Lines = [2]int{1, 1}
			}
			p := &content.Problem{ID: "review.x.001", Review: &content.ReviewSpec{Issues: []content.Issue{
				{File: "main.go", Lines: [2]int{2, 3}, AlsoLines: tc.first}, second,
			}}}
			var got []string
			for _, f := range checkAlsoLines(p, code) {
				got = append(got, f.Code)
			}
			if !reflect.DeepEqual(got, tc.want) {
				t.Errorf("codes = %v, want %v", got, tc.want)
			}
		})
	}
}

func TestAlsoLineInAnotherFile(t *testing.T) {
	code := map[string][]byte{"main.go": []byte("1\n2\n3\n"), "b.go": []byte("1\n2\n")}
	for _, tc := range []struct {
		name string
		also content.AlsoLine
		want []string
	}{
		{"ok", content.AlsoLine{File: "b.go", Line: 2, Why: "이유"}, nil},
		{"line of an issue there", content.AlsoLine{File: "b.go", Line: 1, Why: "이유"}, []string{"E_SCHEMA"}},
		{"after that file", content.AlsoLine{File: "b.go", Line: 3, Why: "이유"}, []string{"E_LINES_RANGE"}},
		{"no such file", content.AlsoLine{File: "c.go", Line: 1, Why: "이유"}, []string{"E_LINES_RANGE"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p := &content.Problem{ID: "review.x.001", Review: &content.ReviewSpec{Issues: []content.Issue{
				{File: "main.go", Lines: [2]int{2, 2}, AlsoLines: []content.AlsoLine{tc.also}},
				{File: "b.go", Lines: [2]int{1, 1}},
			}}}
			var got []string
			for _, f := range checkAlsoLines(p, code) {
				got = append(got, f.Code)
			}
			if !reflect.DeepEqual(got, tc.want) {
				t.Errorf("codes = %v, want %v", got, tc.want)
			}
		})
	}
}

func TestCheckChange(t *testing.T) {
	files := func(pairs ...string) map[string][]byte {
		m := map[string][]byte{}
		for i := 0; i < len(pairs); i += 2 {
			m[pairs[i]] = []byte(pairs[i+1])
		}
		return m
	}
	for _, tc := range []struct {
		name         string
		before, code map[string][]byte
		want         int
	}{
		{"changed file", files("a.go", "1", "b.go", "1", "c.go", "1"), files("a.go", "2", "b.go", "1", "c.go", "1"), 0},
		{"new file", files("a.go", "1", "b.go", "1"), files("a.go", "1", "b.go", "1", "c.go", "1"), 0},
		{"nothing changed", files("a.go", "1", "b.go", "1", "c.go", "1"), files("a.go", "1", "b.go", "1", "c.go", "1"), 1},
		{"removed file", files("a.go", "1", "b.go", "1", "c.go", "1", "d.go", "1"), files("a.go", "1", "b.go", "1", "c.go", "1"), 1},
		{"two files", files("a.go", "1", "b.go", "1"), files("a.go", "2", "b.go", "1"), 1},
		{"six files", files("a.go", "1"), files("a.go", "1", "b.go", "", "c.go", "", "d.go", "", "e.go", "", "f.go", ""), 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if fs := checkChange(&content.Problem{ID: "review.change.001"}, tc.before, tc.code); len(fs) != tc.want {
				t.Errorf("findings = %+v, want %d", fs, tc.want)
			}
		})
	}
}

// before/ belongs to a change and to nothing else.
func TestReviewBeforeWithoutChange(t *testing.T) {
	p := cleanProblem(t)
	if err := os.Mkdir(filepath.Join(p.Dir, "before"), 0o755); err != nil {
		t.Fatal(err)
	}
	if got := codes(ValidateProblem(context.Background(), reviewEnv, p)); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) {
		t.Errorf("codes = %v, want [E_SCHEMA]", got)
	}
}

// The check runs as part of validating a review.
func TestReviewAlsoLineInsideTheIssue(t *testing.T) {
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-review", rid(1)))
	p.Review.Issues[0].AlsoLines = []content.AlsoLine{{Line: p.Review.Issues[0].Lines[0], Why: "이유"}}
	if got := codes(ValidateProblem(context.Background(), reviewEnv, p)); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) {
		t.Errorf("codes = %v, want [E_SCHEMA]", got)
	}
}

// Only fixed/ is run, so an instruction or explanation that shows another fix
// has not been tried.
func TestShownFix(t *testing.T) {
	code := map[string][]byte{"main.go": []byte("before := days\ndays = append(before[:i], before[i+1:]...)\n")}
	fixed := map[string][]byte{"main.go": []byte("before := days\ndays = slices.Concat(before[:i], before[i+1:])\nif ok {\n\treturn []int{}\n}\n")}
	for _, tc := range []struct {
		name, instruction, explanation string
		bad                            int
	}{
		{"plain words", "새 목록에 담아 줘", "같은 배열이다.", 0},
		{"names from both", "`append` 말고 `slices.Concat`으로 `days`에 넣어 줘", "`slices.Clone`도 된다.", 0},
		{"parts left out", "`slices.Concat(before[:i], ...)`로 바꿔 줘", "", 0},
		{"a value", "지금은 `null`이나 `false`가 나와", "", 0},
		{"another fix", "`before`를 `slices.Clone(days)`으로 복사해 줘", "", 1},
		{"spacing does not matter", "`return []int{ }`", "```go\nif ok {\n    return []int{}\n}\n```", 0},
		{"block left as it was", "", "```go\ndays = append(before[:i], before[i+1:]...)\n```", 1},
		{"comment and blank line in a block", "", "```go\nbefore := days\n\n// ...\n```", 0},
	} {
		t.Run(tc.name, func(t *testing.T) {
			p := &content.Problem{ID: "review.x.001", Review: &content.ReviewSpec{Issues: []content.Issue{
				{Instruction: content.Text{Ko: tc.instruction}, Explanation: content.Text{Ko: tc.explanation}},
			}}}
			if fs := checkShownFix(p, code, fixed); len(fs) != tc.bad {
				t.Errorf("findings = %+v, want %d", fs, tc.bad)
			}
		})
	}
}

// The check runs as part of validating a review.
func TestReviewShowsAnotherFix(t *testing.T) {
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-review", rid(1)))
	p.Review.Issues[0].Instruction.Ko = "`maps.Clone(counts)`로 바꿔 줘"
	if got := codes(ValidateProblem(context.Background(), reviewEnv, p)); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) {
		t.Errorf("codes = %v, want [E_SCHEMA]", got)
	}
}
