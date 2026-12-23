package gotool

import (
	"bytes"
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"syscall"
	"time"
)

// MaxOutputBytes caps each of stdout and stderr, matching the browser
// runners' DEFAULT_MAX_OUTPUT_BYTES (packages/runner/src/options.ts).
const MaxOutputBytes = 64 << 10

// CmdResult is the outcome of one command. ExitCode is -1 when the process
// was killed or could not be started. Stdout and Stderr hold at most
// MaxOutputBytes each; Overflow reports that either one was cut.
type CmdResult struct {
	ExitCode       int
	Stdout, Stderr string
	TimedOut       bool
	Overflow       bool
}

// cappedBuffer keeps the first max bytes written and drops the rest. It never
// returns an error, so a chatty child is not killed by EPIPE mid-run.
type cappedBuffer struct {
	buf      bytes.Buffer
	max      int
	overflow bool
}

func (c *cappedBuffer) Write(p []byte) (int, error) {
	room := c.max - c.buf.Len()
	if len(p) > room {
		c.overflow = true
		c.buf.Write(p[:max(room, 0)])
		return len(p), nil
	}
	c.buf.Write(p)
	return len(p), nil
}

func (c *cappedBuffer) String() string { return c.buf.String() }

var (
	dirsOnce                    sync.Once
	goCache, goModCache, goPath string
)

// resolveGoDirs asks go (with the normal user environment) for the real cache
// locations once per process, so the sandboxed HOME does not cold-start them.
func resolveGoDirs() {
	r := RunCmd(context.Background(), 30*time.Second, os.TempDir(),
		append(os.Environ(), "GOTOOLCHAIN=go1.27.4"), "go", "env", "GOCACHE", "GOMODCACHE", "GOPATH")
	lines := strings.Split(strings.TrimRight(r.Stdout, "\n"), "\n")
	if r.ExitCode == 0 && len(lines) == 3 {
		goCache, goModCache, goPath = lines[0], lines[1], lines[2]
	}
}

// BaseEnv is what every language's commands get: a throwaway HOME, and PATH and
// TMPDIR from the real environment. Nothing else is passed on.
func BaseEnv(home string) []string {
	e := []string{"HOME=" + home}
	for _, k := range []string{"PATH", "TMPDIR"} {
		if v, ok := os.LookupEnv(k); ok {
			e = append(e, k+"="+v)
		}
	}
	return e
}

// env builds the allowlisted environment for commands that run AI-written
// code. It is a secrets boundary (API keys etc. never reach the program; HOME
// is the throwaway workspace); the network is NOT sandboxed.
func (w *Workspace) env() []string {
	dirsOnce.Do(resolveGoDirs)
	e := BaseEnv(w.Dir)
	for _, k := range []string{"GOPROXY", "GONOSUMDB", "GOPRIVATE", "GONOPROXY",
		"GOSUMDB", "GOINSECURE", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY"} {
		if v, ok := os.LookupEnv(k); ok {
			e = append(e, k+"="+v)
		}
	}
	if goCache != "" {
		e = append(e, "GOCACHE="+goCache, "GOMODCACHE="+goModCache, "GOPATH="+goPath)
	}
	return append(e, "GOTOOLCHAIN=go1.27.4", "GOWORK=off", "GOFLAGS=-mod=mod", "CGO_ENABLED=1")
}

// Go runs `go args...` in the workspace. On timeout the whole process group
// is killed (go run spawns the compiled program as a child) and TimedOut is set.
func (w *Workspace) Go(ctx context.Context, timeout time.Duration, args ...string) CmdResult {
	return RunCmd(ctx, timeout, w.Dir, w.env(), "go", args...)
}

// RunCmd runs one command with a hard timeout, in its own process group: when
// time is up, or ctx is cancelled, the whole group is killed.
func RunCmd(ctx context.Context, timeout time.Duration, dir string, env []string, name string, args ...string) CmdResult {
	tctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()

	stdout := cappedBuffer{max: MaxOutputBytes}
	stderr := cappedBuffer{max: MaxOutputBytes}
	cmd := exec.CommandContext(tctx, name, args...)
	cmd.Dir = dir
	cmd.Env = env
	cmd.Stdout = &stdout
	cmd.Stderr = &stderr
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	cmd.Cancel = func() error {
		// Negative pid signals the whole group.
		return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
	}
	// If something escaped the group and holds the pipes open, don't hang.
	cmd.WaitDelay = 2 * time.Second

	err := cmd.Run()
	res := CmdResult{Stdout: stdout.String(), Stderr: stderr.String(), Overflow: stdout.overflow || stderr.overflow}
	res.TimedOut = errors.Is(tctx.Err(), context.DeadlineExceeded)
	// Make sure no group member lingers after a normal exit either.
	if cmd.Process != nil {
		_ = syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
	}
	switch {
	case err == nil:
	case cmd.ProcessState != nil && cmd.ProcessState.Exited():
		res.ExitCode = cmd.ProcessState.ExitCode()
	default:
		res.ExitCode = -1
		if cmd.ProcessState == nil { // failed to start
			res.Stderr += err.Error() + "\n"
		}
	}
	return res
}

var (
	scOnce sync.Once
	scBin  string
	scErr  CmdResult // build failure, if any
)

// PipelineRoot is the pipeline module directory, derived from this source
// file's location (the pipeline always runs from this repo checkout).
func PipelineRoot() string {
	_, file, _, _ := runtime.Caller(0)
	return filepath.Join(filepath.Dir(file), "..", "..")
}

func buildStaticcheck() {
	dir, err := os.MkdirTemp("", "prolang-staticcheck-")
	if err != nil {
		scErr = CmdResult{ExitCode: -1, Stderr: "staticcheck build: " + err.Error() + "\n"}
		return
	}
	bin := filepath.Join(dir, "staticcheck")
	// No -mod=mod here: building must not rewrite the pipeline's go.mod.
	e := append(os.Environ(), "GOTOOLCHAIN=go1.27.4", "GOWORK=off")
	r := RunCmd(context.Background(), 5*time.Minute, PipelineRoot(), e,
		"go", "build", "-o", bin, "honnef.co/go/tools/cmd/staticcheck")
	if r.ExitCode != 0 || r.TimedOut {
		if r.ExitCode == 0 {
			r.ExitCode = -1
		}
		scErr = r
		return
	}
	scBin = bin
}

// Staticcheck runs `staticcheck ./...` in the workspace. The binary is built
// once per process from the pipeline module's pinned tool dependency; a build
// failure is reported as a non-zero CmdResult carrying the build output.
func (w *Workspace) Staticcheck(ctx context.Context, timeout time.Duration) CmdResult {
	scOnce.Do(buildStaticcheck)
	if scBin == "" {
		return scErr
	}
	return RunCmd(ctx, timeout, w.Dir, w.env(), scBin, "./...")
}
