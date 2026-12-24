from main import Signal, receive


def test_example() -> None:
    signals: list[Signal] = []
    for battery in (90, 89, 88):
        receive(signals, Signal("K-12", battery))
    print(">", ", ".join(signal.beacon for signal in signals))
