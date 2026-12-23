package validate

import (
	"context"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"prolang/internal/content"
)

func i18nProblem(prompt, expl content.Text) *content.Problem {
	return &content.Problem{
		ID: "review.x.001", Type: "review", Prompt: prompt,
		Review: &content.ReviewSpec{
			Request: content.Text{Ko: "요청", En: "request"},
			Summary: content.SummarySpec{Explanation: content.Text{Ko: "요약", En: "summary"}},
			Issues: []content.Issue{
				{Explanation: content.Text{Ko: "첫째", En: "first"}, Instruction: content.Text{Ko: "지시", En: "instruct"}},
				{Explanation: expl, Instruction: content.Text{Ko: "지시", En: "instruct"}},
			}},
	}
}

func TestCheckI18n(t *testing.T) {
	noted := func(note content.Text) *content.Problem {
		p := i18nProblem(content.Text{Ko: "가"}, content.Text{Ko: "나"})
		p.Review.Issues[1].GradingNote = &note
		return p
	}
	ok := content.Text{Ko: "`make`로 만든다", En: "Create it with `make`"}
	tests := []struct {
		name      string
		p         *content.Problem
		requireEn bool
		wantMsg   string // substring of the only finding; "" means no findings
	}{
		{"ok", i18nProblem(ok, ok), true, ""},
		{"ko missing", i18nProblem(content.Text{En: "x"}, ok), false, "prompt: ko text is empty"},
		{"en missing not required", i18nProblem(content.Text{Ko: "가"}, ok), false, ""},
		{"en missing required", i18nProblem(content.Text{Ko: "가"}, ok), true, "prompt: en text is missing"},
		{"issue en missing required", i18nProblem(ok, content.Text{Ko: "나"}), true, "review.issues[1].explanation: en text is missing"},
		{"inline mismatch", i18nProblem(ok, content.Text{Ko: "`make`를 쓴다", En: "Use `new`"}), false, "review.issues[1].explanation: code fragments differ"},
		{"fenced mismatch",
			i18nProblem(content.Text{Ko: "예:\n```go\nx := 1\n```\n", En: "e.g.\n```go\nx := 2\n```\n"}, ok), false, "prompt: code fragments differ"},
		{"fenced same, order and info string ignored",
			i18nProblem(content.Text{Ko: "```go\nx := 1\n```와 `y`", En: "`y` and\n```\nx := 1\n```"}, ok), true, ""},
		{"fenced content not double counted as inline",
			i18nProblem(content.Text{Ko: "```\na `b` c\n```", En: "```\na `b` c\n```"}, ok), true, ""},
		{"grading note empty", noted(content.Text{}), false, "review.issues[1].gradingNote: ko text is empty"},
		{"grading note filled", noted(content.Text{Ko: "글"}), false, ""},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			fs := CheckI18n(tc.p, tc.requireEn)
			if tc.wantMsg == "" {
				if len(fs) != 0 {
					t.Fatalf("want no findings, got %+v", fs)
				}
				return
			}
			if len(fs) != 1 || fs[0].Code != "E_I18N" || fs[0].ProblemID != "review.x.001" || !strings.Contains(fs[0].Message, tc.wantMsg) {
				t.Fatalf("want one E_I18N containing %q, got %+v", tc.wantMsg, fs)
			}
		})
	}
}

func TestCheckI18nNamesDifferingFragments(t *testing.T) {
	p := &content.Problem{ID: "quiz.x.001", Prompt: content.Text{Ko: "`a` `b`", En: "`a` `c`"}}
	fs := CheckI18n(p, false)
	if len(fs) != 1 || !strings.Contains(fs[0].Message, `["b"]`) || !strings.Contains(fs[0].Message, `["c"]`) {
		t.Fatalf("got %+v", fs)
	}
}

func TestCheckI18nWalksQuizAndWrite(t *testing.T) {
	q := &content.Problem{ID: "quiz.x.001", Prompt: content.Text{Ko: "가"}, Quiz: &content.QuizSpec{}}
	w := &content.Problem{ID: "write.x.001", Prompt: content.Text{Ko: "가"}, Write: &content.WriteSpec{}}
	if fs := CheckI18n(q, false); len(fs) != 1 || !strings.Contains(fs[0].Message, "quiz.explanation") {
		t.Fatalf("quiz: %+v", fs)
	}
	if fs := CheckI18n(w, false); len(fs) != 1 || !strings.Contains(fs[0].Message, "write.explanation") {
		t.Fatalf("write: %+v", fs)
	}
}

func TestHangulInCode(t *testing.T) {
	src := "package main\n\nimport \"fmt\"\n\n// Greet says hello.\nfunc main() {\n" +
		"\tx := 1 // 한 개\n\tfmt.Println(\"hi\", x)\n\ts := `line one\n두 번째 줄`\n\tfmt.Println(s, 'ㄱ')\n" +
		"\t/* ok\n\t   ᄀ jamo */\n\t변수 := 2\n\tfmt.Println(변수)\n}\n"
	got := hangulLines([]byte(src))
	want := []int{7, 10, 11, 13} // comment, raw string's 2nd line, rune literal, jamo in block comment; identifiers are not checked
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("hangulLines = %v, want %v", got, want)
	}
	if got := hangulLines([]byte("package main\n\n// Plain English.\nvar s = \"café ✓\"\n")); len(got) != 0 {
		t.Fatalf("non-Hangul text flagged: %v", got)
	}
}

// Shipped code must keep comments and string literals in English (spec §7.5);
// never-shipped dirs (wrong/, detect/) are not checked.
func TestHangulInLearnerDirs(t *testing.T) {
	p := fixture(t, "card.basic.001")
	dir := t.TempDir()
	src := "package main\n\nimport \"fmt\"\n\nfunc main() {\n\t// 인사한다\n\tfmt.Println(\"hello\")\n}\n"
	if err := os.MkdirAll(filepath.Join(dir, "example"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "example", "main.go"), []byte(src), 0o644); err != nil {
		t.Fatal(err)
	}
	p.Dir = dir
	r := expectCodes(t, p, "E_I18N")
	if !strings.Contains(r.Findings[0].Message, "example/main.go:6") {
		t.Errorf("finding should name file:line: %s", r.Findings[0].Message)
	}

	// write: solution/ is shipped code, wrong/ is not.
	src2 := copyTree(t, filepath.Join("..", "..", "testdata", "problems-write", "write.maps.001"))
	for _, f := range []string{"solution/main.go", "wrong/1/main.go"} {
		path := filepath.Join(src2, filepath.FromSlash(f))
		b, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		b = []byte(strings.Replace(string(b), "// Count returns how many times each word occurs.", "// Count는 단어 수를 센다.", 1))
		if err := os.WriteFile(path, b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	w := loadOne(t, src2)
	rw := ValidateProblem(context.Background(), writeEnv, w)
	if got := codes(rw); !reflect.DeepEqual(got, []string{"E_I18N"}) || !strings.Contains(rw.Findings[0].Message, "solution/main.go:3") {
		t.Fatalf("want one E_I18N for solution/main.go:3, got %+v", rw.Findings)
	}
}

// copyTree copies dir into a fresh temp dir and returns the copy's path.
func copyTree(t *testing.T, dir string) string {
	t.Helper()
	dst := t.TempDir()
	err := filepath.WalkDir(dir, func(path string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(dir, path)
		if d.IsDir() {
			return os.MkdirAll(filepath.Join(dst, rel), 0o755)
		}
		b, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		return os.WriteFile(filepath.Join(dst, rel), b, 0o644)
	})
	if err != nil {
		t.Fatal(err)
	}
	return dst
}
