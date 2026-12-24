from main import App
from person import Person


def three() -> tuple[Person, Person, Person]:
    return (
        Person("555-0101", "Jung"),
        Person("555-0102", "Rosa"),
        Person("555-0103", "Theo"),
    )


def names(app: App) -> list[str]:
    return [line.split()[0] for line in app.lines()]


def test_a_note_written_after_the_call_does_not_bring_them_back() -> None:
    jung, rosa, theo = three()
    app = App([jung, rosa, theo])
    app.call(jung)
    app.write(jung, "sore knee")
    app.write(jung, "sore knee, sees a doctor on Friday")
    assert names(app) == ["Rosa", "Theo"]
    app.close()
    app.write(jung, "knee is better")
    assert app.lines() == [
        "Rosa 555-0102",
        "Theo 555-0103",
        "Jung 555-0101: knee is better",
    ]


def test_someone_away_stays_away_for_days() -> None:
    jung, rosa, theo = three()
    app = App([jung, rosa, theo])
    assert names(app) == ["Jung", "Rosa", "Theo"]
    app.write(rosa, "in hospital")
    app.tap_away(rosa)
    for _ in range(3):
        app.write(rosa, "still in hospital")
        assert "Rosa" not in names(app)
        app.call(jung)
        app.call(theo)
        assert app.lines() == []
        app.close()
    app.tap_away(rosa)
    assert names(app) == ["Rosa", "Jung", "Theo"]


def test_only_yesterday_decides_who_comes_first() -> None:
    jung, rosa, theo = three()
    app = App([jung, rosa, theo])
    app.call(jung)
    app.call(rosa)
    app.close()
    assert names(app) == ["Theo", "Jung", "Rosa"]
    app.call(theo)
    app.call(rosa)
    assert names(app) == ["Jung"]
    app.close()
    assert names(app) == ["Jung", "Rosa", "Theo"]
    app.call(jung)
    app.close()
    assert names(app) == ["Rosa", "Theo", "Jung"]
