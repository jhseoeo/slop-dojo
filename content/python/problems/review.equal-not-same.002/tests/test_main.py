from main import Signal, receive


def test_two_hikers() -> None:
    signals: list[Signal] = []
    receive(signals, Signal("K-12", 90))
    receive(signals, Signal("K-40", 71))
    assert [signal.beacon for signal in signals] == ["K-12", "K-40"]


def test_the_same_signal_again() -> None:
    signals: list[Signal] = []
    receive(signals, Signal("K-12", 90))
    receive(signals, Signal("K-12", 90))
    assert [signal.beacon for signal in signals] == ["K-12"]
