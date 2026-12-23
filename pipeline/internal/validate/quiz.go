package validate

import (
	"context"
	"fmt"
	"strings"

	"prolang/internal/content"
)

// validateQuiz: choices are 2..6, non-empty, stored without a final newline
// and distinct; Answer is in range; and code/ prints Choices[Answer] once the
// output's final newline(s) are trimmed (inner newlines must match exactly).
func validateQuiz(ctx context.Context, env Env, p *content.Problem) []Finding {
	files, fs := checkDir(ctx, env, p, dirCheck{name: "code", imports: true, learner: true})
	if files == nil {
		return fs
	}
	q := p.Quiz
	schemaBad := false
	if n := len(q.Choices); n < 2 || n > 6 {
		fs = append(fs, schema(p, "quiz has %d choices, want 2..6", n)...)
		schemaBad = true
	}
	seen := map[string]int{}
	for i, c := range q.Choices {
		switch {
		case c == "":
			fs = append(fs, schema(p, "choice %d is empty", i)...)
			schemaBad = true
		case strings.HasSuffix(c, "\n"):
			fs = append(fs, schema(p, "choice %d ends in a newline; store choices without the final newline", i)...)
			schemaBad = true
		}
		key := trimOutput(c)
		if j, dup := seen[key]; dup {
			fs = append(fs, schema(p, "choices %d and %d are identical: %q", j, i, key)...)
			schemaBad = true
		}
		seen[key] = i
	}
	if q.Answer < 0 || q.Answer >= len(q.Choices) {
		fs = append(fs, schema(p, "answer index %d out of range for %d choices", q.Answer, len(q.Choices))...)
		schemaBad = true
	}
	if schemaBad || rejected(fs) {
		return fs
	}
	out, f := runMain(ctx, env, p, "code", files)
	if f != nil {
		return append(fs, *f)
	}
	if got := trimOutput(out); got != q.Choices[q.Answer] {
		msg := fmt.Sprintf("code/: actual output %q, but answer choice %d is %q", got, q.Answer, q.Choices[q.Answer])
		if j, ok := seen[got]; ok {
			msg += fmt.Sprintf(" (output matches choice %d)", j)
		}
		fs = append(fs, Finding{p.ID, "E_OUTPUT_MISMATCH", msg})
	}
	return fs
}

// trimOutput drops trailing newlines: quiz choices are compared and shown
// without the program's final newline.
func trimOutput(s string) string { return strings.TrimRight(s, "\n") }
