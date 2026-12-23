from dataclasses import dataclass


@dataclass
class Signal:
    beacon: str
    battery: int


def receive(signals: list[Signal], signal: Signal) -> None:
    known = [old.beacon for old in signals]
    if signal.beacon not in known:
        signals.append(signal)
