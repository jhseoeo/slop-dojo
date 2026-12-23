from main import Summary, read_donations, summarize


def test_summarizes_what_was_read() -> None:
    donations = read_donations(["Mina,3000", "Joon,5000"])
    assert summarize(donations) == Summary(total=8000, largest=5000)
