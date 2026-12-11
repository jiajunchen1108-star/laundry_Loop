#!/usr/bin/env python3
"""Calibrate and monitor washer vibration and load on the Raspberry Pi."""

import argparse
import fcntl
import json
import math
import os
import statistics
from pathlib import Path
from urllib.error import URLError

from pi5_monitor.detector import CycleDetector
from pi5_monitor.reporter import Backend, Publisher
from pi5_monitor.sensors import Accelerometer, calibrate, open_scale, sample_window

RUNTIME = Path(__file__).resolve().parents[2] / ".runtime"


def monitor(accelerometer, scale, args):
    calibration = json.loads(args.calibration.read_text())
    zero, slope = calibration["zero"], calibration["counts_per_gram"]
    if not math.isfinite(zero) or not math.isfinite(slope) or not slope:
        raise RuntimeError("Invalid calibration. Run calibrate again.")
    if args.command == "run":
        backend = Backend(args.port, args.washer)
        detector = CycleDetector(args.start_mg, args.stop_mg, backend.request())
        publisher = Publisher(backend)
        print(f"Pi 5 sensors ready for washer {args.washer}.", flush=True)
    while True:
        began_at, observed_at, rms, weights = sample_window(accelerometer, scale, zero, slope)
        if args.command == "probe" or args.debug:
            print(f"{rms:6.1f} mg   net weight: {statistics.median(weights):7.2f} g", flush=True)
        if args.command == "run":
            if publisher.error:
                raise publisher.error
            result = detector.observe(began_at, observed_at, rms, weights)
            if result:
                publisher.submit(*result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("calibrate", "probe", "run"))
    parser.add_argument("--calibration", type=Path,
                        default=os.getenv("LAUNDRY_PI_CALIBRATION") or RUNTIME / "pi5-calibration.json")
    parser.add_argument("--reference-grams", type=float, default=200)
    parser.add_argument("--address", type=lambda value: int(value, 0), choices=(0x18, 0x19),
                        default=os.getenv("LAUNDRY_PI_LIS3DH_ADDRESS", "0x18"))
    parser.add_argument("--washer", choices=("01", "02", "03"), default=os.getenv("LAUNDRY_HARDWARE_WASHER", "03"))
    parser.add_argument("--port", type=int, default=os.getenv("LAUNDRY_TEST_PORT", "8096"))
    parser.add_argument("--start-mg", type=float, default=os.getenv("LAUNDRY_PI_START_MG", "45"))
    parser.add_argument("--stop-mg", type=float, default=os.getenv("LAUNDRY_PI_STOP_MG", "20"))
    parser.add_argument("--debug", action="store_true")
    args = parser.parse_args()
    if (not 0 < args.reference_grams <= 500 or not 0 < args.stop_mg < args.start_mg < math.inf
            or not 0 < args.port <= 65535 or args.address not in (0x18, 0x19)
            or args.washer not in ("01", "02", "03")):
        parser.error("Check the reference weight, vibration thresholds, port, I²C address and washer ID.")

    try:
        RUNTIME.mkdir(parents=True, exist_ok=True)
        with (RUNTIME / "pi5-i2c.lock").open("a") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as error:
                raise RuntimeError("The Pi 5 sensors are already in use. Stop the other monitor first.") from error
            if args.command == "calibrate":
                calibrate(open_scale(), args.calibration, args.reference_grams)
            else:
                from smbus2 import SMBus

                with SMBus(1) as bus:
                    monitor(Accelerometer(bus, args.address), open_scale(), args)
    except KeyboardInterrupt:
        return
    except (EOFError, ImportError, OSError, URLError, ValueError, RuntimeError, KeyError, TypeError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
