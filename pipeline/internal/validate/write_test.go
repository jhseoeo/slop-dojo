package validate

import (
	"context"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

var writeEnv = Env{
	Allowed: map[string]bool{"fmt": true, "strings": true, "testing": true, "unsafe": true},
	Timeout: 40 * time.Second,
}

// checkWrite validates a write fixture and compares the exact finding codes.
// Fixtures are independent, so the subtests run in parallel.
func checkWrite(t *testing.T, id string, want ...string) {
	t.Helper()
	t.Parallel()
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-write", id))
	r := ValidateProblem(context.Background(), writeEnv, p)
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
}

// checkWriteMsg is checkWrite plus a substring check on the first finding.
func checkWriteMsg(t *testing.T, id, sub string, want ...string) {
	t.Helper()
	t.Parallel()
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-write", id))
	r := ValidateProblem(context.Background(), writeEnv, p)
	if got := codes(r); !reflect.DeepEqual(got, want) {
		t.Fatalf("codes = %v, want %v\nfindings: %+v", got, want, r.Findings)
	}
	if !strings.Contains(r.Findings[0].Message, sub) {
		t.Errorf("message %q should contain %q", r.Findings[0].Message, sub)
	}
}

func TestWriteOK(t *testing.T) { checkWrite(t, "write.maps.001") }

func TestWriteSolutionFails(t *testing.T) {
	checkWriteMsg(t, "write.maps.002", "solution/", "E_SOLUTION_FAILS")
}

func TestWriteWrongPasses(t *testing.T) {
	checkWriteMsg(t, "write.maps.003", "wrong/2/", "E_WRONG_PASSES")
}

func TestWriteStarterPasses(t *testing.T) { checkWrite(t, "write.maps.004", "E_STARTER_PASSES") }

func TestWriteStarterBroken(t *testing.T) {
	checkWriteMsg(t, "write.maps.005", "undefinedThing", "E_STARTER_BROKEN")
}

func TestWriteTestContract(t *testing.T) { checkWrite(t, "write.maps.006", "E_TEST_CONTRACT") }

func TestWriteWithMain(t *testing.T) { checkWrite(t, "write.maps.007") }

func TestWriteBadMode(t *testing.T) { checkWriteMsg(t, "write.maps.008", "fill", "E_SCHEMA") }

func TestWriteNoWrongDir(t *testing.T) { checkWriteMsg(t, "write.maps.009", "wrong/", "E_SCHEMA") }

func TestWriteEmptyWrongDir(t *testing.T) { checkWriteMsg(t, "write.maps.010", "wrong/", "E_SCHEMA") }

func TestWriteTestFileName(t *testing.T) {
	checkWriteMsg(t, "write.maps.011", "count_tests.go", "E_SCHEMA")
}

func TestWriteLearnerTestFile(t *testing.T) {
	checkWriteMsg(t, "write.maps.012", "main_test.go", "E_SCHEMA")
}

func TestWriteNameCollision(t *testing.T) {
	checkWriteMsg(t, "write.maps.013", "count_test.go", "E_SCHEMA", "E_SCHEMA") // _test.go in learner code, and the clash
}

func TestWriteSolutionTimesOut(t *testing.T) {
	t.Parallel()
	id := "write.maps.014"
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-write", id))
	env := writeEnv
	env.Timeout = 20 * time.Second
	r := ValidateProblem(context.Background(), env, p)
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_TIMEOUT"}) {
		t.Fatalf("codes = %v, want [E_TIMEOUT]\n%+v", got, r.Findings)
	}
}

// A wrong variant or starter that never terminates counts as failing.
func TestWriteWrongAndStarterTimeoutCountAsFailing(t *testing.T) {
	t.Parallel()
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-write", "write.maps.015"))
	env := writeEnv
	env.Timeout = 20 * time.Second
	r := ValidateProblem(context.Background(), env, p)
	if got := codes(r); len(got) != 0 {
		t.Fatalf("codes = %v, want none\n%+v", got, r.Findings)
	}
}

// Code rejected by the common checks must not be run: this solution would
// time out if it were.
func TestWriteRejectedNotRun(t *testing.T) {
	t.Parallel()
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-write", "write.maps.016"))
	env := writeEnv
	env.Timeout = 5 * time.Second
	start := time.Now()
	r := ValidateProblem(context.Background(), env, p)
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_IMPORT"}) {
		t.Fatalf("codes = %v, want [E_IMPORT]\n%+v", got, r.Findings)
	}
	if time.Since(start) >= env.Timeout {
		t.Error("code seems to have been run")
	}
}

func TestWriteNilSpec(t *testing.T) {
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-write", "write.maps.001"))
	p.Write = nil
	r := ValidateProblem(context.Background(), writeEnv, p)
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) {
		t.Fatalf("codes = %v", got)
	}
}

func TestWriteWrongBroken(t *testing.T) {
	checkWriteMsg(t, "write.maps.017", "wrong/2/", "E_WRONG_BROKEN")
}
