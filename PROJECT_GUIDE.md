![Laundry Loop double-L logo](docs/laundry-loop-logo.png)

# Laundry Loop

Laundry Loop helps dorm residents find a free washer, reserve it and know when to collect their clothes. The classroom demo lets residents share a simulated laundry room from their phones. A Raspberry Pi and an ESP32 connect the same service to a physical washer prototype.

[Quick start](#quick-start) · [Demo walkthrough](#demo-walkthrough) · [Other ways to run](#other-ways-to-run) · [Physical washer](#physical-washer-walkthrough) · [Live services](#live-services) · [Architecture](#architecture) · [Tests](#tests)

## Resident experience

Laundry Loop uses a mist-blue palette for the background, cards, tab bar, buttons and dialogs. The website and iPhone app share live glass effects, customizable background and glass-frame colors, and separate countdowns for active washers. Pickup reminders, laundry history and reliability scores let residents follow a wash through collection.

On the web and iPhone, the header, content and tab bar move together when switching between **Laundry room**, **My laundry**, **History** and the reliability score. The score card carries over from History to the score details. With Reduce Motion enabled, the destination appears immediately.

In the native iPhone app and classroom QR site, tap a washer number in the room or **Details** under My laundry. When the two screens share a washer card, it animates between them. Back returns to the screen that opened the details, and the bottom tabs remain available.

## Quick start

The classroom demo runs on one computer. Connect the phone and computer to the same Wi-Fi network or phone hotspot. You can also use a second browser session on the computer. Select **EN** in the upper-right corner for the English interface.

**Prerequisites.** Install Node.js 24 or later with npm and make the `mosquitto` executable available on your PATH. On macOS with Homebrew, run `brew install mosquitto`. The first launch needs internet access to fetch dependencies and Node-RED.

Unzip the submission, open a terminal in the `Group10_LaundryLoop_Code` folder and run:

```sh
npm --prefix native ci
npm run classroom
```

The classroom command builds Expo Web and starts the HTTP service, Node-RED and Mosquitto. When the terminal prints **Laundry Loop ready**, scan its QR code and open the link in the phone browser (Safari on iPhone). The app connects to the API at the scanned address without a `.env` file. On the computer, open the [resident app](http://127.0.0.1:8096/) or [display the QR code](http://127.0.0.1:8096/qr). Use Ctrl+C in the launch terminal to stop the demo.

## Demo walkthrough

1. **Reserve washer 03.** In a fresh classroom demo, select **Use washer** for washer 03. Sign in as `test1` with the demo password `laundry-test-only` and select **Confirm reservation**.
2. **Check the second resident’s view.** Open a private browser window and sign in as `test2` with the same demo password. Both residents see the reservation. Only `test1` can cancel it.
3. **Start the wash.** On the computer, open the [Node-RED editor](http://127.0.0.1:1886/). In **Laundry Loop · Washer Controls**, click the inject button beside **Start wash · 10 s** for washer 03 within five minutes of reserving it.
4. **Collect the laundry.** After the ten-second cycle, return to the `test1` session. Select **I've collected my laundry** in **My laundry** or the washer details. Washer 03 becomes available again and the wash appears in **History**. The 90-second window determines whether pickup counts as on time.

The classroom also has a third demo account, `tester`, with the same initial password. To enroll another device, choose **Join as a new resident** in the sign-in dialog or open `/join` on the same host. Save the credentials issued on the first visit.

Switch between the room, washer details, My laundry, History and the reliability score to refresh the current session. When the room changes, each connected browser also receives a notification and fetches its own snapshot. Residents share machine availability, while reservation ownership, personal history and scores are specific to the signed-in account. Reservations, cancellations and simulated pickups update from the server’s response. If pickup fails, the page displays the reason immediately. The owner can retry from the same screen while connected and the cycle is still awaiting pickup.

## Other ways to run

Run commands from the `Group10_LaundryLoop_Code` folder. Stop a live demo before starting another one that uses the same ports.

| Client | How to run it |
| --- | --- |
| Desktop web | Run `npm start` and open the [local room](http://127.0.0.1:8096/). Simulated washers start automatically after reservation in this mode. |
| Phone browser | Run `npm run phone` and open the printed LAN link on the phone. |
| Standalone Expo / React Native | After installing the native dependencies above, run `npm --prefix native run phone` and scan with Expo Go for SDK 57. To preview the standalone screens and navigation in a browser, run `npm run native`, open the address printed in the terminal and stop the preview with Ctrl+C. [Expo setup and data sources](native/README.md) |
| Native iPhone app | Open [LaundryLoop.xcodeproj](iOS/LaundryLoop.xcodeproj) in Xcode, select the LaundryLoop scheme and an iPhone simulator, then press ⌘R. The app starts in offline demo mode. [Connect to a live room](iOS/README.md) |
| Physical washer | Flash the ESP32, configure and calibrate the Pi, then run `npm run hardware` on the Pi. By default, washer 03 uses the prototype and 01 and 02 are simulated. [Hardware setup](hardware/README.md) |

### Phone and iPhone setup

For a live test on a phone, stop the desktop demo with Ctrl+C, then run `npm run phone`. In VS Code, opening the `Group10_LaundryLoop_Code` folder, selecting **Launch phone demo** and pressing **F5** starts the same three services. Wait for **Laundry Loop ready**, then open the printed LAN link or scan the QR code.

In the native iPhone app, tap the bell at the upper right and select **Pickup reminders → Live connection**. The simulator uses `http://127.0.0.1:8096` on the Mac running the service. On a physical iPhone, select your Team in Xcode under **Signing & Capabilities**, allow local network access when prompted and use the LAN link printed on the Mac. Tap **Offline demo** at the top to return to the phone’s simulation. Live accounts and records are stored on the server. The offline demo keeps its own records on the device.

Xcode builds the offline `WebApp` from the same web source used by the resident site. To inspect those bundled assets separately, run `sh scripts/sync-ios-web.sh` from the project root and open `.runtime/ios-preview/WebApp/`. See the [iPhone guide](iOS/README.md) for the simulator workflow.

### Physical washer walkthrough

On the Raspberry Pi 5, check the I²C connection and calibrate the empty drum before starting the V5 prototype. Connect the phone to the Pi’s network and open the printed link in a browser or in the iPhone app’s **Live connection** screen.

1. Reserve the empty physical washer in the app. Load the drum and press the front-panel Start button.
2. The ESP32 drives the motor and work light for ten seconds. The Pi starts timing when it detects sustained vibration.
3. When vibration stops and the weight reading stabilizes, the washer enters its 90-second pickup window. Removing the clothes produces a stable empty-drum reading and automatically records pickup. Hardware mode keeps a separate database, `.runtime/hardware-03.sqlite` for the default physical washer.

The [hardware system overview](hardware/v5/hardware-system-overview.svg) shows how power, motor control and sensor readings fit together. Use the [pin wiring diagram](hardware/v5/v5-wiring-schematic.png) to trace individual connections and the [hardware guide](hardware/README.md) for flashing, calibration and acceptance checks.

## Live services

| Service | Default address | Purpose |
| --- | --- | --- |
| Resident website and HTTP API | [127.0.0.1:8096](http://127.0.0.1:8096/) | Serves resident requests and room state. Phone and classroom launchers also expose this service on the LAN. |
| Node-RED editor | [127.0.0.1:1886](http://127.0.0.1:1886/) | Hosts the resident gateway and device control flows on the computer’s loopback interface. |
| Mosquitto | `mqtt://127.0.0.1:18886` | Local MQTT broker for simulated washer events and indicator messages. |

The ordinary live demo reuses the accounts and history in `.runtime/laundry.sqlite`. Resident GET and POST requests use the page’s origin and pass through Node-RED’s **Resident Gateway** to the backend. At startup, the launcher syncs the bundled resident gateway and public state reader into `.runtime/node-red/`, preserving the existing device and MQTT nodes.

**Connection recovery.** If only Node-RED stops, the phone page reports that live updates have paused and the API returns `502 nodeRedUnavailable`. The launcher retries after five seconds. The open page resumes syncing once the gateway responds.

**Shutdown and restart.** Press Ctrl+C in the launcher terminal. This closes event streams and stops HTTP, Node-RED and Mosquitto, even with browser tabs open. Look for Node-RED’s `Stopped flows` and Mosquitto’s `terminating` messages. Once the shell prompt returns, you can restart with the same demo data.

## Architecture

The CPD app reads room status and sends resident actions over HTTP. On the CTCP side, Node-RED forwards resident requests to the Node.js backend, which stores reservations and wash history in SQLite. The local Mosquitto broker carries simulated washer events and indicator updates. On the physical prototype, the ESP32 drives the motor and light, while the Pi measures vibration and drum weight and reports them over HTTP.

The [architecture guide](ARCHITECTURE.md) traces a reservation from the phone to SQLite and back. The [data-flow diagram](docs/laundry-data-flow.svg) shows the live and offline paths. Use the [navigation map (PDF)](Laundry%20Loop%20-%20Navigation%20Map.pdf) to follow the resident screens. The submission’s source comments summarize each module in English.

Explore the clickable room preview in [English](native/public/mobile-svg/en/01-room.svg) or [Chinese](native/public/mobile-svg/zh/01-room.svg). The overdue pickup screen also has a direct preview in [English](native/public/mobile-svg/en/06-overdue.svg) and [Chinese](native/public/mobile-svg/zh/06-overdue.svg).

| Project area | Where to read the code |
| --- | --- |
| [Web and phone entry](web/) | [web/index.html](web/index.html) serves desktop browsers and the iPhone live view. [Phone assets](public/) and [QR routes](server/routes/qr-routes.cjs) support the mobile browser entry. |
| Shared interface | [State and navigation](web/core/), [views](web/views/) and [effects](web/effects/) supply room state, page transitions, components and glass rendering in live and offline views. |
| iPhone | [Swift app](iOS/LaundryLoop/), [web adapters](web/adapters/) and the [WebView bridge](iOS/LaundryLoop/WebBridge/) connect the interface to HTTP or offline storage. |
| Expo / React Native | [App entry](native/App.js), [app modules](native/src/) and [screens](native/src/screens/) handle navigation, API calls, remote sync and local simulation. Countdown components subscribe to one-second updates. |
| Shared rules and data | [shared/](shared/) defines washer IDs, timings, scoring, classroom fixtures and shared English and Chinese labels. The [data contract](data/DATA_CONTRACT.md) documents API fields. |
| Runtime | The [launcher](scripts/start.cjs) starts the local processes. The [server](server/) handles routing, sessions, washer state, server-sent events and SQLite. The [QR encoder and its licenses](server/vendor/QRCode/) support both the browser QR page and terminal QR codes. |
| Node-RED | The live website, classroom and hardware room use the same [flow source](nodered/laundry-loop-flows.json). See the [Node-RED and device interface guide](nodered/README.md) for endpoints. |
| [Pi 5](hardware/pi5/) and [ESP32](hardware/esp32/) | The [Pi entry point](hardware/pi5/monitor.py) and [monitor modules](hardware/pi5/pi5_monitor/) handle sensor sampling, cycle detection and telemetry. The [ESP32 firmware](hardware/esp32/Esp32Actuator/Esp32Actuator.ino) operates the button, motor and light. |

**Project configuration.** The [root package manifest](package.json) defines the Node.js requirement and launch commands. The [native manifest](native/package.json) declares Expo and React Native dependencies and scripts. [Expo configuration](native/app.json) sets app identifiers and platform assets, and [VS Code launch settings](.vscode/launch.json) define the desktop debugging entry. These use standard JSON. On iOS, [Info.plist](iOS/LaundryLoop/Info.plist) declares local network access and the [app icon catalog](iOS/LaundryLoop/Assets.xcassets/AppIcon.appiconset/Contents.json) describes the icon resources.

## Tests

Check washer selection, the data contract, pickup, scoring and flow messages:

```sh
npm --prefix native run verify
```

To test six concurrent resident sessions, booking, pickup and recovery after a Node-RED restart, build the web client and run the gateway checks:

```sh
npm --prefix native run build:web
npm --prefix native run verify -- --gateway
```

### Check the HTTP and MQTT paths

Keep the resident app or website open in a simulated room. Use washer 03 to compare the two paths, completing one cycle before starting the next.

- **HTTP.** In Node-RED, open **Laundry Loop · Washer Controls** and trigger **Start wash · 10 s** for washer 03. After it finishes, click **Empty drum · 0 g** to return the washer to idle.
- **MQTT.** Open **Laundry Loop · MQTT** and trigger **Start wash · 10 s**. Mosquitto delivers the event for the same simulated washer. After the wash, use **Empty drum · 0 g** again and check that the resident UI returns to available.

Device events use `laundry/mark6/washer/<id>/event`. Node-RED forwards the simulated event to the HTTP service and publishes indicator updates through the same broker on `laundry/mark6/washer/<id>/indicator`. The resident clients read the resulting state over HTTP.
