"""Publish cycle transitions in order and coalesce pending sensor heartbeats."""
import json
import sys
import time
from collections import deque
from threading import Condition, Thread
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


class Backend:
    def __init__(self, port, washer):
        self.url = f"http://127.0.0.1:{port}/internal/washer-telemetry/{washer}"

    def request(self, report=None):
        payload = None if report is None else json.dumps(report).encode()
        request = Request(self.url, data=payload, headers={
            "Content-Type": "application/json", "X-Laundry-Mark6-Control": "pi5",
        })
        try:
            with urlopen(request, timeout=2) as response:
                if report is None:
                    return json.load(response)["lastReport"]
        except HTTPError as error:
            if error.code < 500:
                message = error.read().decode(errors="replace")
                raise RuntimeError(f"Laundry Loop rejected the device report (HTTP {error.code}): {message}") from error
            raise


class Publisher:
    def __init__(self, backend):
        self.backend = backend
        self.pending = deque()
        self.changed = Condition()
        self.error = None
        Thread(target=self.publish, daemon=True).start()

    def submit(self, report, transition):
        with self.changed:
            if not transition and self.pending and not self.pending[-1][1]:
                self.pending.pop()
            self.pending.append((report, transition))
            self.changed.notify()

    def publish(self):
        while True:
            with self.changed:
                self.changed.wait_for(lambda: self.pending)
                report, transition = self.pending.popleft()
            while True:
                try:
                    self.backend.request(report)
                    if transition:
                        print(f"{report['phase']} · load={report['loadWeightGrams']} g", flush=True)
                    break
                except (URLError, TimeoutError, OSError) as error:
                    print(f"Waiting for Laundry Loop: {error}", file=sys.stderr, flush=True)
                    time.sleep(2)
                except RuntimeError as error:
                    self.error = error
                    return
