package validate

import (
	"context"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
)

func briefResult(t *testing.T, id string) Result {
	t.Helper()
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-brief", id))
	return ValidateProblem(context.Background(), reviewEnv, p)
}

func TestBriefOK(t *testing.T) {
	r := briefResult(t, "brief.nil-map-write.001")
	if len(r.Findings) != 0 {
		t.Fatalf("findings: %+v", r.Findings)
	}
	if !r.NeedsHumanReview {
		t.Error("a brief always needs a human to read its conditions")
	}
}

func TestBriefCodeDoesNotBuild(t *testing.T) {
	r := briefResult(t, "brief.nil-map-write.002")
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) || !strings.Contains(r.Findings[0].Message, "undefinedThing") {
		t.Fatalf("findings: %+v", r.Findings)
	}
}

func TestBriefNilSpec(t *testing.T) {
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-brief", "brief.nil-map-write.001"))
	p.Brief = nil
	r := ValidateProblem(context.Background(), reviewEnv, p)
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_SCHEMA"}) {
		t.Fatalf("codes = %v", got)
	}
}

func TestBriefCodeForbiddenImport(t *testing.T) {
	r := briefResult(t, "brief.nil-map-write.003")
	if got := codes(r); !reflect.DeepEqual(got, []string{"E_IMPORT"}) || !strings.Contains(r.Findings[0].Message, "example.com/x") {
		t.Fatalf("findings: %+v", r.Findings)
	}
}

// briefProofResult validates a brief whose proof directories hold files, one
// key per path. Later maps win, so a test changes only what it is about.
func briefProofResult(t *testing.T, changes ...map[string]string) Result {
	t.Helper()
	files := map[string]string{
		"wrong/1/main.go":     "package main\n\nfunc double(xs []int) []int {\n\tfor i := range xs {\n\t\txs[i] *= 2\n\t}\n\treturn xs\n}\n\nfunc main() { double(nil) }\n",
		"fixed/main.go":       "package main\n\nfunc double(xs []int) []int {\n\tout := make([]int, 0, len(xs))\n\tfor _, x := range xs {\n\t\tout = append(out, x*2)\n\t}\n\treturn out\n}\n\nfunc main() { double(nil) }\n",
		"tests/main_test.go":  "package main\n\nimport \"testing\"\n\nfunc TestDouble(t *testing.T) {\n\tif got := double([]int{2}); got[0] != 4 {\n\t\tt.Fatal(got)\n\t}\n}\n",
		"hidden/keep_test.go": "package main\n\nimport \"testing\"\n\nfunc TestInputKept(t *testing.T) {\n\txs := []int{2}\n\tdouble(xs)\n\tif xs[0] != 2 {\n\t\tt.Fatal(xs)\n\t}\n}\n",
	}
	for _, c := range changes {
		for path, src := range c {
			files[path] = src
		}
	}
	p := loadOne(t, filepath.Join("..", "..", "testdata", "problems-brief", "brief.nil-map-write.001"))
	p.Dir = t.TempDir()
	for path, src := range files {
		if src == "" {
			continue
		}
		full := filepath.Join(p.Dir, path)
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, []byte(src), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return ValidateProblem(context.Background(), reviewEnv, p)
}

func TestBriefProof(t *testing.T) {
	const fixed = "package main\n\nfunc double(xs []int) []int {\n\treturn append([]int{}, xs[0]*2)\n}\n\nfunc main() { double([]int{1}) }\n"
	for _, tt := range []struct {
		name   string
		change map[string]string
		want   []string
	}{
		{"wrong fails only the hidden test", nil, []string{}},
		{"leaving the condition out changes nothing", map[string]string{"wrong/2/main.go": fixed}, []string{"E_WRONG_PASSES"}},
		{"an ordinary test catches it", map[string]string{"tests/main_test.go": "package main\n\nimport \"testing\"\n\nfunc TestDouble(t *testing.T) {\n\txs := []int{2}\n\tif double(xs); xs[0] != 2 {\n\t\tt.Fatal(xs)\n\t}\n}\n"}, []string{"E_VISIBLE_FAILS"}},
		{"vet catches it", map[string]string{"wrong/1/main.go": "package main\n\nfunc double(xs []int) []int {\n\txs = xs\n\treturn xs\n}\n\nfunc main() { double(nil) }\n"}, []string{"E_WRONG_BROKEN"}},
		{"hidden does not compile", map[string]string{"hidden/keep_test.go": "package main\n\nimport \"testing\"\n\nfunc TestInputKept(t *testing.T) { nope() }\n"}, []string{"E_WRONG_BROKEN", "E_FIXED_NOT_CLEAN"}},
		{"fixed breaks the condition", map[string]string{"fixed/main.go": "package main\n\nfunc double(xs []int) []int {\n\txs[0] *= 2\n\treturn xs\n}\n\nfunc main() { double([]int{1}) }\n"}, []string{"E_FIXED_NOT_CLEAN"}},
		{"proof without a wrong variant", map[string]string{"wrong/1/main.go": ""}, []string{"E_SCHEMA"}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			r := briefProofResult(t, tt.change)
			if got := codes(r); !reflect.DeepEqual(got, tt.want) {
				t.Errorf("codes = %v, want %v: %+v", got, tt.want, r.Findings)
			}
		})
	}
}
