package main

import (
	"context"
	"os"
	"strings"
	"syscall"
	"testing"
	"time"
)

// cancelled makes every command start with an already-interrupted context.
func cancelled(t *testing.T) {
	t.Helper()
	orig := interruptContext
	interruptContext = func() (context.Context, context.CancelFunc) {
		ctx, cancel := context.WithCancel(context.Background())
		cancel()
		return ctx, cancel
	}
	t.Cleanup(func() { interruptContext = orig })
}

func TestInterruptContextCancelsOnSIGINT(t *testing.T) {
	ctx, stop := interruptContext()
	defer stop()
	if err := syscall.Kill(os.Getpid(), syscall.SIGINT); err != nil {
		t.Fatal(err)
	}
	select {
	case <-ctx.Done():
	case <-time.After(5 * time.Second):
		t.Fatal("SIGINT did not cancel the command context")
	}
}

// An interrupted validate reports no verdicts: findings from killed go
// commands mean nothing.
func TestCLIValidateInterrupted(t *testing.T) {
	root := copyCatalog(t)
	cancelled(t)
	code, out, errOut := cli(t, "validate", "--root", root, "--manifest", manifest)
	if code != 1 || !strings.Contains(errOut, "interrupted") || strings.Contains(out, "PASS") {
		t.Fatalf("exit %d\nstdout:\n%s\nstderr:\n%s", code, out, errOut)
	}
}

// An interrupted approve writes nothing, even where the killed checks happen
// to leave no finding.
func TestCLIApproveInterrupted(t *testing.T) {
	root := copyCatalog(t)
	fillEn(t, root, "card.maps.001")
	before, _ := os.ReadFile(problemPath(root, "card.maps.001"))
	cancelled(t)
	code, out, errOut := cli(t, "approve", "--root", root, "--manifest", manifest, "card.maps.001")
	after, _ := os.ReadFile(problemPath(root, "card.maps.001"))
	if code != 1 || strings.Contains(out, "APPROVED") || !strings.Contains(errOut, "interrupted") || string(before) != string(after) {
		t.Fatalf("exit %d\nstdout:\n%s\nstderr:\n%s", code, out, errOut)
	}
}
