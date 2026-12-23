package gotool

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func mustWS(t *testing.T, files map[string][]byte) *Workspace {
	t.Helper()
	w, err := NewWorkspace(files)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { w.Close() })
	return w
}

func TestWorkspaceGoMod(t *testing.T) {
	w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nfunc main() {}\n")})
	b, err := os.ReadFile(filepath.Join(w.Dir, "go.mod"))
	if err != nil || string(b) != "module play\n\ngo 1.27\n" {
		t.Fatalf("go.mod = %q, %v", b, err)
	}
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(w.Dir); !os.IsNotExist(err) {
		t.Fatalf("dir still exists: %v", err)
	}
}

func TestNewWorkspaceRejectsBadNames(t *testing.T) {
	for _, name := range []string{"../x.go", "a/b.go", "/abs.go", "..", ".", "", `a\b.go`, "go.mod"} {
		if w, err := NewWorkspace(map[string][]byte{name: []byte("x")}); err == nil {
			w.Close()
			t.Errorf("name %q accepted", name)
		}
	}
}

func TestRunHello(t *testing.T) {
	w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nimport \"fmt\"\n\nfunc main() { fmt.Println(\"hi\") }\n")})
	r := w.Go(context.Background(), 60*time.Second, "run", ".")
	if r.ExitCode != 0 || r.Stdout != "hi\n" {
		t.Fatalf("%+v", r)
	}
}

// Output past MaxOutputBytes is dropped, but the program keeps running to a
// normal exit (the capped writer never errors, so no EPIPE kills it).
func TestRunCapsOutput(t *testing.T) {
	src := "package main\n\nimport (\n\t\"fmt\"\n\t\"strings\"\n)\n\nfunc main() {\n" +
		"\tline := strings.Repeat(\"x\", 99)\n\tfor i := 0; i < 10000; i++ {\n\t\tfmt.Println(line)\n\t}\n\tfmt.Println(\"done\")\n}\n"
	w := mustWS(t, map[string][]byte{"main.go": []byte(src)})
	r := w.Go(context.Background(), 60*time.Second, "run", ".")
	if r.ExitCode != 0 || r.TimedOut {
		t.Fatalf("exit %d timedOut %v stderr %q", r.ExitCode, r.TimedOut, r.Stderr)
	}
	if !r.Overflow || len(r.Stdout) != MaxOutputBytes {
		t.Fatalf("overflow %v, len(stdout) = %d, want %d", r.Overflow, len(r.Stdout), MaxOutputBytes)
	}
	if !strings.HasPrefix(r.Stdout, strings.Repeat("x", 99)+"\n") {
		t.Fatalf("stdout should keep the first bytes: %q", r.Stdout[:200])
	}
}

func TestRunSmallOutputNoOverflow(t *testing.T) {
	w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nimport \"fmt\"\n\nfunc main() { fmt.Println(\"hi\") }\n")})
	if r := w.Go(context.Background(), 60*time.Second, "run", "."); r.Overflow || r.Stdout != "hi\n" {
		t.Fatalf("%+v", r)
	}
}

func TestCappedBuffer(t *testing.T) {
	c := cappedBuffer{max: 5}
	for _, p := range []string{"abc", "def", "ghi"} {
		if n, err := c.Write([]byte(p)); n != len(p) || err != nil {
			t.Fatalf("Write(%q) = %d, %v", p, n, err)
		}
	}
	if c.String() != "abcde" || !c.overflow {
		t.Fatalf("got %q overflow %v", c.String(), c.overflow)
	}
	exact := cappedBuffer{max: 3}
	exact.Write([]byte("abc"))
	if exact.overflow || exact.String() != "abc" {
		t.Fatalf("exactly max bytes is not an overflow: %q %v", exact.String(), exact.overflow)
	}
}

func TestRunEnv(t *testing.T) {
	w := mustWS(t, nil)
	t.Setenv("GOFLAGS", "-mod=vendor")
	t.Setenv("GOWORK", "/nonexistent")
	r := w.Go(context.Background(), 60*time.Second, "env", "GOTOOLCHAIN", "GOWORK", "GOFLAGS", "CGO_ENABLED")
	if r.ExitCode != 0 || r.Stdout != "go1.27.4\noff\n-mod=mod\n1\n" {
		t.Fatalf("%+v", r)
	}
}

func TestRunFailureExitCode(t *testing.T) {
	w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nfunc main() { undefined() }\n")})
	r := w.Go(context.Background(), 60*time.Second, "build", ".")
	if r.ExitCode == 0 || r.TimedOut || !strings.Contains(r.Stderr, "undefined") {
		t.Fatalf("%+v", r)
	}
}

func TestRunTimesOut(t *testing.T) {
	w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nfunc main() { for {} }\n")})
	start := time.Now()
	r := w.Go(context.Background(), 3*time.Second, "run", ".")
	if !r.TimedOut || time.Since(start) > 10*time.Second {
		t.Fatalf("%+v after %v", r, time.Since(start))
	}
}

// The spinning program is a grandchild of `go run`; killing only the go
// command would leave it alive. Verify the whole process group dies.
func TestTimeoutKillsChildProcesses(t *testing.T) {
	pidFile := filepath.Join(t.TempDir(), "pid")
	src := "package main\n\nimport (\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n" +
		"\tos.WriteFile(" + "\"" + pidFile + "\"" + ", []byte(fmt.Sprint(os.Getpid())), 0o644)\n\tfor {}\n}\n"
	w := mustWS(t, map[string][]byte{"main.go": []byte(src)})
	r := w.Go(context.Background(), 20*time.Second, "run", ".")
	if !r.TimedOut {
		t.Fatalf("%+v", r)
	}
	b, err := os.ReadFile(pidFile)
	if err != nil {
		t.Fatalf("program never started: %v (%+v)", err, r)
	}
	pid := strings.TrimSpace(string(b))
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		if !pidAlive(pid) {
			return
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Fatalf("child process %s survived the timeout", pid)
}

func TestReadDir(t *testing.T) {
	d := t.TempDir()
	os.WriteFile(filepath.Join(d, "a.go"), []byte("A"), 0o644)
	os.WriteFile(filepath.Join(d, "b.txt"), []byte("B"), 0o644)
	os.Mkdir(filepath.Join(d, "sub"), 0o755)
	os.WriteFile(filepath.Join(d, "sub", "c.go"), []byte("C"), 0o644)
	got, err := ReadDir(d, ".go")
	if err != nil || len(got) != 1 || string(got["a.go"]) != "A" {
		t.Fatalf("%v %v", got, err)
	}
}

func TestLoadAllowedPackages(t *testing.T) {
	d := t.TempDir()
	if _, err := LoadAllowedPackages(filepath.Join(d, "manifest.json")); err != ErrNoManifest {
		t.Fatalf("err = %v", err)
	}
	p := filepath.Join(d, "manifest.json")
	os.WriteFile(p, []byte(`{"packages":["fmt","strings"],"other":1}`), 0o644)
	got, err := LoadAllowedPackages(p)
	if err != nil || !got["fmt"] || !got["strings"] || !got["unsafe"] || got["net/http"] {
		t.Fatalf("%v %v", got, err)
	}
	os.WriteFile(p, []byte(`not json`), 0o644)
	if _, err := LoadAllowedPackages(p); err == nil || err == ErrNoManifest {
		t.Fatalf("err = %v", err)
	}
}

func TestCheckGofmt(t *testing.T) {
	got := CheckGofmt(map[string][]byte{
		"main.go": []byte("package main\nfunc main(){}\n"),
		"ok.go":   []byte("package main\n\nfunc f() {}\n"),
	})
	if len(got) != 1 || got[0] != "main.go" {
		t.Fatalf("%v", got)
	}
	if got := CheckGofmt(map[string][]byte{"ok.go": []byte("package main\n")}); len(got) != 0 {
		t.Fatalf("%v", got)
	}
}

func TestCheckImports(t *testing.T) {
	allowed := map[string]bool{"fmt": true, "unsafe": true}
	src := "package main\n\nimport (\n\t\"fmt\"\n\t\"net/http\"\n\t\"unsafe\"\n)\n\nvar _ = fmt.Sprint\nvar _ http.Client\nvar _ unsafe.Pointer\n"
	got := CheckImports(map[string][]byte{"main.go": []byte(src)}, allowed)
	if len(got) != 1 || got[0] != "net/http" {
		t.Fatalf("%v", got)
	}
}

func TestStaticcheckFindsIssue(t *testing.T) {
	w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nfunc main() {\n\tx := 1\n\tif x == x {\n\t\tprintln(\"same\")\n\t}\n}\n")})
	r := w.Staticcheck(context.Background(), 5*time.Minute)
	if r.ExitCode == 0 || !strings.Contains(r.Stdout, "SA4000") {
		t.Fatalf("%+v", r)
	}
}

func TestStaticcheckClean(t *testing.T) {
	w := mustWS(t, map[string][]byte{"main.go": []byte("package main\n\nfunc main() {}\n")})
	r := w.Staticcheck(context.Background(), 5*time.Minute)
	if r.ExitCode != 0 || r.TimedOut {
		t.Fatalf("%+v", r)
	}
}

func TestEnvDoesNotLeakSecrets(t *testing.T) {
	t.Setenv("ANTHROPIC_API_KEY", "sekrit")
	t.Setenv("PROLANG_MADE_UP", "nope")
	realHome, _ := os.UserHomeDir()
	src := "package main\n\nimport (\n\t\"fmt\"\n\t\"os\"\n)\n\nfunc main() {\n" +
		"\tfmt.Printf(\"[%s][%s][%s]\\n\", os.Getenv(\"ANTHROPIC_API_KEY\"), os.Getenv(\"PROLANG_MADE_UP\"), os.Getenv(\"HOME\"))\n}\n"
	w := mustWS(t, map[string][]byte{"main.go": []byte(src)})
	r := w.Go(context.Background(), 60*time.Second, "run", ".")
	if r.ExitCode != 0 {
		t.Fatalf("%+v", r)
	}
	if want := "[][][" + w.Dir + "]\n"; r.Stdout != want {
		t.Fatalf("stdout = %q, want %q", r.Stdout, want)
	}
	if realHome != "" && strings.Contains(r.Stdout, realHome+"]") {
		t.Fatalf("real HOME leaked: %q", r.Stdout)
	}
}
