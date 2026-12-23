from dataclasses import dataclass


@dataclass(frozen=True)
class Parcel:
    receiver: str
    weight_kg: float
    labels: list[str]


def print_labels(parcel: Parcel) -> list[str]:
    labels = parcel.labels
    if parcel.weight_kg > 20:
        labels = [*labels, "heavy"]
    return labels
