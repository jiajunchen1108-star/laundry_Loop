"""LIS3DH and NAU7802 measurement and calibration."""
import json
import math
import os
import statistics
import struct
import tempfile
import time

WINDOW_SECONDS = 0.25


def now_ms():
    return time.time_ns() // 1_000_000


class Accelerometer:
    def __init__(self, bus, address):
        self.bus = bus
        self.address = address
        if bus.read_byte_data(address, 0x0F) != 0x33:
            raise RuntimeError("LIS3DH WHO_AM_I check failed")
        bus.write_byte_data(address, 0x23, 0x88)
        bus.write_byte_data(address, 0x20, 0x77)

    def read_mg(self):
        data = self.bus.read_i2c_block_data(self.address, 0x28 | 0x80, 6)
        return tuple(axis >> 4 for axis in struct.unpack("<hhh", bytes(data)))


def open_scale():
    from qwiic_nau7802 import QwiicNAU7802

    scale = QwiicNAU7802()
    if not scale.is_connected() or not scale.begin():
        raise RuntimeError("NAU7802 at 0x2A did not initialize")
    return scale


def read_raw(scale):
    raw = scale.get_reading()
    if not -(1 << 23) < raw < (1 << 23) - 1:
        raise RuntimeError("NAU7802 saturated. Check bridge wiring and the drum load.")
    return raw


def calibration_samples(scale):
    samples = []
    deadline = time.monotonic() + 6
    while len(samples) < 24 and time.monotonic() < deadline:
        if scale.available():
            samples.append(read_raw(scale))
        else:
            time.sleep(0.004)
    if len(samples) != 24:
        raise RuntimeError("Timed out waiting for NAU7802 samples")
    return statistics.median(samples)


def calibrate(scale, destination, reference_grams):
    input("Keep the motor off and close the empty drum. Press Enter when it is still. ")
    zero = calibration_samples(scale)
    input(f"Place {reference_grams:g} g in the drum and close it. Press Enter when it is still. ")
    span = calibration_samples(scale) - zero
    if abs(span) < 100:
        raise RuntimeError("Calibration change too small. Check load-cell wiring and load path.")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", dir=destination.parent, delete=False) as output:
        json.dump({"zero": zero, "counts_per_gram": span / reference_grams}, output)
    os.replace(output.name, destination)
    print(f"Saved {destination}")


def sample_window(accelerometer, scale, zero, slope):
    samples, weights = [], []
    started = now_ms()
    end = time.monotonic() + WINDOW_SECONDS
    while time.monotonic() < end:
        samples.append(accelerometer.read_mg())
        if scale.available():
            weights.append((read_raw(scale) - zero) / slope)
        time.sleep(0.004)
    if len(samples) < 12 or len(weights) < 2:
        raise RuntimeError("Sensor sampling interrupted")
    rms = math.sqrt(sum(statistics.pvariance(axis) for axis in zip(*samples)))
    return started, now_ms(), rms, weights
