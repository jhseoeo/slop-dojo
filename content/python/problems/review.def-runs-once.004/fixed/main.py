from dataclasses import dataclass


@dataclass
class Beach:
    name: str
    flag: str


beach = Beach("Sunset", "green")


def change_flag(color: str) -> None:
    beach.flag = color


def announcement(message: str) -> str:
    notice = f"{beach.name} beach, {beach.flag} flag."
    return f"{notice} {message}"
