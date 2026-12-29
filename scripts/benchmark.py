"""Time store scans and API serialization with synthetic logs only.

Run python -B scripts/benchmark.py. No server or real Codex home is used.
"""
import json
import statistics
import sys
import tempfile
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from monitor import Store


def record(n):
    return (json.dumps(dict(type="token_usage_record", timestamp="2026-01-01T00:00:00Z",
                            payload=dict(response_id=f"response-{n}", model="sample",
                                         usage=dict(input_tokens=10000, cached_input_tokens=9000,
                                                    output_tokens=100)))) + "\n").encode()


def benchmark(home, sessions=100, requests=2000, repeats=9):
    folder = home / "sessions/2026/01/01"
    folder.mkdir(parents=True)
    block = b"".join(record(n) for n in range(requests))
    for i in range(sessions):
        key = f"00000000-0000-4000-8000-{i:012d}"
        path = folder / f"rollout-{key}.jsonl"
        path.write_bytes(block)
    store = Store(home)

    def poll(expected):
        store.last = 0  # exercise the scan even within the 1.5 s throttle
        start = time.perf_counter()
        data = store.report(key)
        body = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
        elapsed = (time.perf_counter() - start) * 1000
        assert len(data["sessions"]) == sessions and len(data["rows"]) == expected
        assert sum(s["count"] for s in data["sessions"]) == requests * (sessions - 1) + expected
        return elapsed, len(body)

    cold, size = poll(requests)
    idle = [poll(requests)[0] for _ in range(repeats)]
    appended = []
    for i in range(repeats):
        with path.open("ab") as stream:
            stream.write(record(requests + i))
        appended.append(poll(requests + i + 1)[0])
    print(f"{sessions} files, {sessions * requests:,} records, {size:,} bytes per initial response")
    print(f"First report {cold:.1f} ms, median of {repeats} polls in ms "
          f"(unchanged {statistics.median(idle):.2f}, +1 record {statistics.median(appended):.2f})")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        benchmark(Path(temp))
