package validate

import (
	"context"
	"fmt"

	"prolang/internal/content"
)

// validateQuiz: choices are 2..6 and distinct, Answer is in range, and code/
// prints exactly Choices[Answer].
func validateQuiz(ctx context.Context, env Env, p *content.Problem) []Finding {
	files, fs := checkDir(env, p, dirCheck{name: "code", imports: true})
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
		if j, dup := seen[c]; dup {
			fs = append(fs, schema(p, "choices %d and %d are identical: %q", j, i, c)...)
			schemaBad = true
		}
		seen[c] = i
	}
	if q.Answer < 0 || q.Answer >= len(q.Choices) {
		fs = append(fs, schema(p, "answer index %d out of range for %d choices", q.Answer, len(q.Choices))...)
		schemaBad = true
	}
	if schemaBad || hasCode(fs, "E_SCHEMA") {
		return fs
	}
	out, f := runMain(ctx, env, p, "code", files)
	if f != nil {
		return append(fs, *f)
	}
	if out != q.Choices[q.Answer] {
		msg := fmt.Sprintf("code/: actual output %q, but answer choice %d is %q", out, q.Answer, q.Choices[q.Answer])
		if j, ok := seen[out]; ok {
			msg += fmt.Sprintf(" (output matches choice %d)", j)
		}
		fs = append(fs, Finding{p.ID, "E_OUTPUT_MISMATCH", msg})
	}
	return fs
}
