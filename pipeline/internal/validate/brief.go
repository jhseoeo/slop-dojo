package validate

import (
	"context"
	"os"
	"path/filepath"

	"prolang/internal/content"
	"prolang/internal/gotool"
)

// validateBrief checks a brief problem. CheckRefs already checked its shape;
// all that is left is that an optional code/ builds. A brief always needs a
// human to read its conditions, so the second result is true.
func validateBrief(ctx context.Context, env Env, p *content.Problem) ([]Finding, bool) {
	files, err := gotool.ReadDir(filepath.Join(p.Dir, "code"))
	if err != nil && !os.IsNotExist(err) {
		return schema(p, "code/: cannot read directory: %v", err), true
	}
	if len(files) == 0 {
		return nil, true
	}
	res, f := goIn(ctx, env, p, "code", files, "build", "-o", "/dev/null", ".")
	switch {
	case f != nil:
		return []Finding{*f}, true
	case res.TimedOut:
		return []Finding{{p.ID, "E_TIMEOUT", "code/: compile check exceeded " + env.timeout().String()}}, true
	case res.ExitCode != 0:
		return []Finding{{p.ID, "E_SCHEMA", "code/ does not compile:\n" + clip(res.Stdout+res.Stderr)}}, true
	}
	return nil, true
}
