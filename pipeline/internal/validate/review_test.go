package validate

import (
	"context"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"prolang/internal/content"
)

var reviewEnv = Env{
	Allowed: map[string]bool{"fmt": true, "sync": true, "unsafe": true},
	Timeout: 90 * time.Second,
	Pitfalls: map[string]content.Pitfall{
		"p-vet":    {ID: "p-vet", Detection: "vet"},
		"p-race":   {ID: "p-race", Detection: "race"},
		"p-test":   {ID: "p-test", Detection: "test"},
		"p-static": {ID: "p-static", Detection: "static"},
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

func TestReviewVetOK(t *testing.T) {
	if r := checkReview(t, "review.vet-pitfall.001", ""); r.NeedsHumanReview {
		t.Error("vet detection needs no human review")
	}
}

func TestReviewTestOK(t *testing.T) { checkReview(t, "review.nil-map-write.001", "") }

// Host-only dirs skip the browser allow-list, but a module download would run
// third-party code here: only standard-library imports are allowed. Nothing
// is built or run (had fixed/ been vetted, the unresolvable import would add
// E_FIXED_NOT_CLEAN).
func TestReviewHostOnlyDirsStdlibOnly(t *testing.T) {
	r := checkReview(t, "review.nil-map-write.005", "fixed/main.go: import not in the standard library: example.com/counts", "E_IMPORT", "E_IMPORT")
	if !strings.Contains(r.Findings[1].Message, "detect/main_test.go") || !strings.Contains(r.Findings[1].Message, "github.com/stretchr/testify/require") {
		t.Errorf("second finding should name detect/main_test.go and its import: %s", r.Findings[1].Message)
	}
}
func TestReviewRaceOK(t *testing.T) { checkReview(t, "review.data-race.001", "") }
func TestReviewVetOutsideRange(t *testing.T) {
	checkReview(t, "review.vet-pitfall.002", "main.go:5-6", "E_DETECTED_OUTSIDE")
}
func TestReviewLinesOutOfRange(t *testing.T) {
	checkReview(t, "review.vet-pitfall.004", "1..8", "E_LINES_RANGE")
}
func TestReviewUnknownPitfall(t *testing.T) {
	checkReview(t, "review.vet-pitfall.005", "p-other", "E_REF")
}
func TestReviewCodeDoesNotCompile(t *testing.T) {
	checkReview(t, "review.vet-pitfall.006", "undefinedThing", "E_SCHEMA")
}
func TestReviewMissingFixed(t *testing.T) {
	checkReview(t, "review.vet-pitfall.007", "fixed/", "E_SCHEMA")
}
func TestReviewDetectFileNaming(t *testing.T) {
	checkReview(t, "review.vet-pitfall.010", "_test.go", "E_SCHEMA", "E_SCHEMA", "E_SCHEMA")
}

func TestReviewStaticNeedsHuman(t *testing.T) {
	if r := checkReview(t, "review.static-pitfall.001", ""); !r.NeedsHumanReview {
		t.Error("static detection must set NeedsHumanReview")
	}
}

func TestReviewNotDetected(t *testing.T) {
	checkReview(t, "review.vet-pitfall.003", "reports nothing", "E_NOT_DETECTED")
}
func TestReviewTestNotDetected(t *testing.T) {
	checkReview(t, "review.nil-map-write.002", "", "E_NOT_DETECTED")
}
func TestReviewRaceNotDetected(t *testing.T) {
	checkReview(t, "review.data-race.002", "", "E_NOT_DETECTED")
}
func TestReviewRaceFailsWithoutRace(t *testing.T) {
	checkReview(t, "review.data-race.003", "no data race", "E_NOT_DETECTED")
}
func TestReviewDetectDoesNotCompile(t *testing.T) {
	checkReview(t, "review.nil-map-write.003", "does not compile with code/", "E_SCHEMA", "E_FIXED_NOT_CLEAN")
}
func TestReviewMissingDetect(t *testing.T) {
	checkReview(t, "review.nil-map-write.004", "detect/", "E_SCHEMA")
}
func TestReviewMissingDetectRace(t *testing.T) {
	checkReview(t, "review.data-race.004", "detect/", "E_SCHEMA")
}

func TestReviewFixedNotClean(t *testing.T) {
	checkReview(t, "review.vet-pitfall.008", "staticcheck", "E_FIXED_NOT_CLEAN")
}
func TestReviewFixedVetNotClean(t *testing.T) {
	checkReview(t, "review.vet-pitfall.009", "go vet", "E_FIXED_NOT_CLEAN")
}
func TestReviewFixedStillRaces(t *testing.T) {
	checkReview(t, "review.data-race.005", "DATA RACE", "E_FIXED_NOT_CLEAN")
}

func TestReviewNilSpec(t *testing.T) {
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-review", "review.vet-pitfall.001"))
	p.Review = nil
	r := ValidateProblem(context.Background(), reviewEnv, p)
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) {
		t.Fatalf("codes = %v", got)
	}
}
