from dataclasses import dataclass


@dataclass
class Beach:
    name: str
    flag: str


beach = Beach("Sunset", "green")
NOTICE = f"{beach.name} beach, {beach.flag} flag."


def change_flag(color: str) -> None:
    beach.flag = color


def announcement(message: str) -> str:
    return f"{NOTICE} {message}"
