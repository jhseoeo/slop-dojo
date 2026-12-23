from main import Move, replay


def test_each_entry_is_the_stock_at_that_time() -> None:
    history = replay({"flour": 5}, [Move("flour", 3), Move("flour", -6)])
    assert history == [{"flour": 8}, {"flour": 2}]
