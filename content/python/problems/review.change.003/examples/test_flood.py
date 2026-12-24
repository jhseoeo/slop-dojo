from main import App


def test_example() -> None:
    app = App(["Hall", "Lake", "Bats"])
    app.start("Noa")
    print(">", ", ".join(app.lines("Noa")))
    app.tap_water("Lake")
    print(">", ", ".join(app.lines("Noa")))
