from dataclasses import dataclass


@dataclass
class Child:
    name: str
    allergy: str | None


def kitchen_lines(children: list[Child]) -> list[str]:
    return [f"{child.name}: {child.allergy or 'none'}" for child in children]
