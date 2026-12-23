from dataclasses import dataclass, field


def stamp() -> str:
    print("stamp")
    return "ok"


@dataclass
class Page:
    first: str = stamp()
    second: str = field(default_factory=stamp)


print("ready")
Page()
Page()
