package validate

import (
	"context"
	"fmt"

	"prolang/internal/content"
)

// validateCard: example/ passes the common checks and prints ExpectedOutput.
func validateCard(ctx context.Context, env Env, p *content.Problem) []Finding {
	files, fs := checkDir(env, p, dirCheck{name: "example", imports: true})
	if files == nil {
		return fs
	}
	if hasCode(fs, "E_SCHEMA") { // not a runnable main package
		return fs
	}
	out, f := runMain(ctx, env, p, "example", files)
	if f != nil {
		return append(fs, *f)
	}
	if out != p.Card.ExpectedOutput {
		fs = append(fs, Finding{p.ID, "E_OUTPUT_MISMATCH",
			fmt.Sprintf("example/: actual output %q, expected %q", out, p.Card.ExpectedOutput)})
	}
	return fs
}
