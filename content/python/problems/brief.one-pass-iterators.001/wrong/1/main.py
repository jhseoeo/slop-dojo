from collections.abc import Iterator


def bolt_report(results: Iterator[bool]) -> str:
    count = sum(1 for _ in results)
    status = "ok" if all(results) else "stop"
    return f"{count} bolts, {status}"
