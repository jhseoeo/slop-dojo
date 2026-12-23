import pytest

from main import change_free_shipping, shipping_fee, shop


def test_the_new_limit_applies(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(shop, "free_shipping_from", 50_000)  # put back afterwards
    change_free_shipping(30_000)
    assert shipping_fee(30_000) == 0
