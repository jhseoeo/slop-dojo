from main import App
from person import Person


def test_people_left_to_call() -> None:
    jung = Person("555-0101", "Jung")
    rosa = Person("555-0102", "Rosa")
    app = App([jung, rosa])
    app.call(jung)
    assert app.lines() == ["Rosa 555-0102"]
    app.close()
    app.write(jung, "sore knee")
    assert app.lines() == ["Rosa 555-0102", "Jung 555-0101: sore knee"]


def test_someone_away_is_not_on_the_screen() -> None:
    jung = Person("555-0101", "Jung")
    rosa = Person("555-0102", "Rosa")
    app = App([jung, rosa])
    app.tap_away(jung)
    assert app.lines() == ["Rosa 555-0102"]
    app.tap_away(jung)
    assert app.lines() == ["Jung 555-0101", "Rosa 555-0102"]
