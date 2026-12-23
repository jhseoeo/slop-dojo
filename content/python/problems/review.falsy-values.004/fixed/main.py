def screen_lines(lines: list[str | None]) -> list[str]:
    shown: list[str] = []
    for line in lines:
        if line is None:
            continue
        shown.append(line.rstrip())
    return shown
