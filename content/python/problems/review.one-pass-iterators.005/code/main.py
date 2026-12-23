from collections.abc import Iterator


def night_report(lines: Iterator[str]) -> str:
    levels = map(float, lines)
    brightest = 0.0
    over = 0
    for level in levels:
        brightest = max(brightest, level)
        if level > 50:
            over += 1
    return f"brightest {brightest}, {over} over 50"
