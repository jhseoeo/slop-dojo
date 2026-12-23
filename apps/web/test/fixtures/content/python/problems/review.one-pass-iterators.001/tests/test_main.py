from main import Donation, Summary, read_donations, summarize


def test_reads_lines() -> None:
    assert list(read_donations(["Mina,3000"])) == [Donation("Mina", 3000)]


def test_summarizes() -> None:
    donations = [Donation("Mina", 3000), Donation("Joon", 5000)]
    assert summarize(donations) == Summary(total=8000, largest=5000)
