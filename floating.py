"""Read today's deduplicated usage from the dashboard's in-memory log index."""
from datetime import datetime, timedelta


class LiveUsage:
    def __init__(self, store, lock):
        self.store = store
        self.lock = lock
        self.cache = {}
        self.signatures = {}

    def __call__(self, now=None):
        now = now or datetime.now()
        midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
        start = int(midnight.timestamp() * 1000)
        end = int((midnight + timedelta(days=1)).timestamp() * 1000)
        until = min(end, int(now.timestamp() * 1000) + 1)
        with self.lock:
            self.store.refresh_trees()
            # Independent range cache keeps dashboard filters and chart bins intact.
            signatures = {key: value[0] for key, value in self.store.summaries.items()}
            for key in list(self.cache):
                if self.signatures.get(key) != signatures.get(key):
                    del self.cache[key]
            self.signatures = signatures
            bounds = (start, end, (start, end), until, start, start)
            data = self.store.overview(bounds, cache=self.cache)
            errors = self.store.errors
        inp = sum(row['inp'] for row in data['items'])
        cached = sum(row['cache'] for row in data['items'])
        output = sum(row['out'] for row in data['items'])
        latest = max(data['models'], key=lambda row: row['time'], default=None)
        return dict(tokens=inp + output, hit=cached / inp if inp else None,
                    model=latest['model'] if latest else None, errors=errors)


def compact(value):
    for scale, suffix in ((10**12, 'T'), (10**9, 'B'), (10**6, 'M'), (1000, 'K')):
        if value >= scale:
            return f'{value / scale:.1f}'.removesuffix('.0') + suffix
    return str(value)
