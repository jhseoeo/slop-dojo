package validate

import (
	"context"
	"fmt"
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
	checkReview(t, rid(7), "_test.go", "E_SCHEMA", "E_SCHEMA")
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
