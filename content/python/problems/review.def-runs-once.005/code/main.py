import time

STARTED = time.time()


def minutes_left(limit: int = 60) -> int:
    passed = int(time.time() - STARTED) // 60
    return max(0, limit - passed)
