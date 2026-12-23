from collections.abc import Iterator


def bolt_report(results: Iterator[bool]) -> str:
    count = len(list(results))
    for passed in results:
        if not passed:
            return f"{count} bolts, stop"
    return f"{count} bolts, ok"
