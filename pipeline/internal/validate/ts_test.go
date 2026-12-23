package validate

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"

	"prolang/internal/content"
)

// The TypeScript fixtures are shared with the web tests. Each case below
// changes one of them in one way and expects the code that change earns.
var tsProblems = filepath.Join("..", "..", "..", "apps", "web", "test", "fixtures", "content", "typescript", "problems")

var tsEnv = Env{Lang: "typescript", Pitfalls: map[string]content.Pitfall{
	"erased-types":    {ID: "erased-types", Kind: "structure"},
	"promise-started": {ID: "promise-started", Kind: "structure"},
}}

// checkTS validates the fixture id after edits: file -> new text, or a pair
// "old ==> new" replaced once in it. An empty text removes the file.
func checkTS(t *testing.T, id string, edits map[string]string, sub string, want ...string) {
	t.Helper()
	checkFixture(t, tsEnv, tsProblems, id, edits, sub, want...)
}

func checkFixture(t *testing.T, env Env, problems, id string, edits map[string]string, sub string, want ...string) {
	t.Helper()
	t.Parallel()
	reviewSlots <- struct{}{}
	defer func() { <-reviewSlots }()
	dir := filepath.Join(t.TempDir(), id)
	if err := os.CopyFS(dir, os.DirFS(filepath.Join(problems, id))); err != nil {
		t.Fatal(err)
	}
	for name, text := range edits {
		path := filepath.Join(dir, name)
		if from, to, ok := strings.Cut(text, " ==> "); ok {
			b, err := os.ReadFile(path)
			if err != nil || strings.Count(string(b), from) == 0 {
				t.Fatalf("%s does not hold %q (%v)", name, from, err)
			}
			text = strings.Replace(string(b), from, to, 1)
		}
		if text == "" {
			if err := os.Remove(path); err != nil {
				t.Fatal(err)
			}
			continue
		}
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(text), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	env.RunTimeout = 4 * time.Second
	r := ValidateProblem(context.Background(), env, loadOne(t, dir))
	if want == nil {
		want = []string{}
	}
	if got := codes(r); !reflect.DeepEqual(got, want) {
		t.Fatalf("codes = %v, want %v\nfindings: %+v", got, want, r.Findings)
	}
	if sub != "" && !strings.Contains(r.Findings[0].Message, sub) {
		t.Errorf("message %q should contain %q", r.Findings[0].Message, sub)
	}
}

type edit = map[string]string

func TestTypeScriptReview(t *testing.T) {
	const id = "review.erased-types.001"
	for name, c := range map[string]struct {
		edits edit
		sub   string
		want  []string
	}{
		"ok":            {nil, "", nil},
		"format":        {edit{"code/main.ts": "return JSON ==> return  JSON"}, "main.ts", []string{"E_FORMAT"}},
		"syntax":        {edit{"code/main.ts": "return JSON ==> return return JSON"}, "cannot be used", []string{"E_SCHEMA"}},
		"import":        {edit{"code/main.ts": `interface Member ==> import "node:fs";` + "\n\ninterface Member"}, "node:fs", []string{"E_IMPORT"}},
		"vitest-import": {edit{"code/main.ts": `interface Member ==> import "vitest";` + "\n\ninterface Member"}, "vitest", []string{"E_IMPORT"}},
		"hangul":        {edit{"code/main.ts": "interface Member ==> // 회원\ninterface Member"}, "main.ts:1", []string{"E_I18N"}},
		"no-main":       {edit{"fixed/main.ts": "", "fixed/other.ts": "export const a = 1;\n"}, "no main.ts", []string{"E_SCHEMA"}},
		"test-name":     {edit{"tests/plain.ts": "export const a = 1;\n", "tests/main.ts": "export const b = 1;\n"}, "must be named *.test.ts", []string{"E_SCHEMA", "E_SCHEMA"}},
		"type-error":    {edit{"code/main.ts": "stringify(profile) ==> stringify(profil)"}, "TS2552", []string{"E_SCHEMA"}},
		"lint":          {edit{"code/main.ts": "const profile: ==> let profile:"}, "prefer-const", []string{"E_TOOL_CATCHES"}},
		"template-name": {edit{"tests/main.test.ts": "test(\"the profile has the name and the join date\" ==> test(`the profile ${String(1)}`"}, "plain string", []string{"E_TEST_CONTRACT"}},
		"visible-fails": {edit{"tests/main.test.ts": `name: "Mina",` + "\n    joinedOn: \"2026-03-02\",\n  }); ==> name: \"Bo\",\n    joinedOn: \"2026-03-02\",\n  });"}, "FAIL the profile", []string{"E_VISIBLE_FAILS"}},
		"not-detected":  {edit{"hidden/hidden.test.ts": ".toEqual({ name: \"Mina\", joinedOn: \"2026-03-02\" }) ==> .toBeDefined()"}, "nothing else is sent", []string{"E_NOT_DETECTED"}},
		"unmapped": {edit{"hidden/more.test.ts": "import { expect, test } from \"vitest\";\n\ntest(\"other\", () => {\n  expect(1).toBe(2);\n});\n"},
			"other", []string{"E_UNMAPPED_FAILURE"}},
		"hidden-breaks": {edit{"hidden/more.test.ts": "import { test } from \"vitest\";\nimport \"./nowhere\";\n\ntest(\"other\", () => undefined);\n"},
			"TS2882", []string{"E_SCHEMA"}},
		"unknown-hidden": {edit{"problem.json": `"nothing else is sent" ==> "no such test"`}, "no such test", []string{"E_SCHEMA"}},
		"fixed-lint":     {edit{"fixed/main.ts": "const profile: ==> let profile:"}, "prefer-const", []string{"E_FIXED_NOT_CLEAN"}},
		"fixed-fails":    {edit{"fixed/main.ts": "    joinedOn: member.joinedOn, ==>     joinedOn: member.name,"}, "nothing else is sent", []string{"E_FIXED_NOT_CLEAN"}},
	} {
		t.Run(name, func(t *testing.T) { checkTS(t, id, c.edits, c.sub, c.want...) })
	}
}

// A change across files is a review with the files before it.
func TestTypeScriptChange(t *testing.T) {
	const id = "review.change.001"
	for name, c := range map[string]struct {
		edits edit
		sub   string
		want  []string
	}{
		"ok":             {nil, "", nil},
		"before-broken":  {edit{"before/main.ts": "readOrders(text) ==> readOrder(text)"}, "before/ does not compile", []string{"E_SCHEMA"}},
		"before-format":  {edit{"before/main.ts": "return ` ==> return  `"}, "before/", []string{"E_FORMAT"}},
		"removed":        {edit{"before/old.ts": "export const a = 1;\n"}, "before/old.ts", []string{"E_SCHEMA"}},
		"also-elsewhere": {edit{"problem.json": `"file": "sum.ts" ==> "file": "none.ts"`}, "none.ts", []string{"E_LINES_RANGE"}},
	} {
		t.Run(name, func(t *testing.T) { checkTS(t, id, c.edits, c.sub, c.want...) })
	}
}

// A rejection nobody handles is what go test -race is to Go: fixed/ may pass
// every assertion and still leave work behind.
func TestTypeScriptFixedLeavesRejection(t *testing.T) {
	checkTS(t, "review.promise-started.001", edit{
		"fixed/main.ts": "    receipts.push(await send(phone)); ==>     void Promise.reject(new Error(\"lost\"));\n    receipts.push(await send(phone));",
	}, "lost", "E_FIXED_NOT_CLEAN")
}

func TestTypeScriptQuiz(t *testing.T) {
	const id = "quiz.erased-types.001"
	for name, c := range map[string]struct {
		main, sub string
		want      []string
	}{
		"ok":       {"price + 300 ==> price + 300", "", nil},
		"mismatch": {"price + 300 ==> price + 301", "1200301", []string{"E_OUTPUT_MISMATCH"}},
		"throws":   {"console.log(1);\nthrow new Error(\"stop\");\n", "stop", []string{"E_OUTPUT_MISMATCH"}},
		"overflow": {"for (;;) {\n  console.log(\"a\".repeat(1000));\n}\n", "64 KiB", []string{"E_OUTPUT_MISMATCH"}},
		"endless":  {"for (;;) {\n  Math.random();\n}\n", "exceeded", []string{"E_TIMEOUT"}},
	} {
		t.Run(name, func(t *testing.T) { checkTS(t, id, edit{"code/main.ts": c.main}, c.sub, c.want...) })
	}
}

func TestTypeScriptWrite(t *testing.T) {
	const id = "write.erased-types.001"
	for name, c := range map[string]struct {
		edits edit
		want  []string
	}{
		"ok":             {nil, nil},
		"starter-passes": {edit{"starter/main.ts": "return member; ==> return { name: member.name };"}, []string{"E_STARTER_PASSES"}},
		"starter-broken": {edit{"starter/main.ts": "return member; ==> return members;"}, []string{"E_STARTER_BROKEN"}},
		"solution-fails": {edit{"solution/main.ts": "name: member.name ==> name: member.email"}, []string{"E_SOLUTION_FAILS"}},
		"wrong-broken":   {edit{"wrong/1/main.ts": "...member ==> ...members"}, []string{"E_WRONG_BROKEN"}},
		"wrong-passes":   {edit{"wrong/1/main.ts": "...member ==> name: member.name"}, []string{"E_WRONG_PASSES"}},
	} {
		t.Run(name, func(t *testing.T) { checkTS(t, id, c.edits, "", c.want...) })
	}
}

func TestTypeScriptCardAndBrief(t *testing.T) {
	t.Run("card", func(t *testing.T) { checkTS(t, "card.erased-types.001", nil, "") })
	t.Run("brief", func(t *testing.T) { checkTS(t, "brief.erased-types.001", nil, "") })
	t.Run("brief-tool-catches", func(t *testing.T) {
		checkTS(t, "brief.erased-types.001", edit{"wrong/1/main.ts": "let total = 0; ==> let total: number = 0;"}, "no-inferrable-types", "E_WRONG_BROKEN")
	})
	t.Run("brief-wrong-passes", func(t *testing.T) {
		checkTS(t, "brief.erased-types.001", edit{"hidden/hidden.test.ts": `toThrow("pen") ==> not.toThrow()`}, "", "E_WRONG_PASSES", "E_FIXED_NOT_CLEAN")
	})
}

// The code under test runs with this user's rights, like Go's, but Node lets it
// touch only its own directory and it never sees the real environment.
func TestTypeScriptRunIsClosedOff(t *testing.T) {
	t.Setenv("ANTHROPIC_API_KEY", "sekrit")
	files := map[string][]byte{"main.ts": []byte(`
type Host = { process: { env: Record<string, string>; getBuiltinModule(n: string): { readFileSync(p: string): string; execSync(c: string): string } } };
const { process } = globalThis as unknown as Host;
console.log(process.env.ANTHROPIC_API_KEY);
for (const f of [() => process.getBuiltinModule("fs").readFileSync("/etc/hosts"), () => process.getBuiltinModule("child_process").execSync("id")]) {
  try {
    console.log(f());
  } catch (e) {
    console.log((e as { code: string }).code);
  }
}
`)}
	r, err := tsLang.run(context.Background(), tsEnv, files, opRun)
	if err != nil || r.Stdout != "undefined\nERR_ACCESS_DENIED\nERR_ACCESS_DENIED\n" {
		t.Fatalf("%v %+v", err, r)
	}
}

// An example shows a learner who missed the issue what code/ does wrong. It
// has to run, print what problem.json says and print something else on fixed/.
func TestTypeScriptExample(t *testing.T) {
	const id, file = "review.erased-types.001", "examples/profile.test.ts"
	const print = "console.log(`> ${profileJson({ ...mina, passwordHash: \"x1\" })}`);"
	const named = `"file": "profile.test.ts"`
	for name, c := range map[string]struct {
		edits edit
		sub   string
		want  []string
	}{
		"other-output":  {edit{"problem.json": `\"passwordHash\":\"x1\"}" ==> \"passwordHash\":\"x2\"}"`}, "problem.json says", []string{"E_EXAMPLE"}},
		"extra-line":    {edit{file: print + " ==> " + print + "\n  console.log(\"> more\");"}, "more", []string{"E_EXAMPLE"}},
		"same-on-fixed": {edit{file: print + " ==> console.log(`> ${typeof profileJson({ ...mina, passwordHash: \"x1\" })}`);", "problem.json": `"out": "{\"id\":7,\"name\":\"Mina\",\"joinedOn\":\"2026-03-02\",\"email\":\"m@a.kr\",\"passwordHash\":\"x1\"}" ==> "out": "string"`}, "fixed/ prints", []string{"E_EXAMPLE"}},
		"fails":         {edit{file: print + " ==> " + print + "\n  throw new Error(\"stop\");"}, "checks nothing, but it fails", []string{"E_EXAMPLE"}},
		"format":        {edit{file: "const mina = ==> const mina  ="}, "examples/", []string{"E_FORMAT"}},
		"no-file":       {edit{"problem.json": named + ` ==> "file": "other.test.ts"`}, "no issue has this example", []string{"E_SCHEMA", "E_SCHEMA"}},
		"not-a-test":    {edit{file: "", "examples/profile.ts": "export const a = 1;\n", "problem.json": named + ` ==> "file": "profile.ts"`}, "no main.ts", []string{"E_SCHEMA", "E_SCHEMA"}},
		"unused":        {edit{"examples/more.test.ts": "import { test } from \"vitest\";\n\ntest(\"more\", () => undefined);\n"}, "examples/more.test.ts", []string{"E_SCHEMA"}},
		"code-in-words": {edit{"problem.json": "Mina의 회원 정보를 ==> `profileJson`에 회원 정보를"}, "without code", []string{"E_SCHEMA"}},
		"two-lines":     {edit{"problem.json": `"out": "{ ==> "out": "\n{`}, "one line", []string{"E_SCHEMA"}},
	} {
		t.Run(name, func(t *testing.T) { checkTS(t, id, c.edits, c.sub, c.want...) })
	}
}

// go test prints its own lines around those of the example, and pytest too.
func TestGoAndPythonExamples(t *testing.T) {
	const steps = `"file": %q, "steps": [{"does": {"ko": "사과가 다 팔렸다.", "en": "The apples are sold out."}, "out": %q}]`
	problems := func(lang string) string {
		return filepath.Join("..", "..", "..", "apps", "web", "test", "fixtures", "content", lang, "problems")
	}
	add := func(file, out string) string {
		return `"hiddenTests": ==> "example": {` + fmt.Sprintf(steps, file, out) + `}, "hiddenTests":`
	}
	const goTest = "package main\n\nimport (\n\t\"fmt\"\n\t\"testing\"\n)\n\nfunc TestExample(t *testing.T) {\n\tfmt.Println(\">\", count(map[string]int{\"apple\": 0}, \"apple\"))\n}\n"
	goEnv := Env{Allowed: map[string]bool{"fmt": true, "testing": true}, Pitfalls: map[string]content.Pitfall{"zero-value": {ID: "zero-value", Kind: "structure"}}}
	t.Run("go", func(t *testing.T) {
		checkFixture(t, goEnv, problems("go"), "review.zero-value.001", edit{"problem.json": add("sold_test.go", "-1"), "examples/sold_test.go": goTest}, "")
	})
	t.Run("go-other", func(t *testing.T) {
		checkFixture(t, goEnv, problems("go"), "review.zero-value.001", edit{"problem.json": add("sold_test.go", "0"), "examples/sold_test.go": goTest}, `prints ["-1"]`, "E_EXAMPLE")
	})
	py := Env{Lang: "python", Pitfalls: map[string]content.Pitfall{"def-runs-once": {ID: "def-runs-once", Kind: "structure"}}}
	t.Run("python", func(t *testing.T) {
		checkFixture(t, py, problems("python"), "review.def-runs-once.003", edit{"problem.json": add("test_fee.py", "3000"),
			"examples/test_fee.py": "from main import change_free_shipping, shipping_fee\n\n\ndef test_example() -> None:\n    change_free_shipping(30_000)\n    print(\">\", shipping_fee(30_000))\n"}, "")
	})
}
