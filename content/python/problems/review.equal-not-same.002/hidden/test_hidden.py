from main import Signal, receive


def test_the_battery_runs_down() -> None:
    signals: list[Signal] = []
    for battery in (90, 89, 88):
        receive(signals, Signal("K-12", battery))
    assert [signal.beacon for signal in signals] == ["K-12"]


def test_two_hikers_with_the_same_battery() -> None:
    signals: list[Signal] = []
    receive(signals, Signal("K-12", 90))
    receive(signals, Signal("K-40", 90))
    assert [signal.beacon for signal in signals] == ["K-12", "K-40"]
