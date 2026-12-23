// Package nodetool checks and runs TypeScript and Python with the pinned tools
// of packages/ts-runner (tsc, eslint, prettier) and packages/py-runner
// (pyright, ruff, and CPython built as WebAssembly), and with the same test
// runners the browser uses. Each call starts one Node process on a throwaway
// directory, with the limits package gotool sets for Go.
package nodetool

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"prolang/internal/gotool"
)

// Host is a package of this repository with a host/cli.ts that knows the
// commands below.
type Host string

const (
	TypeScript Host = "ts-runner"
	Python     Host = "py-runner"
)

// Source is what `source` reports for one file.
type Source struct {
	Formatted bool     `json:"formatted"`
	Error     string   `json:"error"` // why it cannot be used, such as a syntax error
	Imports   []string `json:"imports"`
}

// Names are the test names read from the text of the test files. Unsupported
// ones are built at run time or repeated, so a missing result would go unseen.
type Names struct {
	Names       []string `json:"names"`
	Unsupported []string `json:"unsupported"`
}

type Diagnostic struct {
	File    string `json:"file"`
	Line    int    `json:"line"`
	Column  int    `json:"column"`
	Message string `json:"message"`
}

func (d Diagnostic) String() string {
	return fmt.Sprintf("%s:%d:%d: %s", d.File, d.Line, d.Column, d.Message)
}

type Test struct {
	Name   string `json:"name"`
	Passed bool   `json:"passed"`
	Output string `json:"output"`
}

// Report is the result of `check`, `lint`, `run`, `test` and `strict`; each fills the
// fields it has. With Diagnostics, nothing was run.
type Report struct {
	Names
	Diagnostics []Diagnostic `json:"diagnostics"`
	Messages    []string     `json:"messages"` // lint
	ExitCode    int          `json:"exitCode"`
	Stdout      string       `json:"stdout"`
	Stderr      string       `json:"stderr"`
	Truncated   bool         `json:"truncated"`
	Tests       []Test       `json:"tests"`
}

var (
	nodeOnce sync.Once
	node     string
)

// nodePath asks for the real node binary once, with the normal user
// environment: a version manager's shim may not work with a throwaway HOME.
func nodePath() string {
	nodeOnce.Do(func() {
		r := gotool.RunCmd(context.Background(), 30*time.Second, os.TempDir(), os.Environ(), "node", "-p", "process.execPath")
		if node = strings.TrimSpace(r.Stdout); r.ExitCode != 0 || node == "" {
			node = "node"
		}
	})
	return node
}

// runsCode names the commands that run the code of files, which gets no rights
// outside its directory.
var runsCode = map[string]bool{"run": true, "test": true, "strict": true}

// Do runs one command of the host's cli.ts on files and decodes
// its result into out. timedOut means the code was still running when time was
// up. An error means the tool broke; it is no verdict on the code.
func (h Host) Do(ctx context.Context, timeout time.Duration, command string, files map[string][]byte, out any) (timedOut bool, err error) {
	w, err := gotool.NewDir(files)
	if err != nil {
		return false, err
	}
	defer w.Close()
	dir, err := filepath.EvalSymlinks(w.Dir) // node's permissions compare real paths
	if err != nil {
		return false, err
	}
	repo := filepath.Dir(gotool.PipelineRoot())
	args := []string{"--disable-warning=ExperimentalWarning"}
	if runsCode[command] {
		args = append(args, "--permission", "--allow-fs-write="+dir)
		for _, d := range []string{dir, filepath.Join(repo, "packages"), filepath.Join(repo, "node_modules")} {
			args = append(args, "--allow-fs-read="+d)
		}
	}
	args = append(args, filepath.Join(repo, "packages", string(h), "host", "cli.ts"), command, dir)
	res := gotool.RunCmd(ctx, timeout, dir, gotool.BaseEnv(dir), nodePath(), args...)
	if res.TimedOut {
		return true, nil
	}
	b, err := os.ReadFile(filepath.Join(dir, "result.json"))
	if res.ExitCode != 0 || err != nil {
		return false, fmt.Errorf("%s %s failed (exit %d; `pnpm install` done, Node 24?): %s", h, command, res.ExitCode, strings.TrimSpace(res.Stderr+res.Stdout))
	}
	return false, json.Unmarshal(b, out)
}
