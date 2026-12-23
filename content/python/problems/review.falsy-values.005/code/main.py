from dataclasses import dataclass, field


@dataclass
class Visit:
    name: str
    nickname: str | None = None
    stylists: list[str] = field(default_factory=list[str])


def call_text(visit: Visit) -> str:
    who = visit.nickname or visit.name
    if not visit.stylists:
        return f"{who}, please come in"
    return f"{who}, {visit.stylists[0]} is ready"
