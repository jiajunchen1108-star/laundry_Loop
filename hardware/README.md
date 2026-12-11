# Physical Washer Hardware Guide

This guide covers the **V5 single-washer prototype**. Pressing the front-panel button on the ESP32 DevKitC V4 drives the vibration motor and work light for 10 seconds. A Raspberry Pi 5 samples two I²C sensors and hosts the Laundry Loop HTTP service, Node-RED and Mosquitto. Web browsers, the iPhone app and MQTT indicators all read from the same room state.

[ESP32 flashing guide](esp32/FLASHING.md) · [Raspberry Pi 5 deployment archive](pi5/LaundryLoop-Pi5.zip) · [SHA-256 checksums](SHA256SUMS.txt)

## Hardware system overview

[![Hardware system overview showing the battery branches, controller and sensor connections, parts list and wash cycle](v5/hardware-system-overview.png)](v5/hardware-system-overview.svg)

Open the [full-size overview](v5/hardware-system-overview.svg) to read the parts list and follow a wash from the Start button to pickup. Use the [pin wiring diagram](v5/v5-wiring-schematic.png) to identify the power terminals, ESP32 pins and Raspberry Pi header pins.

## 1. Power-off wiring and firmware flashing

| Component | V5 wiring |
| --- | --- |
| Front-panel momentary button | ESP32 `GPIO32` and `GND` (firmware enables the internal pull-up). |
| Front-panel work LED | ESP32 `GPIO25` through `330 Ω` to LED anode; cathode to `GND`. |
| 3 V vibration motor | ESP32 `GPIO23` through `100 Ω` to AO3400A gate, with `10 kΩ` pull-down to `GND`. Motor `+` to `3.0 V`; motor `−` to MOSFET drain; source to `GND`. Flyback diode `SS14` across motor terminals (cathode band toward `+`). |
| LIS3DH & NAU7802 sensors | Wired in parallel to Pi 5 physical pins `1`, `3`, `5`, `6` (`3.3 V`, `SDA`, `SCL`, `GND`). Default I²C addresses: LIS3DH at `0x18`, NAU7802 at `0x2A`. |
| Lijing 6012 4-wire load cell | Red, black, green, white to NAU7802 `E+`, `E−`, `A+`, `A−` respectively. Verify wire colors against the load-cell label and PCB silkscreen. |
| Power distribution | E326S battery pack split into three branches sharing a common ground: C30D SE powering the Pi 5 (`5 V` USB-C), buck converter 1 set to `5.0 V` for the ESP32, and buck converter 2 set to `3.0 V` for the motor. |

Before applying power, check the mounting clearances, supply voltages and polarity in the [assembly and wiring guide](v5/POWER_AND_WIRING.md).

Flash the prebuilt ESP32 image directly or compile from source in Arduino IDE using **ESP32 Dev Module**. A single button press turns on the work LED and vibration motor together for 10 seconds. Mechanical vibration couples the start state from the ESP32 to the Pi 5 accelerometer without a direct logic wire. See [ESP32 firmware flashing](esp32/FLASHING.md).

## 2. Raspberry Pi setup and empty-drum calibration

Unpack the Pi 5 deployment archive into the Pi user's home directory (or copy the project folder; `.runtime/`, `iOS/` and `native/` are not required on the Pi, while `web/`, `public/`, `data/`, `shared/`, `server/`, `nodered/`, `scripts/`, `hardware/` and root entry files must remain intact).

Run the service as a standard user with I²C access on 64-bit Raspberry Pi OS with Node.js 24 or later. Ensure the system clock is synchronized before starting. Internet access is required on first run to install Python dependencies and fetch Node-RED. Even if a system Mosquitto service is installed, the launcher starts its own broker on loopback port **18886**.

```sh
sudo apt install i2c-tools python3-venv mosquitto mosquitto-clients
sudo raspi-config
```

Enable I²C under **Interface Options → I2C**. After rebooting, confirm that both **`18`** and **`2a`** appear on bus 1 (if the LIS3DH address pin is pulled high, **`19`** appears instead—set `LAUNDRY_PI_LIS3DH_ADDRESS=0x19`). [Raspberry Pi I²C documentation](https://www.raspberrypi.com/documentation/computers/configuration.html#enable-or-disable-i2c)

```sh
node --version
i2cdetect -y 1
python3 -m venv .runtime/pi5-venv
.runtime/pi5-venv/bin/pip install -r hardware/pi5/requirements.txt
.runtime/pi5-venv/bin/python hardware/pi5/monitor.py calibrate --reference-grams 200
.runtime/pi5-venv/bin/python hardware/pi5/monitor.py probe
```

Follow the prompts during `calibrate`: close the empty drum with the motor off, press Enter, then place a 200 g reference weight inside, close the door and press Enter again. Calibration parameters are written atomically to `.runtime/pi5-calibration.json`. Use `probe` to check repeatability with 50 g and 200 g loads and confirm that unloading returns cleanly within **±8 g** of zero. Observe RMS vibration while the motor runs and after it stops; default thresholds (**45 mg** start, **20 mg** stop) can be tuned via `LAUNDRY_PI_START_MG` and `LAUNDRY_PI_STOP_MG`. Exit `probe` before starting the live hardware service.

To persist custom washer binding, I²C address or vibration thresholds, copy the environment template and source it before running `probe` or `npm run hardware`: [Pi 5 environment template](pi5/pi5.env.example)

```sh
cp hardware/pi5/pi5.env.example .runtime/pi5.env
. .runtime/pi5.env
```

## 3. Running the physical room

```sh
npm run hardware
```

- **Resident clients.** Open the LAN phone link printed by the launcher, or enter it under **Pickup reminders → Live connection** in the iPhone app while connected to the same network as the Pi.
- **Graceful fallback without sensors.** On macOS or when I²C / calibration is absent, the physical washer reports offline while the website, Node-RED, MQTT and simulated washers (`01` and `02`) remain operational. Open `/qr` on the host to display the QR code.
- **Operating a physical cycle.** Confirm washer `03` shows **Available**, reserve it in the app or browser, place 30–200 g of dry cloth in the drum, close the door and press the physical Start button. After the cycle finishes, remove all cloth and wait for the weight reading to settle—pickup and reliability points are recorded automatically. Reserve before starting so the wash is attributed to your signed-in account.
- **Local inspection.** Open `http://127.0.0.1:1886/` on the Pi or subscribe to MQTT indicators; a normal cycle publishes `READY → WASHING → PICKUP → READY`. If no valid sensor telemetry arrives within 45 seconds, the washer is marked offline and its indicator becomes `DARK`.

```sh
mosquitto_sub -h 127.0.0.1 -p 18886 -q 2 -v -t 'laundry/mark6/washer/03/indicator'
```

Washer **03** is the default physical unit. Use `LAUNDRY_HARDWARE_WASHER=01 npm run hardware` to bind washer `01` instead. Each physical binding uses a dedicated SQLite file (`.runtime/hardware-<id>.sqlite`), while unbound washers remain simulated. If sensor reporting pauses temporarily, clients retain the last confirmed state and resume tracking once telemetry returns.

Press `Ctrl+C` in the `npm run hardware` terminal before recalibrating or shutting down, and wait for HTTP, Node-RED, Mosquitto and the Pi monitor process to exit cleanly.

## Telemetry endpoint

The Pi monitor communicates with the loopback endpoint `http://127.0.0.1:8096/internal/washer-telemetry/03` using the header `X-Laundry-Mark6-Control: pi5`. Browser requests and non-loopback clients are rejected with `403`. `LAUNDRY_TEST_PORT` overrides the port. The ESP32 runs standalone, with the work LED indicating active motor power.

| Method | Behavior |
| --- | --- |
| `GET` | Returns `{ washerId, lastReport }` so a restarted monitor process can resume an active cycle with its existing `cycleId`. |
| `POST` | Accepts a JSON telemetry report and responds with `204`. Retrying an identical latest report is idempotent. |

Each `POST` body includes `phase` (`idle`, `washing` or `finished`), Unix millisecond `observedAt`, and `loadWeightGrams` (non-negative integer or `null`). `washing` and `finished` reports include a consistent `cycleId` and `startedAt`, plus optional `estimatedEndAt` and `cycleKey`. `finished` reports require `finishedAt`, and collection is confirmed by reporting `finished` with **`0` g** under the same `cycleId` before returning to `idle`. The detector requires three consecutive 0.25-second windows to confirm vibration onset, settling and empty-drum pickup. Heartbeats are sent every ~4 seconds while transitions are published immediately in order.

## Hardware acceptance checklist

| Step | Expected outcome |
| --- | --- |
| Empty drum at rest, then reserve in the app | Status changes from `Available` to `Checked in`; motor waits for the physical button. |
| Load cloth, close door, press Start once | Work LED and motor run together for 10 s; web and app switch to `Washing`. |
| Motor stops with cloth still inside | Enters 90 s `Awaiting pickup` window with net weight `> 0 g`. |
| Remove all cloth and close door | Weight settles to `0 g`, washer returns to `Available`, and pickup is recorded on the owner's account. |
| Stop sensor telemetry | Washer marks offline after ~45 s and returns online once sampling resumes. |
