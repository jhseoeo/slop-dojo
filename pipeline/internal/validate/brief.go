package validate

import (
	"context"
	"os"
	"path/filepath"

	"prolang/internal/content"
	"prolang/internal/gotool"
)

// validateBrief checks a brief problem. CheckRefs already checked its shape;
// an optional code/ gets the common directory checks and must build. A brief
// always needs a human to read its conditions, so the second result is true.
func validateBrief(ctx context.Context, env Env, p *content.Problem) ([]Finding, bool) {
	files, err := gotool.ReadDir(filepath.Join(p.Dir, "code"))
	if err != nil && !os.IsNotExist(err) {
		return schema(p, "code/: cannot read directory: %v", err), true
	}
	if len(files) == 0 {
		return nil, true
	}
	code, fs := checkDir(env, p, dirCheck{name: "code", imports: true, learner: true})
	if rejected(fs) {
		return fs, true
	}
	return buildCode(ctx, env, p, code), true
}
