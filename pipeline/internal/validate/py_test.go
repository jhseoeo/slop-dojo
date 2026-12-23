package validate

import (
	"context"
	"path/filepath"
	"testing"

	"prolang/internal/content"
)

// The Python fixtures are shared with the web tests, like the TypeScript ones.
var pyProblems = filepath.Join("..", "..", "..", "apps", "web", "test", "fixtures", "content", "python", "problems")

var pyEnv = Env{Lang: "python", Pitfalls: map[string]content.Pitfall{
	"falsy-values":    {ID: "falsy-values", Kind: "structure"},
	"coroutine-waits": {ID: "coroutine-waits", Kind: "structure"},
}}

func checkPy(t *testing.T, id string, edits edit, sub string, want ...string) {
	t.Helper()
	checkFixture(t, pyEnv, pyProblems, id, edits, sub, want...)
}

func TestPythonReview(t *testing.T) {
	const id = "review.falsy-values.001"
	const orDefault = "discount = booking.discount_percent or DEFAULT_DISCOUNT"
	for name, c := range map[string]struct {
		edits edit
		sub   string
		want  []string
	}{
		"ok":              {nil, "", nil},
		"format":          {edit{"code/main.py": "price = booking ==> price  = booking"}, "main.py", []string{"E_FORMAT"}},
		"syntax":          {edit{"code/main.py": "return price ==> return return price"}, "SyntaxError", []string{"E_SCHEMA"}},
		"import":          {edit{"code/main.py": "from dataclasses ==> import subprocess\nfrom dataclasses"}, "subprocess", []string{"E_IMPORT"}},
		"import-package":  {edit{"code/main.py": "from dataclasses ==> import numpy\nfrom dataclasses"}, "numpy", []string{"E_IMPORT"}},
		"import-relative": {edit{"code/main.py": "from dataclasses ==> from . import main\nfrom dataclasses"}, "import not allowed: .", []string{"E_IMPORT"}},
		"pytest-import":   {edit{"code/main.py": "from dataclasses ==> import pytest\nfrom dataclasses"}, "pytest", []string{"E_IMPORT"}},
		"hides-standard":  {edit{"code/queue.py": "LIMIT = 3\n"}, "name of a standard module", []string{"E_SCHEMA"}},
		"hangul":          {edit{"code/main.py": "DEFAULT_DISCOUNT = 10 ==> DEFAULT_DISCOUNT = 10  # 기본"}, "main.py:3", []string{"E_I18N"}},
		"no-main":         {edit{"fixed/main.py": "", "fixed/other.py": "A = 1\n"}, "no main.py", []string{"E_SCHEMA"}},
		"test-name":       {edit{"tests/plain.py": "A = 1\n", "tests/main.py": "B = 1\n"}, "must be named test_*.py", []string{"E_SCHEMA", "E_SCHEMA"}},
		"type-error":      {edit{"code/main.py": orDefault + " ==> discount = booking.discount_percent"}, "reportOperatorIssue", []string{"E_SCHEMA"}},
		"lint":            {edit{"code/main.py": "def total_price(booking: Booking) -> int: ==> def total_price(booking: Booking, extras: list[int] = []) -> int:"}, "mutable-parameter-default", []string{"E_TOOL_CATCHES"}},
		"parametrized":    {edit{"tests/test_main.py": "def test_uses_the_given ==> @pytest.mark.parametrize(\"n\", [1])\ndef test_uses_the_given", "tests/test_more.py": "import pytest\n\nx = pytest\n"}, "without a decorator", []string{"E_TEST_CONTRACT"}},
		"visible-fails":   {edit{"tests/test_main.py": "== 80_000 ==> == 80_001"}, "FAIL test_uses_the_given_discount", []string{"E_VISIBLE_FAILS"}},
		"not-detected":    {edit{"hidden/test_hidden.py": "== 50_000 ==> <= 50_000"}, "test_zero_means_no_discount", []string{"E_NOT_DETECTED"}},
		"unmapped":        {edit{"hidden/test_more.py": "def test_other() -> None:\n    assert len(\"a\") == 2\n"}, "test_other", []string{"E_UNMAPPED_FAILURE"}},
		"hidden-breaks":   {edit{"hidden/test_more.py": "from main import nowhere\n\n\ndef test_other() -> None:\n    assert nowhere\n"}, "cannot import name", []string{"E_SCHEMA"}},
		"unknown-hidden":  {edit{"problem.json": `"test_zero_means_no_discount" ==> "test_no_such"`}, "test_no_such", []string{"E_SCHEMA"}},
		"fixed-lint":      {edit{"fixed/main.py": "    return price - price * discount // 100 ==>     total = price - price * discount // 100\n    return total"}, "unnecessary-assign", []string{"E_FIXED_NOT_CLEAN"}},
		"fixed-fails":     {edit{"fixed/main.py": "        discount = DEFAULT_DISCOUNT ==>         discount = 0"}, "FAIL test_uses_the_default_discount", []string{"E_FIXED_NOT_CLEAN"}},
	} {
		t.Run(name, func(t *testing.T) { checkPy(t, id, c.edits, c.sub, c.want...) })
	}
}

// A coroutine nobody awaited is a warning to pytest and to the browser. In
// fixed/ it is work the model answer forgot.
func TestPythonFixedLeavesCoroutine(t *testing.T) {
	checkPy(t, "review.coroutine-waits.001", edit{
		"fixed/main.py": "    flight, hotel = await ==>     left = [slow_price(city)]\n    left.clear()\n    flight, hotel = await",
	}, "coroutine 'slow_price' was never awaited", "E_FIXED_NOT_CLEAN")
}

func TestPythonQuiz(t *testing.T) {
	const id = "quiz.falsy-values.001"
	for name, c := range map[string]struct {
		main, sub string
		want      []string
	}{
		"mismatch": {"[0, None, 5] ==> [1, None, 5]", "2", []string{"E_OUTPUT_MISMATCH"}},
		"raises":   {"print(1)\nraise ValueError(\"stop\")\n", "stop", []string{"E_OUTPUT_MISMATCH"}},
		"overflow": {"while True:\n    print(\"a\" * 1000)\n", "64 KiB", []string{"E_OUTPUT_MISMATCH"}},
		"endless":  {"while True:\n    pass\n", "exceeded", []string{"E_TIMEOUT"}},
	} {
		t.Run(name, func(t *testing.T) { checkPy(t, id, edit{"code/main.py": c.main}, c.sub, c.want...) })
	}
}

func TestPythonWrite(t *testing.T) {
	const id = "write.falsy-values.001"
	for name, c := range map[string]struct {
		edits edit
		want  []string
	}{
		"starter-passes": {edit{"starter/main.py": "return str(memo) ==> return \"(no memo)\" if memo is None else memo"}, []string{"E_STARTER_PASSES"}},
		"starter-broken": {edit{"starter/main.py": "return str(memo) ==> return str(memos)"}, []string{"E_STARTER_BROKEN"}},
		"solution-fails": {edit{"solution/main.py": "if memo is None ==> if not memo"}, []string{"E_SOLUTION_FAILS"}},
		"wrong-broken":   {edit{"wrong/1/main.py": "return memo or ==> return memos or"}, []string{"E_WRONG_BROKEN"}},
		"wrong-passes":   {edit{"wrong/1/main.py": "return memo or \"(no memo)\" ==> return \"(no memo)\" if memo is None else memo"}, []string{"E_WRONG_PASSES"}},
	} {
		t.Run(name, func(t *testing.T) { checkPy(t, id, c.edits, "", c.want...) })
	}
}

func TestPythonBrief(t *testing.T) {
	const id = "brief.falsy-values.001"
	t.Run("tool-catches", func(t *testing.T) {
		checkPy(t, id, edit{"wrong/1/main.py": "    return hour or ==>     chosen = hour or DEFAULT_QUIET_HOUR\n    return chosen\n    return hour or"}, "", "E_WRONG_BROKEN")
	})
	t.Run("wrong-passes", func(t *testing.T) {
		checkPy(t, id, edit{"wrong/1/main.py": "return hour or DEFAULT_QUIET_HOUR ==> return DEFAULT_QUIET_HOUR if hour is None else hour"}, "", "E_WRONG_PASSES")
	})
}

// The code can reach Node through Pyodide's js module. Node lets it touch
// nothing, and the real environment is not there.
func TestPythonRunIsClosedOff(t *testing.T) {
	t.Setenv("ANTHROPIC_API_KEY", "sekrit")
	files := map[string][]byte{"main.py": []byte(`
import os
import js

print(hasattr(js.process.env, "ANTHROPIC_API_KEY"), "ANTHROPIC_API_KEY" in os.environ)
for name, call in (("fs", lambda m: m.readFileSync("/etc/hosts")), ("child_process", lambda m: m.execSync("id"))):
    try:
        print(call(js.process.getBuiltinModule(name)))
    except Exception as e:
        print(e.code)
print(os.path.exists("/etc/hosts"), os.path.exists("/Users"))
`)}
	r, err := pyLang.run(context.Background(), pyEnv, files, opRun)
	if err != nil || r.Stdout != "False False\nERR_ACCESS_DENIED\nERR_ACCESS_DENIED\nFalse False\n" {
		t.Fatalf("%v %+v", err, r)
	}
}
