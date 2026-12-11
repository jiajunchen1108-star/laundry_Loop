# Laundry Loop

Laundry Loop helps dorm residents find a free washer, reserve it and collect their laundry on time. Try the three-washer room on one computer, or let a class share it from their phones. The same service also connects to a physical washer prototype built with a Raspberry Pi 5 and an ESP32.

[Original submission ZIP](Group10_LaundryLoop_Code.zip) · [Full project guide](PROJECT_GUIDE.md) · [Washer hardware](HARDWARE.md)

## Get the project

Clone the repository to run the source directly.

```sh
git clone https://github.com/jiajunchen1108-star/laundry_Loop.git
cd laundry_Loop
```

To run the submitted version from the ZIP, download `Group10_LaundryLoop_Code.zip`, unzip it and open a terminal in the extracted `Group10_LaundryLoop_Code` folder. If GitHub opens a file preview, choose **Download raw file**. The commands below work from either project folder. [Download the original submission](Group10_LaundryLoop_Code.zip)

## Open the desktop demo

1. Install Node.js 24 or later with npm and put `mosquitto` on your PATH. On macOS with Homebrew, run `brew install mosquitto`. The first launch needs internet access to fetch dependencies and Node-RED.
2. Run `npm start`. When the terminal prints **Laundry Loop ready**, open `http://127.0.0.1:8096/`. Choose **EN** in the upper-right corner for English.

Reserve an available washer and watch it move from **Laundry room** to **My laundry**. In this demo, simulated washes start automatically after reservation. Press `Ctrl+C` in the terminal before switching modes.

## Run a shared classroom demo

Connect the host computer and phones to the same Wi-Fi network or phone hotspot. Run the following commands from the project folder.

```sh
npm --prefix native ci
npm run classroom
```

When **Laundry Loop ready** appears, scan the QR code with a phone and open the link in its browser. To project the code from the host, open `http://127.0.0.1:8096/qr`.

1. In a fresh room, reserve washer **03** as `test1` with the demo password `laundry-test-only`. Open a private browser window and sign in as `test2` with the same password to see the shared reservation.
2. Within five minutes of reserving, open `http://127.0.0.1:1886/` on the host. In **Laundry Loop · Washer Controls**, click the button beside **Start wash · 10 s** for washer 03.
3. After the wash, return to `test1`. In **My laundry**, select **I've collected my laundry**. The washer becomes available and the wash appears in **History**. Pickup within 90 seconds counts as on time.

## Run the iPhone or Expo app

- **iPhone in Xcode.** Open `iOS/LaundryLoop.xcodeproj` on a Mac, choose the **LaundryLoop** scheme and an iPhone simulator, then press **⌘R** for the offline demo. To join the live room, run `npm start` on the Mac, tap the bell, and open **Pickup reminders → Live connection**. Enter `http://127.0.0.1:8096` in the simulator. On a physical iPhone, select your Xcode signing team and use the LAN address printed by `npm run phone` on the same Wi-Fi. [iPhone setup guide](iOS/README.md)
- **Standalone Expo preview.** After `npm --prefix native ci`, run `npm run native` and open the printed address in a browser. For Expo Go with SDK 57, use `npm --prefix native run phone`. [Expo setup guide](native/README.md)

## Explore the source

| Area | Source and documentation |
| --- | --- |
| Resident interface | [Browser screens](web/views/) · [Expo app entry](native/App.js) · [iPhone app](iOS/LaundryLoop/) |
| Live room | [Server](server/) · [Node-RED flows](nodered/laundry-loop-flows.json) · [Architecture guide](ARCHITECTURE.md) |
| Physical washer | [Pi sensor monitor](hardware/pi5/monitor.py) · [ESP32 firmware source](hardware/esp32/Esp32Actuator/Esp32Actuator.ino) · [Hardware walkthrough](HARDWARE.md) |

[![Data flow between resident clients, the room service, storage and the physical washer](docs/laundry-data-flow.svg)](ARCHITECTURE.md)

## Verify the download and tests

Run `shasum -a 256 Group10_LaundryLoop_Code.zip` from the download folder on macOS. The published ZIP has this SHA-256 digest.

```text
276779a1a8fddc5c6bfceb600761d8383e0a7d9632ce8af3f8a4aa7e21f3e5a8
```

Verification covered desktop and phone browser layouts, classroom and standalone Expo previews, six concurrent resident sessions, gateway recovery, and simulated HTTP and MQTT washer events. Five iPhone simulator UI tests passed, covering navigation, rotation, pickup, scoring, persistence and live-room access.

To repeat the software checks, run `npm --prefix native run verify` in the project folder. For the six-session gateway test, run `npm --prefix native run build:web` followed by `npm --prefix native run verify -- --gateway`. In Xcode, press **⌘U** with the desktop service running to include the live connection test. For checks that need the assembled prototype, follow the [hardware walkthrough](HARDWARE.md).
