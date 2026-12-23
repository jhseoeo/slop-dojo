"""Runs a learner's files and their tests inside Pyodide.

The browser (src/workers/python.worker.ts) and the pipeline's check (host/cli.ts)
call the same functions, so a problem that passed the check is graded the same
way on the page. The code it runs shares this interpreter: keeping that code
away from the site is the iframe's job (src/sandbox.ts), and the time limit is
kept from outside.

Everything here is imported before the memory snapshot is taken, so a run
starts with pytest and asyncio already loaded.
"""

import ast
import asyncio
import atexit
import gc
import io
import json
import linecache
import os
import random
import re
import sys
import time
import traceback
import types
import warnings

import pyodide.webloop as webloop

WORK = "/work"
sys.dont_write_bytecode = True


# ---- pytest needs pygments only to color what it prints in a terminal ----


def _stub(name, *classes):
    module = types.ModuleType(name)
    for c in classes:
        setattr(module, c, type(c, (), {}))
    sys.modules[name] = module


for _name, *_classes in (
    ("pygments",),
    ("pygments.formatters",),
    ("pygments.formatters.terminal", "TerminalFormatter"),
    ("pygments.lexer", "Lexer"),
    ("pygments.lexers",),
    ("pygments.lexers.diff", "DiffLexer"),
    ("pygments.lexers.python", "PythonLexer"),
):
    _stub(_name, *_classes)

import pytest  # noqa: E402


# ---- asyncio ----


class _Loop(asyncio.BaseEventLoop):
    """An event loop with timers and nothing else: there are no sockets here.

    Pyodide's own loop hands every step to the browser, so asyncio.run would
    return before the work is done.
    """

    def __init__(self):
        super().__init__()
        self._selector = self

    def select(self, timeout):
        if timeout is None:
            raise RuntimeError("this never finishes: it awaits something that nothing will complete")
        if timeout > 0:
            time.sleep(timeout)
        return []

    def _process_events(self, event_list):
        pass

    def _write_to_self(self):
        pass


class _Policy(asyncio.events._AbstractEventLoopPolicy):
    def get_event_loop(self):
        raise RuntimeError("There is no current event loop")

    def set_event_loop(self, loop):
        pass

    def new_event_loop(self):
        return _Loop()


asyncio.run = webloop._orig_run
time.sleep = webloop._orig_sleep
asyncio._set_running_loop(None)
asyncio.events._set_event_loop_policy(_Policy())


# ---- reading the files ----


def _errors(files):
    found = []
    for name, text in files.items():
        try:
            with warnings.catch_warnings(action="ignore"):
                compile(text, name, "exec", dont_inherit=True)
        except SyntaxError as e:
            found.append({"file": name, "line": e.lineno or 1, "column": e.offset or 1, "message": f"{type(e).__name__}: {e.msg}"})
        except ValueError as e:  # a null byte
            found.append({"file": name, "line": 1, "column": 1, "message": f"SyntaxError: {e}"})
    return found


def errors(files_json):
    """The files that do not parse. Python finds everything else by running."""
    return json.dumps(_errors(json.loads(files_json)))


def source(files_json):
    """For each file, what it imports and why it cannot be used, if so."""
    report = {}
    for name, text in json.loads(files_json).items():
        bad = _errors({name: text})
        if bad:
            report[name] = {"imports": [], "error": f"line {bad[0]['line']}: {bad[0]['message']}"}
            continue
        imports = set()
        for node in ast.walk(ast.parse(text)):
            if isinstance(node, ast.Import):
                imports.update(a.name for a in node.names)
            elif isinstance(node, ast.ImportFrom):
                imports.add("." * node.level + (node.module or ""))
        report[name] = {"imports": sorted(imports)}
        if name.removesuffix(".py") in sys.stdlib_module_names:
            report[name]["error"] = "the file has the name of a standard module"
    return json.dumps(report)


def names(files_json):
    """The tests in the text of the files, in order, before any of it runs.

    A test that this cannot count (parametrized, in a class, made in a loop) is
    unsupported: if it never ran, nobody would notice.
    """
    found, unsupported = [], []
    for text in json.loads(files_json).values():
        top = ast.parse(text).body
        for node in top:
            if isinstance(node, ast.FunctionDef) and node.name.startswith("test"):
                bad = node.decorator_list or node.name in found
                (unsupported if bad else found).append(node.name)
                continue
            if isinstance(node, ast.FunctionDef):
                continue
            if isinstance(node, ast.ClassDef) and not node.name.startswith("Test"):
                continue
            unsupported.extend(
                n.name for n in ast.walk(node)
                if isinstance(n, ast.FunctionDef | ast.AsyncFunctionDef) and n.name.startswith("test")
            )
    return json.dumps({"names": found, "unsupported": unsupported})


# ---- output ----


class _Output:
    """Sends what the code prints as it prints it, up to a limit for both streams together."""

    def __init__(self, limit, send, truncated):
        self.left = limit
        self.send = send
        self.truncated = truncated
        self.tee = None

    def write(self, stream, data):
        if self.left < 0:
            return
        kept = data if len(data) <= self.left else data[: self.left]
        self.left -= len(data)
        text = kept.decode("utf-8", "ignore")
        if self.tee is not None:
            self.tee.append(text)
        self.send(stream, text)
        if self.left < 0:
            self.truncated()


class _Raw(io.RawIOBase):
    def __init__(self, output, stream):
        super().__init__()
        self.output = output
        self.stream = stream

    def writable(self):
        return True

    def write(self, b):
        self.output.write(self.stream, bytes(b))
        return len(b)


def _begin(files, limit, send, truncated):
    output = _Output(limit, send, truncated)
    for stream, on_error in (("stdout", "strict"), ("stderr", "backslashreplace")):
        file = io.TextIOWrapper(_Raw(output, stream), encoding="utf-8", errors=on_error, write_through=True)
        setattr(sys, stream, file)
        setattr(sys, f"__{stream}__", file)
    sys.stdin = sys.__stdin__ = io.TextIOWrapper(io.BytesIO(), encoding="utf-8")
    random.seed()  # the snapshot holds one state for every run
    os.makedirs(WORK, exist_ok=True)
    os.chdir(WORK)
    for name, text in files.items():
        with open(name, "w", encoding="utf-8", newline="") as f:
            f.write(text)
    sys.path.insert(0, WORK)
    linecache.clearcache()
    return output


def _short(path):
    return path.removeprefix(WORK + "/")


def _describe(error):
    """The traceback Python prints, with the learner's own files only."""
    seen = set()

    def trim(te):
        if te is None or id(te) in seen:
            return
        seen.add(id(te))
        own = [f for f in te.stack if f.filename.startswith(WORK + "/")]
        for f in own:
            _ = f.line  # read the source line before the name changes
            f.filename = _short(f.filename)
        te.stack = traceback.StackSummary.from_list(own)
        trim(te.__cause__)
        trim(te.__context__)
        for e in te.exceptions or ():
            trim(e)

    te = traceback.TracebackException.from_exception(error)
    trim(te)
    return "".join(te.format())


# ---- running ----


def run(files_json, limit, send, truncated):
    """Runs main.py as `python main.py` does and returns the exit code."""
    _begin(json.loads(files_json), limit, send, truncated)
    warnings.formatwarning = lambda message, category, filename, lineno, line=None: (
        f"{_short(filename)}:{lineno}: {category.__name__}: {message}\n"
    )
    main = types.ModuleType("__main__")
    main.__file__ = f"{WORK}/main.py"
    sys.modules["__main__"] = main
    code = 0
    try:
        with open(main.__file__, encoding="utf-8") as f:
            exec(compile(f.read(), main.__file__, "exec", dont_inherit=True), main.__dict__)
    except SystemExit as e:
        if isinstance(e.code, int):
            code = e.code & 0xFF
        elif e.code is not None:
            print(e.code, file=sys.stderr)
            code = 1
    except BaseException as e:  # noqa: BLE001
        sys.stderr.write(_describe(e))
        code = 1
    atexit._run_exitfuncs()
    gc.collect()  # a coroutine that nobody awaited is told of when it goes away
    return code


class _Reporter:
    def __init__(self, output, strict, result):
        self.output = output
        self.strict = strict
        self.result = result
        self.all_passed = True
        self.notes = []
        self.failed = self.skipped = False

    @pytest.hookimpl(trylast=True)
    def pytest_configure(self, config):
        config.pluginmanager.unregister(name="terminalreporter")

    def pytest_collectreport(self, report):
        if report.failed:
            sys.stderr.write(_clean(report.longreprtext) + "\n")

    @pytest.hookimpl(wrapper=True, tryfirst=True)
    def pytest_runtest_protocol(self, item, nextitem):
        self.output.tee = printed = []
        self.notes = []
        self.failed = self.skipped = False
        try:
            return (yield)
        finally:
            self.output.tee = None
            text = "".join(printed)
            if text and self.notes and not text.endswith("\n"):
                text += "\n"
            text = (text + "\n".join(self.notes)).rstrip()
            passed = not self.failed and not self.skipped
            self.all_passed = self.all_passed and passed
            self.result(item.name, passed, self.skipped, text)

    def pytest_runtest_logreport(self, report):
        if report.failed:
            self.failed = True
            self.notes.append(_clean(report.longreprtext))
        elif report.skipped:
            self.skipped = True

    def pytest_warning_recorded(self, warning_message, when):
        if when == "runtest":
            # A coroutine that nobody awaited is only a warning to pytest.
            self.failed = self.failed or (self.strict and warning_message.category is RuntimeWarning)
            self.notes.append(f"{warning_message.category.__name__}: {str(warning_message.message).splitlines()[0]}")


def _clean(text):
    return re.sub(r"\n(E\s*\n)?E\s+Use -v to get more diff", "", text)


def test(files_json, tests_json, limit, strict, send, truncated, result):
    """Runs the test files with pytest and returns 0 if every test passed.

    strict: a coroutine that nobody awaited fails the test that made it.
    """
    tests = json.loads(tests_json)
    output = _begin({**json.loads(files_json), **tests}, limit, send, truncated)
    reporter = _Reporter(output, strict, result)
    code = pytest.main(
        [
            *("-p", "no:cacheprovider", "-p", "no:faulthandler", "--capture=no", "--tb=short", f"--rootdir={WORK}", "-c", os.devnull),
            *("-o", "truncation_limit_lines=0", "-o", "truncation_limit_chars=0"),
            *(f"{WORK}/{name}" for name in tests),
        ],
        plugins=[reporter],
    )
    return 0 if code == 0 and reporter.all_passed else 1


# What the content may import, loaded before the snapshot so that a run does not wait for it.
for _name in (
    *("abc", "bisect", "collections.abc", "contextlib", "copy", "csv", "dataclasses", "datetime", "decimal", "enum"),
    *("functools", "hashlib", "heapq", "itertools", "logging", "math", "operator", "pathlib", "secrets", "statistics"),
    *("string", "tempfile", "textwrap", "typing", "unicodedata", "uuid"),
):
    __import__(_name)
