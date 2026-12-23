from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Staff:
    name: str
    can_export: bool


def member_rows(members: list[str], staff: Staff) -> Iterator[str]:
    if not staff.can_export:
        raise PermissionError(staff.name)
    yield "name\n"
    for member in members:
        yield f"{member}\n"


def export_members(path: Path, members: list[str], staff: Staff) -> None:
    rows = member_rows(members, staff)
    with path.open("w") as file:
        file.writelines(rows)
