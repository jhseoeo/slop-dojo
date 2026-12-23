from main import Move, replay


def test_last_entry_is_the_final_stock() -> None:
    history = replay({"flour": 5}, [Move("flour", 3), Move("salt", 2)])
    assert len(history) == 2
    assert history[-1] == {"flour": 8, "salt": 2}


def test_the_given_stock_is_untouched() -> None:
    stock = {"flour": 5}
    replay(stock, [Move("flour", 3)])
    assert stock == {"flour": 5}
