from dataclasses import dataclass


@dataclass
class Child:
    name: str
    allergy: str | None


def kitchen_lines(children: list[Child]) -> list[str]:
    lines: list[str] = []
    for child in children:
        if child.allergy:
            lines.append(f"{child.name}: {child.allergy}")
        else:
            lines.append(f"{child.name}: none")
    return lines
