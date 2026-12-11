# Laundry Loop

A dorm resident carries a basket downstairs. The washer has stopped spinning, but someone else’s clothes are still inside. The person upstairs needs to know when to collect them. The person standing at the washer needs to know when they can load it. **Laundry Loop treats the end of a wash and the moment the washer becomes available as two separate events.**

This student project connects a shared laundry-room interface to a tabletop washer prototype. A resident can check the room before leaving, reserve a washer, follow their own cycle, and see their pickup recorded. You can try the whole resident workflow on one computer, share it with a class by QR code, or connect it to the Raspberry Pi and ESP32 hardware.

[Original submission ZIP](Group10_LaundryLoop_Code.zip) · [Full project guide](PROJECT_GUIDE.md) · [Washer hardware](HARDWARE.md)

[Resident workflow](#follow-one-load) · [Desktop setup](#get-the-project-and-run-it-locally) · [Windows guide](WINDOWS.md) · [Classroom walkthrough](#demonstrate-the-shared-room-with-two-residents) · [System architecture](#how-a-reservation-reaches-another-phone) · [Prototype setup](#connect-the-tabletop-washer) · [Verification](#verify-the-software-and-the-assembled-unit)

## The design brief

The original design exercise followed one washer and two residents through a handoff. How could the first resident tell that their laundry was ready, and how could the second tell that the drum was empty before making the trip? That question shaped three decisions in the prototype.

| Resident’s question | Design decision |
| --- | --- |
| Can I use a machine if I go downstairs now? | **Laundry room** shows three numbered washers. A short reservation holds an available machine while the resident walks to it. |
| When do I need to go back? | **My laundry** follows each of the resident’s machines separately. At the end of a cycle, an in-app reminder shows the pickup deadline. |
| Has the last person actually collected their clothes? | A finished cycle stays in **Awaiting pickup**. In the physical prototype, sustained vibration detects washing and a stable weight reading after unloading confirms pickup. |

The room view is shared. A resident’s wash history, pickup times and reliability score belong to their signed-in account. A second resident can see that washer 03 is reserved without seeing the owner’s private records. Use the [navigation map (PDF)](Laundry%20Loop%20-%20Navigation%20Map.pdf) for the whole journey, or explore the screen flow in [English](native/public/mobile-svg/en/01-room.svg) or [Chinese](native/public/mobile-svg/zh/01-room.svg).

## Follow one load

| Stage | What the resident does | What everyone sees |
| --- | --- | --- |
| 1. Find and reserve | Select **Use washer** on an available machine, sign in and choose **Confirm reservation**. The live service checks that the machine is online, empty and available. | The owner sees their reservation. Other residents see the washer as reserved. |
| 2. Start washing | Start before the five-minute reservation expires. The desktop demo starts a reserved washer automatically. In the classroom a presenter triggers it, and on the prototype the resident presses the physical Start button. | The washer enters **Washing**. The owner can follow the countdown in **My laundry** or open its detail page. |
| 3. Return for pickup | When the cycle ends, check the in-app reminder and collect the load. The shared demo gives the resident 90 seconds to collect after its ten-second wash. | **Awaiting pickup** remains visible while the clothes are inside, including after the deadline. |
| 4. Release the washer | In the shared simulation, the owner selects **I've collected my laundry**. On the physical unit, the resident removes the cloth and waits for the tared weight to settle. | The machine returns to **Available**. The completed wash appears in the owner’s **History**. |

A resident can cancel their own reservation before washing starts. An unused reservation expires after five minutes without a pickup penalty. For completed cycles, reliability starts at 80 points, gains two for an on-time pickup and loses three for an overdue pickup. Collecting late settles the same record, so the delay is counted once. Crossing from 60 points or above to below 60 pauses new reservations for 72 hours. Existing loads can still be collected during that pause. [Scoring rules](shared/pickupScore.js)

## Get the project and run it locally

Clone the repository to work with the source.

```sh
git clone https://github.com/jiajunchen1108-star/laundry_Loop.git
cd laundry_Loop
```

Alternatively, download and extract the [submission ZIP](Group10_LaundryLoop_Code.zip), then open a terminal in the extracted `Group10_LaundryLoop_Code` folder. Both locations support the commands below.

**Host tools.** Install Node.js 24 or later with npm and add the Mosquitto broker to your PATH. The first launch uses the internet to fetch Node-RED; the Expo classroom build also downloads its dependencies. [Node.js downloads](https://nodejs.org/en/download) · [Mosquitto downloads](https://mosquitto.org/download/)

**Windows 10/11.** In PowerShell, check `node.exe --version`, `npm.cmd --version` and `Get-Command mosquitto.exe`. Choose **Desktop** in the Windows launch instructions. When `/state` returns three washers, open `http://127.0.0.1:8096/`. The same guide covers classroom QR setup, gateway tests and USB flashing. [Start the room on Windows](WINDOWS.md#start-the-room)

**Standard launcher.** With a Unix build of Node.js, run the command below and wait for **Laundry Loop ready**. Open the same local address.

```sh
npm start
```

On either host, select **EN** in the header for English. Reserve an available washer, watch the cycle in **My laundry**, then check **History** after pickup. Stop the running services before switching modes.

## Demonstrate the shared room with two residents

This walkthrough makes the handoff visible to an audience. Use a computer and a phone on the same Wi-Fi network or hotspot, or use two independent browser sessions on the computer.

1. **Start the classroom.** On Windows, follow [Prepare a classroom QR demo](WINDOWS.md#prepare-a-classroom-qr-demo) and select the **Classroom QR** launch flags. With the standard launcher, run the commands below from the project root.

   ```sh
   npm --prefix native ci
   npm run classroom
   ```

2. **Join the room.** Once the shared room is ready, scan the terminal QR code with the phone’s camera and open it in the browser. To project the QR code, open `http://127.0.0.1:8096/qr` on the host. The classroom page and its HTTP API use the same address.
3. **Reserve washer 03.** In a fresh room, use `test1` with the local demo password `laundry-test-only`. Confirm the reservation. Open a private browser window and sign in as `test2` with the same password. Both screens show 03 as reserved, and only `test1` can cancel it. To try first-time enrollment, choose **Join as a new resident** and save the credentials shown on the first visit.
4. **Trigger a cycle.** Within the five-minute reservation window, open the Node-RED editor at `http://127.0.0.1:1886/` on the host. In **Laundry Loop · Washer Controls**, click the inject button beside **Start wash · 10 s** for washer 03. Both residents should see **Washing**, then **Awaiting pickup**.
5. **Collect and compare.** As `test1`, choose **I've collected my laundry** in **My laundry** or the washer details. Check that 03 is available again on both devices. Only `test1` gets the completed record. On a fresh account, one on-time pickup takes the score from 80 to 82.
6. **Stop the demo.** Press `Ctrl+C` in the launcher terminal, or in each of the three Windows service windows. Restarting the ordinary live demo reuses the accounts and records in `.runtime/laundry.sqlite`.

## Choose a client

| Client | How to run it | Where its state comes from |
| --- | --- | --- |
| Desktop web | [Windows desktop mode](WINDOWS.md#start-the-room) or `npm start` with the standard launcher | Local live service with simulated washers. |
| Phone browser | [Windows phone mode](WINDOWS.md#start-the-room) or `npm run phone` with the standard launcher. Open the printed LAN link. | The host’s shared room. The phone entry supports first-time account enrollment. |
| Classroom QR website | [Windows classroom mode](WINDOWS.md#prepare-a-classroom-qr-demo) or `npm run classroom` with the standard launcher after installing the native dependencies | Shared resident accounts and reservations. The presenter controls the simulated start. |
| Standalone Expo / React Native | At the project root, use `npm run native` for the browser preview or `npm --prefix native run phone` for Expo Go with SDK 57 | A fresh install starts in local simulation. Configure a resident URL to join the live room; the sample and public-status options are also documented. [Expo setup](native/README.md) |
| Native iPhone app | Open `iOS/LaundryLoop.xcodeproj` in Xcode (requires macOS), select **LaundryLoop** and an iPhone simulator, then choose **Product → Run** | Starts in an offline demo that persists local records. To connect, tap the bell, choose **Pickup reminders → Live connection**, then enter the host address. Use `http://127.0.0.1:8096` on the simulator and the host’s printed LAN address on a physical iPhone. [iPhone setup](iOS/README.md) |

The shared classroom uses a ten-second wash and a 90-second pickup window. In the standalone Expo simulation, the standard and quick programs run for 40 and 20 minutes respectively. Its accelerated ten-second demo uses a 15-second pickup window. Select the mode that matches the walkthrough you want to demonstrate.

## How a reservation reaches another phone

[![Data flow across resident clients, the HTTP service, Node-RED, SQLite and device interfaces](docs/laundry-data-flow.svg)](ARCHITECTURE.md)

1. A resident sends a booking request to the same HTTP origin that served their page. The Node-RED **Resident Gateway** forwards it to the Node.js backend, which checks the session and current washer state and writes the reservation to SQLite.
2. The server sends a room-change notice over server-sent events. Each connected browser then reads its own fresh snapshot. The shared washer status changes on both phones; the signed-in session determines which actions and history each resident sees.
3. Simulated device events can arrive through Node-RED’s HTTP endpoint or the local Mosquitto broker. Both routes feed the washer state used by the resident clients. MQTT indicator messages follow the cycle through `READY → WASHING → PICKUP → READY`.
4. The physical monitor reports measured vibration and weight over loopback HTTP. The backend associates a detected start with the reserved washer, records the finish, and closes the session after pickup. For the default physical washer, the database is `.runtime/hardware-03.sqlite`.

The default resident HTTP port is `8096`. The host-local Node-RED editor uses `1886`, and Mosquitto uses `18886`. For example requests, MQTT topics and response fields, see the [architecture guide](ARCHITECTURE.md), [device interface guide](nodered/README.md) and [data contract](data/DATA_CONTRACT.md).

## Connect the tabletop washer

In hardware mode, washer **03** represents the physical prototype. Washers **01** and **02** remain simulated, so a class can still try simultaneous bookings. The hardware splits the job between two boards. The ESP32 starts the motor and work light when a person presses Start. The Raspberry Pi independently observes vibration and weight to determine what happened in the drum.

[![Hardware system overview with power branches, controllers, sensors and the wash-to-pickup sequence](hardware/v5/hardware-system-overview.png)](hardware/v5/hardware-system-overview.svg)

1. **Wire and flash.** With power disconnected, follow the [pin wiring diagram](hardware/v5/v5-wiring-schematic.png) and [assembly guide](hardware/v5/POWER_AND_WIRING.md). The three branches supply the Pi through the C30D SE, the ESP32 at 5.0 V and the motor at 3.0 V. Check voltages and polarity before connecting loads. Disconnect the ESP32’s external 5 V supply before attaching USB to flash the [merged firmware](hardware/esp32/LaundryLoop-ESP32.bin). For board selection, offset and commands, see the [flashing guide](hardware/esp32/FLASHING.md) or the [Windows COM-port walkthrough](WINDOWS.md#use-the-pc-to-prepare-the-hardware).
2. **Prepare the Pi.** Copy the [standalone Pi deployment ZIP](hardware/pi5/LaundryLoop-Pi5.zip) onto a Raspberry Pi 5 running 64-bit Raspberry Pi OS. Unpack it and enter the `LaundryLoop-Pi5` directory. Install Node.js 24+ with npm, plus the packages below. Enable **Interface Options → I2C** in `sudo raspi-config`, reboot, and return to the project directory.

   ```sh
   sudo apt install i2c-tools python3-venv mosquitto mosquitto-clients
   i2cdetect -y 1
   ```

   The LIS3DH accelerometer and NAU7802 load-cell converter normally appear at `18` and `2a`. For the alternate LIS3DH address `19`, use the setting in the [Pi setup guide](hardware/README.md).
3. **Calibrate and probe.** With the motor off, establish the first point with the drum closed and empty. For the second point, add a known 200 g mass and close the drum again. Remove the mass, check repeatability with 50 g and 200 g loads, and confirm unloading returns within ±8 g of zero.

   ```sh
   python3 -m venv .runtime/pi5-venv
   .runtime/pi5-venv/bin/pip install -r hardware/pi5/requirements.txt
   .runtime/pi5-venv/bin/python hardware/pi5/monitor.py calibrate --reference-grams 200
   .runtime/pi5-venv/bin/python hardware/pi5/monitor.py probe
   ```

4. **Run one physical cycle.** Exit the probe with `Ctrl+C`, run `npm run hardware` on the Pi, and join the printed LAN address from a phone. Reserve 03, load 30–200 g of dry cloth, close the drum and press Start. The ESP32 drives the motor and LED for ten seconds. By default, three consecutive 0.25-second windows at or above 45 mg of vibration mark the start. Three quiet windows at or below 20 mg and a stable weight mark the finish. The load can still be inside the drum at this point. After unloading, a stable reading within ±8 g of zero confirms pickup. Check the owner’s history and the second resident’s room view. [Hardware walkthrough and acceptance checklist](HARDWARE.md)

## Verify the software and the assembled unit

| Area | What has been checked |
| --- | --- |
| Desktop and shared classroom | Desktop and 320 px browser layouts, six independent resident sessions, booking conflicts, owner-only pickup and history, and recovery after a Node-RED restart. A running Mosquitto broker carried the simulated wash and pickup indicators. |
| Expo and native iPhone | Expo Web, iOS and Android bundles exported. Standalone and classroom browser workflows ran in a touch viewport. All five native iPhone UI tests passed on an iPhone 17 simulator, including live/offline switching, rotation, two-washer pickup, scoring and persistence after relaunch. |
| Pi and ESP32 | The deployment package’s calibration, probe and monitor commands ran with simulated sensor readings through HTTP, SQLite and MQTT. The ESP32 source compiled, and the published firmware matched the original release image. |
| Assembled hardware | Physical acceptance remains open. Verify the ten-second motor and LED run, vibration detection, return to empty after unloading, and the resulting pickup record on the assembled unit. |

On Windows, follow the [PowerShell software checks](WINDOWS.md#run-the-software-checks), including the Node-RED entry point for the six-resident test. With the standard launcher, run these commands from the project root.

```sh
npm --prefix native run verify
npm --prefix native ci
npm --prefix native run build:web
npm --prefix native run verify -- --gateway
```

For the iPhone suite, start the desktop service and choose **Product → Test** in Xcode with an iPhone simulator selected. The live-connection case uses the service on port `8096`. If your phone cannot reach the room, use the host’s LAN address and check that both devices share the same network. If only Node-RED stops, the resident page stays open and reports paused updates until the gateway returns. If the Pi has no working I²C bus or calibration, washer 03 reports offline while the simulated washers are available. [Deployment and recovery notes](PROJECT_GUIDE.md)

## Find the implementation and submission files

| What you want to inspect | Where to start |
| --- | --- |
| Resident screens, navigation and appearance | [Shared web interface](web/), [React Native screens](native/src/screens/), [iPhone project](iOS/) |
| Booking rules, pickup timing and persistent records | [Shared rules](shared/), [server and database](server/), [API fields](data/DATA_CONTRACT.md) |
| Classroom controls and device traffic | [Node-RED flows](nodered/laundry-loop-flows.json), [service launcher](scripts/start.cjs) |
| Sensor processing and motor control | [Pi monitor](hardware/pi5/monitor.py), [ESP32 sketch](hardware/esp32/Esp32Actuator/Esp32Actuator.ino) |
| Original hand-in and supporting material | [Submission ZIP](Group10_LaundryLoop_Code.zip), [original project guide](PROJECT_GUIDE.md), [hardware checksums](hardware/SHA256SUMS.txt) |

Compare the SHA-256 of the downloaded submission ZIP with the value below. In PowerShell, run `Get-FileHash -Algorithm SHA256 .\Group10_LaundryLoop_Code.zip`. On a system with `sha256sum`, run `sha256sum Group10_LaundryLoop_Code.zip`.

```text
276779a1a8fddc5c6bfceb600761d8383e0a7d9632ce8af3f8a4aa7e21f3e5a8
```
