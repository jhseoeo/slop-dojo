def staff_sheet(songs: list[str], encore: list[str]) -> str:
    title = "staff only"
    title += f": {len(encore)} encore"
    songs = songs + encore
    return title + "\n" + "\n".join(songs)
