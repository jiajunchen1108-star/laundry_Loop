# Physical washer prototype

Washer **03** connects to a tabletop drum with a Start button, a vibration motor and two sensors. Washers **01** and **02** stay simulated, so residents can use all three from the same room. To try the reservation and pickup flow in a browser, start with the [desktop or classroom demo](README.md).

[![Hardware overview showing the power branches, ESP32 motor and lamp, Raspberry Pi sensors, and wash cycle](hardware/v5/hardware-system-overview.png)](hardware/v5/hardware-system-overview.svg)

## From the Start button to pickup

| Component | What it does |
| --- | --- |
| ESP32 DevKitC V4 | Reads the front Start button and drives the 3 V vibration motor and work light together for ten seconds. |
| Raspberry Pi 5 | Detects drum vibration with a LIS3DH accelerometer and measures cloth weight through a NAU7802 and a 6012 load cell. The motor's vibration is the signal between the ESP32 and the Pi. |
| Room service | Receives sensor readings over HTTP. Residents see the resulting washer state through the Node-RED gateway. SQLite stores reservations and pickup records, and Mosquitto carries indicator messages. |

## Set up the prototype

1. With power disconnected, wire the three supply branches and check their voltages and polarity against the pin diagram before applying power. [Assembly and wiring guide](hardware/v5/POWER_AND_WIRING.md) · [Pin wiring diagram](hardware/v5/v5-wiring-schematic.png)
2. Flash the ESP32 and extract the Pi deployment ZIP on a Raspberry Pi 5 running 64-bit Raspberry Pi OS. The Pi setup requires Node.js 24 or later, Mosquitto, Python with venv and enabled I²C. [ESP32 flashing instructions](hardware/esp32/FLASHING.md) · [ESP32 image](hardware/esp32/LaundryLoop-ESP32.bin) · [Pi deployment ZIP](hardware/pi5/LaundryLoop-Pi5.zip) · [Checksums](hardware/SHA256SUMS.txt)
3. On the Pi, run `i2cdetect -y 1`. The default sensor addresses are `0x18` and `0x2A`. Follow the setup guide to install the monitor, calibrate first with an empty drum and then with a 200 g reference, and run the sensor probe. After unloading, confirm the reading returns within ±8 g of zero. Exit the probe before starting the service. [Pi setup and calibration](hardware/README.md)
4. From the extracted Pi project folder run `npm run hardware`. On a phone connected to the same network, open the LAN link printed in the terminal.

## Check one physical cycle

| Action on the assembled unit | Expected observation |
| --- | --- |
| Reserve washer 03 while empty. Load 30–200 g of dry cloth, close the drum and press Start. | The work light and motor run together for ten seconds. The app shows **Washing** when the Pi detects sustained vibration. |
| Leave the cloth in the drum after the motor stops. | As the sensors settle, the app enters **Awaiting pickup** and starts the 90-second pickup window. |
| Remove all cloth and close the drum. | Once the weight settles to zero, the washer returns to **Available** and pickup appears in the owner's history. |

Software checks exercised simulated sensor readings, room state transitions and MQTT indicators. Use the cycle above to verify wiring, motor operation, sensor mounting and calibration on your assembled unit.
