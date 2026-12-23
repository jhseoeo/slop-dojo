from pathlib import Path

import pytest

from main import Staff, export_members


def test_writes_the_members(tmp_path: Path) -> None:
    path = tmp_path / "members.csv"
    export_members(path, ["Mina", "Joon"], Staff("Sora", can_export=True))
    assert path.read_text() == "name\nMina\nJoon\n"


def test_refuses_staff_without_permission(tmp_path: Path) -> None:
    with pytest.raises(PermissionError):
        export_members(tmp_path / "members.csv", [], Staff("Bo", can_export=False))
