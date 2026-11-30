package gotool

import (
	"context"
	"strings"
	"testing"
)

const goodTest = "package main\n\nimport \"testing\"\n\nfunc Add(a, b int) int { return a + b }\n\nfunc TestAdd(t *testing.T) {\n\tif Add(1, 2) != 3 {\n\t\tt.Fatal(\"bad\")\n\t}\n}\n"

func runContract(t *testing.T, files map[string][]byte) error {
	t.Helper()
	w := mustWS(t, files)
	var tests map[string][]byte
	for n, b := range files {
		if strings.HasSuffix(n, "_test.go") {
			if tests == nil {
				tests = map[string][]byte{}
			}
			tests[n] = b
		}
	}
	return CheckTestContract(context.Background(), w, tests)
}

func TestCheckTestContract(t *testing.T) {
	if err := runContract(t, map[string][]byte{"main_test.go": []byte(goodTest)}); err != nil {
		t.Fatalf("good test rejected: %v", err)
	}
	bad := map[string]string{
		"example":  "package main\n\nimport \"testing\"\n\nfunc TestA(t *testing.T) {}\n\nfunc ExampleA() {}\n",
		"testmain": "package main\n\nimport (\n\t\"os\"\n\t\"testing\"\n)\n\nfunc TestMain(m *testing.M) { os.Exit(m.Run()) }\n",
		"indented": "package main\n\nimport \"testing\"\n\n\tfunc TestX(t *testing.T) {}\n",
		"alias":    "package main\n\nimport tst \"testing\"\n\nfunc TestX(t *tst.T) {}\n",
		"lower":    "package main\n\nimport \"testing\"\n\nfunc Testx(t *testing.T) {}\n",
		"bench":    "package main\n\nimport \"testing\"\n\nfunc TestA(t *testing.T) {}\n\nfunc BenchmarkA(b *testing.B) {}\n",
		"fuzz":     "package main\n\nimport \"testing\"\n\nfunc FuzzA(f *testing.F) {}\n",
		"badparam": "package main\n\nimport \"testing\"\n\nfunc TestA(t *testing.B) {}\n",
	}
	for name, src := range bad {
		t.Run(name, func(t *testing.T) {
			if err := runContract(t, map[string][]byte{"main_test.go": []byte(src)}); err == nil {
				t.Fatal("expected error")
			}
		})
	}
}

// A name the strict regex accepts but go test -list disagrees with: a Test
// function that only exists inside a comment-free raw string would not be
// listed, so the sets differ.
func TestCheckTestContractListMismatch(t *testing.T) {
	src := "package main\n\nimport \"testing\"\n\nvar s = `\nfunc TestGhost(t *testing.T) {}\n`\n\nfunc TestReal(t *testing.T) {}\n"
	err := runContract(t, map[string][]byte{"main_test.go": []byte(src)})
	if err == nil || !strings.Contains(err.Error(), "TestGhost") {
		t.Fatalf("err = %v", err)
	}
}

func TestCheckTestContractCompileError(t *testing.T) {
	src := "package main\n\nimport \"testing\"\n\nfunc TestA(t *testing.T) { undefined() }\n"
	if err := runContract(t, map[string][]byte{"main_test.go": []byte(src)}); err == nil {
		t.Fatal("expected error")
	}
}

func TestCheckStdImports(t *testing.T) {
	src := "package main\n\nimport (\n\t\"fmt\"\n\t\"net/http\"\n\t\"example.com/x\"\n\t_ \"golang.org/x/sync/errgroup\"\n)\n"
	got := CheckStdImports(map[string][]byte{"main.go": []byte(src)})
	if want := []string{"example.com/x", "golang.org/x/sync/errgroup"}; strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("got %v, want %v", got, want)
	}
}
