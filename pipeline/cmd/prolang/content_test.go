package main

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"prolang/internal/content"
)

// repoContent returns <repo>/content/go and the real toolchain manifest path.
func repoContent(t *testing.T) (root, manifest string) {
	t.Helper()
	wd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	repo, err := findRepoRoot(wd)
	if err != nil {
		t.Fatal(err)
	}
	return filepath.Join(repo, "content", "go"),
		filepath.Join(repo, "toolchain", "go", "dist", "go1.27.4", "manifest.json")
}

// TestRepositoryContentValidates runs `prolang validate` on the committed
// content against the real toolchain manifest.
func TestRepositoryContentValidates(t *testing.T) {
	root, manifest := repoContent(t)
	if _, err := os.Stat(manifest); err != nil {
		t.Skipf("toolchain manifest unavailable (%v); run `pnpm toolchain:build` to enable this test", err)
	}
	code, out, errOut := cli(t, "validate", "--root", root, "--manifest", manifest)
	if code != 0 {
		t.Fatalf("validate exit %d\n%s%s", code, out, errOut)
	}
}

// The TypeScript and Python problems that ship need no manifest: their tools
// come with packages/ts-runner and packages/py-runner.
func TestRepositoryTypeScriptContentValidates(t *testing.T) { validates(t, "typescript") }

func TestRepositoryPythonContentValidates(t *testing.T) { validates(t, "python") }

func validates(t *testing.T, lang string) {
	t.Helper()
	src, _ := repoContent(t)
	code, out, errOut := cli(t, "validate", "--root", filepath.Join(src, "..", lang))
	if code != 0 {
		t.Fatalf("validate exit %d\n%s%s", code, out, errOut)
	}
}

// TestRepositoryContentRoundTrips guarantees that loading and saving the
// hand-written content changes no byte, so validate, approve and translate
// never reformat it.
func TestRepositoryContentRoundTrips(t *testing.T) {
	src, _ := repoContent(t)
	for _, lang := range []string{"go", "typescript", "python"} {
		t.Run(lang, func(t *testing.T) { roundTrip(t, filepath.Join(src, "..", lang)) })
	}
}

func roundTrip(t *testing.T, src string) {
	t.Helper()
	dst := copyDir(t, src)
	cat, err := content.Load(dst)
	if err != nil {
		t.Fatal(err)
	}
	if len(cat.Problems) == 0 {
		t.Fatal("no problems loaded")
	}
	if err := content.SaveConcepts(dst, cat.Concepts); err != nil {
		t.Fatal(err)
	}
	if err := content.SavePitfalls(dst, cat.Pitfalls); err != nil {
		t.Fatal(err)
	}
	if err := content.SaveCurriculum(dst, cat.Curriculum); err != nil {
		t.Fatal(err)
	}
	files := []string{"concepts.json", "pitfalls.json", "curriculum.json"}
	for _, p := range cat.Problems {
		if err := content.SaveProblem(p); err != nil {
			t.Fatal(err)
		}
		files = append(files, filepath.Join("problems", p.ID, "problem.json"))
	}
	for _, f := range files {
		want, err := os.ReadFile(filepath.Join(src, f))
		if err != nil {
			t.Fatal(err)
		}
		got, err := os.ReadFile(filepath.Join(dst, f))
		if err != nil {
			t.Fatal(err)
		}
		if !bytes.Equal(got, want) {
			t.Errorf("%s changes when saved; save it in the canonical format:\n%s", f, got)
		}
	}
}

// The TypeScript and Python fixtures live with the web tests, which use them too. The
// language comes from the directory name; --lang says it for any other name.
func TestOtherLanguageRoots(t *testing.T) {
	src, _ := repoContent(t)
	root := filepath.Join(src, "..", "..", "apps", "web", "test", "fixtures", "content", "typescript")
	if code, out, errOut := cli(t, "validate", "--root", root, "card.erased-types.001", "review.shallow-copy.001"); code != 0 ||
		out != "PASS card.erased-types.001\nHUMAN review.shallow-copy.001\n" {
		t.Fatalf("exit %d\n%s%s", code, out, errOut)
	}
	if code, out, _ := cli(t, "validate", "--lang", "go", "--root", root, "card.erased-types.001"); code != 1 || !bytes.Contains([]byte(out), []byte("no .go files")) {
		t.Fatalf("--lang go: exit %d\n%s", code, out)
	}
	if code, _, errOut := cli(t, "validate", "--lang", "rust"); code != 1 || errOut != "error: --lang \"rust\": want go, typescript or python\n" {
		t.Fatalf("--lang rust: exit %d %q", code, errOut)
	}
	// Python has fixtures only: no problem of it ships yet.
	python := filepath.Join(filepath.Dir(root), "python")
	if code, out, errOut := cli(t, "validate", "--root", python, "card.falsy-values.001", "review.names-not-copies.001"); code != 0 ||
		out != "PASS card.falsy-values.001\nHUMAN review.names-not-copies.001\n" {
		t.Fatalf("python: exit %d\n%s%s", code, out, errOut)
	}
	if code, _, errOut := cli(t, "translate", "--root", python); code != 1 || errOut == "" {
		t.Fatalf("translate python: exit %d %q", code, errOut)
	}
	// Neither command may send a TypeScript problem to a prompt written for Go.
	if code, _, errOut := cli(t, "generate", "--root", root, "--type", "quiz", "--topic", "erased-types"); code != 1 || errOut == "" {
		t.Fatalf("generate: exit %d %q", code, errOut)
	}
	if code, _, errOut := cli(t, "translate", "--root", root); code != 1 || errOut == "" {
		t.Fatalf("translate: exit %d %q", code, errOut)
	}
}
