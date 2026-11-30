package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"prolang/internal/content"
	"prolang/internal/llm"
)

const manifest = "../../testdata/manifest.json"

// copyCatalog copies testdata/catalog-ok into a temp dir (approve mutates).
func copyCatalog(t *testing.T) string {
	t.Helper()
	return copyDir(t, "../../testdata/catalog-ok")
}

// copyDir copies the tree at src into <temp>/go and returns that path.
func copyDir(t *testing.T, src string) string {
	t.Helper()
	dst := filepath.Join(t.TempDir(), "go")
	err := filepath.Walk(src, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(src, path)
		target := filepath.Join(dst, rel)
		if info.IsDir() {
			return os.MkdirAll(target, 0o755)
		}
		b, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		return os.WriteFile(target, b, 0o644)
	})
	if err != nil {
		t.Fatal(err)
	}
	return dst
}

func cli(t *testing.T, args ...string) (code int, out, errOut string) {
	t.Helper()
	var o, e bytes.Buffer
	code = run(args, &o, &e)
	return code, o.String(), e.String()
}

func problemPath(root, id string) string { return filepath.Join(root, "problems", id, "problem.json") }

func replaceInFile(t *testing.T, path, old, new string) {
	t.Helper()
	b, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(b), old) {
		t.Fatalf("%s does not contain %q", path, old)
	}
	if err := os.WriteFile(path, []byte(strings.Replace(string(b), old, new, 1)), 0o644); err != nil {
		t.Fatal(err)
	}
}

// setIssueLines rewrites the first review issue's line range of problem id.
func setIssueLines(t *testing.T, root, id string, start, end int) {
	t.Helper()
	cat, err := content.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	for _, p := range cat.Problems {
		if p.ID == id {
			p.Review.Issues[0].Lines = [2]int{start, end}
			if err := content.SaveProblem(p); err != nil {
				t.Fatal(err)
			}
			return
		}
	}
	t.Fatalf("no problem %s", id)
}

// fillEn gives every Text of the problem an English version (no code spans in
// the fixtures, so the fragment check passes).
func fillEn(t *testing.T, root, id string) {
	t.Helper()
	cat, err := content.Load(root)
	if err != nil {
		t.Fatal(err)
	}
	for _, p := range cat.Problems {
		if p.ID != id {
			continue
		}
		texts := []*content.Text{&p.Prompt}
		if p.Quiz != nil {
			texts = append(texts, &p.Quiz.Explanation)
		}
		if p.Write != nil {
			texts = append(texts, &p.Write.Explanation)
		}
		if p.Review != nil {
			for i := range p.Review.Issues {
				texts = append(texts, &p.Review.Issues[i].Explanation)
			}
		}
		for _, x := range texts {
			x.En = "English text"
		}
		if err := content.SaveProblem(p); err != nil {
			t.Fatal(err)
		}
		return
	}
	t.Fatalf("no problem %s", id)
}

func TestCLIValidateExitCodes(t *testing.T) {
	root := copyCatalog(t)
	code, out, errOut := cli(t, "validate", "--root", root, "--manifest", manifest)
	if code != 0 {
		t.Fatalf("clean catalog: exit %d\n%s%s", code, out, errOut)
	}
	for _, id := range []string{"card.maps.001", "quiz.maps.001", "review.nil-map-write.001", "write.maps.001"} {
		if !strings.Contains(out, "PASS "+id+"\n") {
			t.Errorf("missing PASS %s in:\n%s", id, out)
		}
	}

	// Break the review: line range past the end of the file.
	setIssueLines(t, root, "review.nil-map-write.001", 80, 80) // past the end of code/main.go
	code, out, _ = cli(t, "validate", "--root", root, "--manifest", manifest)
	if code != 1 {
		t.Fatalf("broken catalog: exit %d\n%s", code, out)
	}
	if !strings.Contains(out, "FAIL review.nil-map-write.001\n  E_LINES_RANGE ") {
		t.Errorf("want FAIL review. with E_LINES_RANGE line, got:\n%s", out)
	}
	if !strings.Contains(out, "PASS card.maps.001") {
		t.Errorf("other problems should still be reported:\n%s", out)
	}
}

func TestCLIValidateHumanReview(t *testing.T) {
	root := copyCatalog(t)
	replaceInFile(t, filepath.Join(root, "pitfalls.json"), `"detection": "test"`, `"detection": "static"`)
	code, out, errOut := cli(t, "validate", "--root", root, "--manifest", manifest)
	if code != 0 || !strings.Contains(out, "HUMAN review.nil-map-write.001\n") {
		t.Fatalf("exit %d, want 0 with HUMAN line:\n%s%s", code, out, errOut)
	}
}

func TestCLIValidateJSON(t *testing.T) {
	root := copyCatalog(t)
	setIssueLines(t, root, "review.nil-map-write.001", 80, 80) // past the end of code/main.go
	code, out, errOut := cli(t, "validate", "--json", "--root", root, "--manifest", manifest)
	if code != 1 {
		t.Fatalf("exit %d\n%s", code, errOut)
	}
	var rep struct {
		RefErrors []map[string]any `json:"refErrors"`
		Results   []struct {
			ProblemID string `json:"problemId"`
			Findings  []struct {
				ProblemID, Code, Message string
			} `json:"findings"`
			NeedsHumanReview bool `json:"needsHumanReview"`
		} `json:"results"`
	}
	if err := json.Unmarshal([]byte(out), &rep); err != nil {
		t.Fatalf("not one JSON object: %v\n%s", err, out)
	}
	if rep.RefErrors == nil || len(rep.RefErrors) != 0 {
		t.Errorf("refErrors should be an empty array, got %v", rep.RefErrors)
	}
	if len(rep.Results) != 4 {
		t.Fatalf("want 4 results, got %d", len(rep.Results))
	}
	for _, r := range rep.Results {
		bad := r.ProblemID == "review.nil-map-write.001"
		if bad != (len(r.Findings) > 0) {
			t.Errorf("%s: findings = %v", r.ProblemID, r.Findings)
		}
		if bad && r.Findings[0].Code != "E_LINES_RANGE" {
			t.Errorf("code = %q", r.Findings[0].Code)
		}
	}
}

func TestCLIValidateIDs(t *testing.T) {
	root := copyCatalog(t)
	// A ref error on the review problem only.
	replaceInFile(t, problemPath(root, "review.nil-map-write.001"), `"maps"`, `"nope"`)

	code, out, _ := cli(t, "validate", "--root", root, "--manifest", manifest, "card.maps.001")
	if code != 0 || strings.Contains(out, "review.") || strings.Contains(out, "quiz.") {
		t.Fatalf("only the requested id should run and its ref errors count: exit %d\n%s", code, out)
	}

	code, out, _ = cli(t, "validate", "--root", root, "--manifest", manifest, "review.nil-map-write.001")
	if code != 1 || !strings.Contains(out, "FAIL review.nil-map-write.001\n  E_REF ") {
		t.Fatalf("want ref error for the requested id: exit %d\n%s", code, out)
	}

	code, _, errOut := cli(t, "validate", "--root", root, "--manifest", manifest, "card.nope.999")
	if code != 1 || !strings.Contains(errOut, "unknown problem id") {
		t.Fatalf("unknown id: exit %d, stderr %q", code, errOut)
	}

	// Without ids a full run reports the ref error too.
	code, out, _ = cli(t, "validate", "--root", root, "--manifest", manifest)
	if code != 1 || !strings.Contains(out, "E_REF") {
		t.Fatalf("full run: exit %d\n%s", code, out)
	}
}

// A problem with ref errors gets one FAIL block holding both its ref errors
// and its findings, never a FAIL followed by a PASS for the same id.
func TestCLIValidateOneBlockPerProblem(t *testing.T) {
	root := copyCatalog(t)
	replaceInFile(t, problemPath(root, "quiz.maps.001"), `"maps"`, `"nope"`)
	setIssueLines(t, root, "review.nil-map-write.001", 80, 80)
	replaceInFile(t, problemPath(root, "review.nil-map-write.001"), `"maps"`, `"nope"`)
	code, out, _ := cli(t, "validate", "--root", root, "--manifest", manifest)
	if code != 1 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	for _, id := range []string{"quiz.maps.001", "review.nil-map-write.001"} {
		if n := strings.Count(out, " "+id+"\n"); n != 1 {
			t.Errorf("%s: %d status lines, want 1:\n%s", id, n, out)
		}
	}
	if !strings.Contains(out, "FAIL quiz.maps.001\n  E_REF ") {
		t.Errorf("quiz: want a FAIL block with its ref error:\n%s", out)
	}
	block := out[strings.Index(out, "FAIL review.nil-map-write.001\n"):]
	if end := strings.Index(block[1:], "\n"+"FAIL "); end >= 0 {
		block = block[:end+1]
	}
	if !strings.Contains(block, "  E_REF ") || !strings.Contains(block, "  E_LINES_RANGE ") {
		t.Errorf("review: ref error and finding should share one block:\n%s", out)
	}
}

func TestCLIValidateRequiresEnForApproved(t *testing.T) {
	root := copyCatalog(t)
	replaceInFile(t, problemPath(root, "card.maps.001"), `"candidate"`, `"approved"`)
	code, out, _ := cli(t, "validate", "--root", root, "--manifest", manifest, "card.maps.001")
	if code != 1 || !strings.Contains(out, "E_I18N prompt: en text is missing") {
		t.Fatalf("exit %d\n%s", code, out)
	}
}

func TestCLINoManifest(t *testing.T) {
	root := copyCatalog(t)
	for _, args := range [][]string{
		{"validate", "--root", root, "--manifest", filepath.Join(t.TempDir(), "missing.json")},
		{"approve", "--root", root, "--manifest", filepath.Join(t.TempDir(), "missing.json"), "card.maps.001"},
	} {
		code, _, errOut := cli(t, args...)
		if code != 1 || !strings.Contains(errOut, "E_NO_MANIFEST") || !strings.Contains(errOut, "pnpm toolchain:build") {
			t.Errorf("%s: exit %d, stderr %q", args[0], code, errOut)
		}
	}
}

func TestCLIApprove(t *testing.T) {
	root := copyCatalog(t)
	fillEn(t, root, "card.maps.001")
	path := problemPath(root, "card.maps.001")
	before, _ := os.ReadFile(path)

	code, out, errOut := cli(t, "approve", "--root", root, "--manifest", manifest, "card.maps.001")
	if code != 0 || out != "APPROVED card.maps.001\n" {
		t.Fatalf("exit %d\n%s%s", code, out, errOut)
	}
	after, _ := os.ReadFile(path)
	want := strings.Replace(string(before), `"candidate"`, `"approved"`, 1)
	if string(after) != want {
		t.Fatalf("file should differ only in status.\nwant:\n%s\ngot:\n%s", want, after)
	}

	// An approved catalog still validates.
	code, out, _ = cli(t, "validate", "--root", root, "--manifest", manifest, "card.maps.001")
	if code != 0 {
		t.Fatalf("approved problem should validate: exit %d\n%s", code, out)
	}
}

func TestCLIApproveRefusals(t *testing.T) {
	root := copyCatalog(t)
	// quiz: no English text. review: English present but validation fails.
	fillEn(t, root, "review.nil-map-write.001")
	setIssueLines(t, root, "review.nil-map-write.001", 80, 80) // past the end of code/main.go
	// write: English present, but the ref check fails for that id.
	fillEn(t, root, "write.maps.001")
	replaceInFile(t, problemPath(root, "write.maps.001"), `"maps"`, `"nope"`)

	ids := []string{"quiz.maps.001", "review.nil-map-write.001", "write.maps.001", "card.nope.999"}
	want := map[string]string{
		"quiz.maps.001":            "E_I18N quiz.explanation: en text is missing",
		"review.nil-map-write.001": "E_LINES_RANGE",
		"write.maps.001":           "E_REF",
		"card.nope.999":            "unknown problem id",
	}
	before := map[string][]byte{}
	for _, id := range ids[:3] {
		before[id], _ = os.ReadFile(problemPath(root, id))
	}

	args := append([]string{"approve", "--root", root, "--manifest", manifest}, ids...)
	code, out, _ := cli(t, args...)
	if code != 1 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	for id, reason := range want {
		i := strings.Index(out, "REFUSED "+id+"\n")
		if i < 0 {
			t.Fatalf("no REFUSED %s in:\n%s", id, out)
		}
		rest := out[i:]
		if j := strings.Index(rest[1:], "REFUSED"); j >= 0 {
			rest = rest[:j+1]
		}
		if !strings.Contains(rest, reason) {
			t.Errorf("%s: want reason %q in:\n%s", id, reason, rest)
		}
	}
	if strings.Contains(out, "APPROVED") {
		t.Errorf("nothing should be approved:\n%s", out)
	}
	for id, b := range before {
		after, _ := os.ReadFile(problemPath(root, id))
		if !bytes.Equal(b, after) {
			t.Errorf("%s was modified by a refused approve", id)
		}
	}
}

func TestCLIApproveStaticNeedsHumanButApproves(t *testing.T) {
	root := copyCatalog(t)
	replaceInFile(t, filepath.Join(root, "pitfalls.json"), `"detection": "test"`, `"detection": "static"`)
	fillEn(t, root, "review.nil-map-write.001")
	code, out, errOut := cli(t, "approve", "--root", root, "--manifest", manifest, "review.nil-map-write.001")
	if code != 0 || out != "APPROVED review.nil-map-write.001\n" {
		t.Fatalf("exit %d\n%s%s", code, out, errOut)
	}
	b, _ := os.ReadFile(problemPath(root, "review.nil-map-write.001"))
	if !strings.Contains(string(b), `"status": "approved"`) {
		t.Fatalf("status not saved:\n%s", b)
	}
}

func TestCLIUsage(t *testing.T) {
	if code, _, errOut := cli(t); code != 2 || !strings.Contains(errOut, "usage: prolang") {
		t.Errorf("no args: exit %d, %q", code, errOut)
	}
	if code, _, _ := cli(t, "approve", "--root", "x"); code != 2 {
		t.Errorf("approve without ids: exit %d, want 2", code)
	}
}

func TestFindRepoRoot(t *testing.T) {
	top := t.TempDir()
	deep := filepath.Join(top, "a", "b")
	if err := os.MkdirAll(deep, 0o755); err != nil {
		t.Fatal(err)
	}
	if _, err := findRepoRoot(deep); err == nil {
		// A stray .git above the temp dir would make this meaningless, but then
		// the next assertions still hold; only the error case is skipped.
		t.Log("a .git exists above the temp dir; skipping no-repo case")
	}
	for _, mk := range []func(string) error{
		func(p string) error { return os.Mkdir(p, 0o755) },                          // regular repo
		func(p string) error { return os.WriteFile(p, []byte("gitdir: x"), 0o644) }, // worktree
	} {
		if err := mk(filepath.Join(top, ".git")); err != nil {
			t.Fatal(err)
		}
		got, err := findRepoRoot(deep)
		if err != nil || got != top {
			t.Fatalf("got %q, %v; want %q", got, err, top)
		}
		os.RemoveAll(filepath.Join(top, ".git"))
	}
}

// useModel makes generate use m for the rest of the test.
func useModel(t *testing.T, m llm.Model) {
	t.Helper()
	old := newModel
	newModel = func() llm.Model { return m }
	t.Cleanup(func() { newModel = old })
}

func TestCLIGenerate(t *testing.T) {
	root := copyCatalog(t)
	code, _ := os.ReadFile(filepath.Join(root, "problems", "quiz.maps.001", "code", "main.go"))
	reply, _ := json.Marshal(map[string]any{
		"prompt":      "이 코드를 실행하면 무엇이 출력될까?",
		"files":       []map[string]string{{"path": "code/main.go", "content": string(code)}},
		"choices":     []string{"1", "2", "3"},
		"answer":      1,
		"explanation": "delete로 키 하나를 지웠으므로 남은 원소는 2개다.",
	})
	useModel(t, llm.NewFakeSteps(llm.FakeStep{Err: llm.ErrRefused}, llm.FakeStep{Resp: reply}))
	c, out, errOut := cli(t, "generate", "--root", root, "--manifest", manifest,
		"--type", "quiz", "--topic", "maps", "--count", "2", "--attempts", "1")
	if c != 0 || !strings.Contains(out, "WROTE quiz.maps.002\n") ||
		!strings.Contains(out, "FAILED candidate 1: ") || !strings.Contains(out, "1 written, 1 failed\n") {
		t.Fatalf("exit %d\n%s%s", c, out, errOut)
	}
	if _, err := os.Stat(problemPath(root, "quiz.maps.002")); err != nil {
		t.Fatal(err)
	}

	useModel(t, llm.NewFakeErr(llm.ErrRefused))
	c, out, _ = cli(t, "generate", "--root", root, "--manifest", manifest, "--type", "quiz", "--topic", "maps")
	if c != 1 || !strings.Contains(out, "0 written, 1 failed\n") {
		t.Fatalf("nothing written: exit %d\n%s", c, out)
	}
	if c, _, errOut := cli(t, "generate", "--root", root, "--manifest", manifest, "--type", "quiz", "--topic", "nope"); c != 1 || !strings.Contains(errOut, "unknown topic") {
		t.Fatalf("unknown topic: exit %d, %q", c, errOut)
	}
}

func TestCLIGenerateFlags(t *testing.T) {
	useModel(t, llm.NewFakeErr(llm.ErrRefused))
	for _, args := range [][]string{
		{"--topic", "maps"},
		{"--type", "essay", "--topic", "maps"},
		{"--type", "card"},
		{"--type", "card", "--topic", "maps", "--count", "0"},
		{"--type", "card", "--topic", "maps", "--attempts", "0"},
		{"--type", "card", "--topic", "maps", "extra"},
	} {
		if c, _, _ := cli(t, append([]string{"generate", "--root", "x", "--manifest", "y"}, args...)...); c != 2 {
			t.Errorf("%v: exit %d, want 2", args, c)
		}
	}
}
