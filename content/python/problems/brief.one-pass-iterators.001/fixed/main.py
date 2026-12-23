from collections.abc import Iterator


def bolt_report(results: Iterator[bool]) -> str:
    checks = list(results)
    status = "ok" if all(checks) else "stop"
    return f"{len(checks)} bolts, {status}"
