package validate

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"prolang/internal/content"
)

var testEnv = Env{
	Allowed:    map[string]bool{"fmt": true, "strings": true, "sort": true, "errors": true, "unsafe": true},
	RunTimeout: 30 * time.Second, // generous: `go run` builds first, and the suite runs packages in parallel
}

// loadOne reads a single problem from dir (name = problem ID).
func loadOne(t *testing.T, dir string) *content.Problem {
	t.Helper()
	b, err := os.ReadFile(filepath.Join(dir, "problem.json"))
	if err != nil {
		t.Fatal(err)
	}
	var p content.Problem
	if err := json.Unmarshal(b, &p); err != nil {
		t.Fatal(err)
	}
	p.Dir = dir
	return &p
}

func fixture(t *testing.T, id string) *content.Problem {
	return loadOne(t, filepath.Join("..", "..", "testdata", "problems-cardquiz", id))
}

func codes(r Result) []string {
	out := []string{}
	for _, f := range r.Findings {
		out = append(out, f.Code)
	}
	return out
}

func expectCodes(t *testing.T, p *content.Problem, want ...string) Result {
	t.Helper()
	return expectCodesEnv(t, testEnv, p, want...)
}

func expectCodesEnv(t *testing.T, env Env, p *content.Problem, want ...string) Result {
	t.Helper()
	r := ValidateProblem(context.Background(), env, p)
	if r.ProblemID != p.ID {
		t.Errorf("Result.ProblemID = %q, want %q", r.ProblemID, p.ID)
	}
	for _, f := range r.Findings {
		if f.ProblemID != p.ID {
			t.Errorf("finding %s has ProblemID %q, want %q", f.Code, f.ProblemID, p.ID)
		}
	}
	if want == nil {
		want = []string{}
	}
	if got := codes(r); !reflect.DeepEqual(got, want) {
		t.Fatalf("codes = %v, want %v\nfindings: %+v", got, want, r.Findings)
	}
	return r
}

func TestCardOK(t *testing.T) { expectCodes(t, fixture(t, "card.basic.001")) }

func TestCardOutputMismatch(t *testing.T) {
	r := expectCodes(t, fixture(t, "card.basic.002"), "E_OUTPUT_MISMATCH")
	if !strings.Contains(r.Findings[0].Message, `"hello\n"`) {
		t.Errorf("message should contain actual output: %s", r.Findings[0].Message)
	}
}

func TestCardPanic(t *testing.T) {
	r := expectCodes(t, fixture(t, "card.panic.001"), "E_OUTPUT_MISMATCH")
	if !strings.Contains(r.Findings[0].Message, "boom") {
		t.Errorf("message should contain stderr: %s", r.Findings[0].Message)
	}
}

func TestQuizOK(t *testing.T) { expectCodes(t, fixture(t, "quiz.loops.001")) }

func TestQuizAnswerWrong(t *testing.T) {
	r := expectCodes(t, fixture(t, "quiz.loops.002"), "E_OUTPUT_MISMATCH")
	if !strings.Contains(r.Findings[0].Message, "(output matches choice 0)") {
		t.Errorf("hint should compare the trimmed output: %s", r.Findings[0].Message)
	}
}

// Choices are stored without the final newline; inner newlines stay.
func TestQuizMultiLineChoice(t *testing.T) { expectCodes(t, fixture(t, "quiz.loops.006")) }

func TestQuizChoiceTrailingNewline(t *testing.T) {
	p := fixture(t, "quiz.loops.001")
	p.Quiz.Choices = []string{"hello\n", "bye"}
	r := expectCodes(t, p, "E_SCHEMA")
	if !strings.Contains(r.Findings[0].Message, "newline") {
		t.Errorf("message should mention the newline: %s", r.Findings[0].Message)
	}
}

func TestQuizEmptyChoice(t *testing.T) {
	p := fixture(t, "quiz.loops.001")
	p.Quiz.Choices = []string{"hello", ""}
	r := expectCodes(t, p, "E_SCHEMA")
	if !strings.Contains(r.Findings[0].Message, "empty") {
		t.Errorf("message should say the choice is empty: %s", r.Findings[0].Message)
	}
}

// "hello" and "hello\n" are the same choice once the final newline is trimmed.
func TestQuizDuplicateAfterTrim(t *testing.T) {
	p := fixture(t, "quiz.loops.001")
	p.Quiz.Choices = []string{"hello", "hello\n"}
	r := expectCodes(t, p, "E_SCHEMA", "E_SCHEMA")
	if !strings.Contains(r.Findings[0].Message+r.Findings[1].Message, "identical") {
		t.Errorf("want a duplicate finding: %+v", r.Findings)
	}
}

func expectSchemaMsg(t *testing.T, id, sub string) {
	t.Helper()
	r := expectCodes(t, fixture(t, id), "E_SCHEMA")
	if !strings.Contains(r.Findings[0].Message, sub) {
		t.Errorf("%s: message %q should contain %q", id, r.Findings[0].Message, sub)
	}
}

func TestQuizDuplicateChoices(t *testing.T) {
	expectSchemaMsg(t, "quiz.loops.003", "identical")
}

func TestQuizChoiceCount(t *testing.T) {
	expectSchemaMsg(t, "quiz.loops.004", "want 2..6")
}

func TestQuizAnswerOutOfRange(t *testing.T) {
	expectSchemaMsg(t, "quiz.loops.005", "out of range")
}

func TestNotGofmt(t *testing.T) {
	// Built in a temp dir so the repo's testdata stays gofmt-clean.
	p := fixture(t, "card.basic.001")
	dir := t.TempDir()
	src := "package main\n\nimport \"fmt\"\n\nfunc main() {\nfmt.Println(\"hello\")\n}\n"
	if err := os.MkdirAll(filepath.Join(dir, "example"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "example", "main.go"), []byte(src), 0o644); err != nil {
		t.Fatal(err)
	}
	p.Dir = dir
	r := expectCodes(t, p, "E_GOFMT")
	if !strings.Contains(r.Findings[0].Message, "example/main.go") {
		t.Errorf("finding should name the file: %s", r.Findings[0].Message)
	}
}

func TestDisallowedImport(t *testing.T) {
	r := expectCodes(t, fixture(t, "card.import.001"), "E_IMPORT")
	if !strings.Contains(r.Findings[0].Message, "os/exec") {
		t.Errorf("finding should name the package: %s", r.Findings[0].Message)
	}
}

func TestRunTimeout(t *testing.T) {
	env := testEnv
	env.RunTimeout = 2 * time.Second
	expectCodesEnv(t, env, fixture(t, "card.timeout.001"), "E_TIMEOUT")
}

// Output past the browser runner's 64 KiB limit is a mismatch even if the
// expected output were a prefix of it.
func TestOutputOverflow(t *testing.T) {
	r := expectCodes(t, fixture(t, "card.flood.001"), "E_OUTPUT_MISMATCH")
	if !strings.Contains(r.Findings[0].Message, "exceeds 64 KiB") {
		t.Errorf("message should name the limit: %s", r.Findings[0].Message)
	}
	if len(r.Findings[0].Message) > 1000 {
		t.Errorf("message should not carry the whole output: %d bytes", len(r.Findings[0].Message))
	}
}

func TestWrongPackageName(t *testing.T) {
	expectCodes(t, fixture(t, "card.pkg.001"), "E_SCHEMA")
}

func TestMissingDir(t *testing.T) {
	expectCodes(t, fixture(t, "card.nodir.001"), "E_SCHEMA")
}

func TestUnknownTypes(t *testing.T) {
	p := fixture(t, "card.basic.001")
	p.Type = "bogus"
	expectCodes(t, p, "E_SCHEMA")
	p = fixture(t, "card.basic.001")
	p.Card = nil
	expectCodes(t, p, "E_SCHEMA")
}

// Code rejected by the common checks must not be executed: this program would
// hit E_TIMEOUT if it were run.
func TestRejectedCodeNotRun(t *testing.T) {
	start := time.Now()
	expectCodes(t, fixture(t, "card.import.002"), "E_IMPORT")
	if d := time.Since(start); d >= 2*time.Second {
		t.Errorf("took %s; program seems to have been run", d)
	}
}
