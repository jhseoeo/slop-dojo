from dataclasses import dataclass


@dataclass
class Shop:
    free_shipping_from: int = 50_000


shop = Shop()


def shipping_fee(total: int) -> int:
    return 0 if total >= shop.free_shipping_from else 3_000


def change_free_shipping(amount: int) -> None:
    shop.free_shipping_from = amount
