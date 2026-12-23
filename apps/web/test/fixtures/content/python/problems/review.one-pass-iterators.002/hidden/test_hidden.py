from pathlib import Path

import pytest

from main import Staff, export_members


def test_a_refused_export_keeps_the_old_file(tmp_path: Path) -> None:
    path = tmp_path / "members.csv"
    path.write_text("name\nMina\n")
    with pytest.raises(PermissionError):
        export_members(path, ["Joon"], Staff("Bo", can_export=False))
    assert path.read_text() == "name\nMina\n"
