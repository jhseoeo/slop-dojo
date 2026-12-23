from dataclasses import dataclass


@dataclass
class Signal:
    beacon: str
    battery: int


def receive(signals: list[Signal], signal: Signal) -> None:
    if signal not in signals:
        signals.append(signal)
