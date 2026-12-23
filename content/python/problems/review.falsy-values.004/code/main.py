def screen_lines(lines: list[str | None]) -> list[str]:
    shown: list[str] = []
    for line in lines:
        if not line:
            continue
        shown.append(line.rstrip())
    return shown
