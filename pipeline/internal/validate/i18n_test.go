package validate

import (
	"strings"
	"testing"

	"prolang/internal/content"
)

func i18nProblem(prompt, expl content.Text) *content.Problem {
	return &content.Problem{
		ID: "review.x.001", Type: "review", Prompt: prompt,
		Review: &content.ReviewSpec{Issues: []content.Issue{
			{Explanation: content.Text{Ko: "첫째", En: "first"}},
			{Explanation: expl},
		}},
	}
}

func TestCheckI18n(t *testing.T) {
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
