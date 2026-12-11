# Laundry Loop Architecture

Residents use Laundry Loop to find an available washer, reserve it and confirm pickup in a shared dorm laundry room. The website, Expo classroom app and iPhone app can connect to the same room. A Raspberry Pi 5 reads the physical washer’s sensors, and an ESP32 controls its motor and indicator light. **The live room stores its state in the server’s SQLite database. Offline demos keep their state on the device.**

## System data flow

![Live clients reach the backend through the HTTP entry point and Node-RED gateway. The backend stores room state in SQLite. The Raspberry Pi reports washer readings directly to the backend.](docs/laundry-data-flow.svg)

**Reading the diagram.** Double arrows indicate a request and response or a read/write connection. The public HTTP entry point and the backend handlers run in the same service. The dashed line represents a refresh notification sent through server-sent events (SSE). Each connected resident browser fetches a fresh snapshot using its own session. An anonymous session can see shared washer status. The iOS offline demo reads and writes JSON on the phone through the WebView bridge.

**Network and storage.** The public HTTP service defaults to port `8096`. It listens on loopback in local mode and on all interfaces in phone, classroom and hardware modes. Node-RED on `127.0.0.1:1886` forwards resident state and account requests to the backend. The local Mosquitto broker on `127.0.0.1:18886` carries simulated device events and indicator messages. SQLite stores the live room in `.runtime/laundry.sqlite`, or `.runtime/hardware-03.sqlite` for the default physical washer. [HTTP settings](server/config.cjs) · [MQTT listener](mosquitto.conf) · [Database](server/db/database.cjs)

## Where to start

| Task | Start here |
| --- | --- |
| Change the room, washer details, or booking dialog | Shared page templates and styles. [`web/views/`](web/views/) · [`web/styles/`](web/styles/) |
| Change page transitions | Route matching and transition styles. [`room-navigation.js`](web/core/room-navigation.js) · [`room-navigation.css`](web/styles/room-navigation.css) |
| Change scoring, pickup timing, or booking restrictions | Rules live in the shared layer, and the server enforces booking rules. [`shared/`](shared/) · [`server/domain/laundry-service.cjs`](server/domain/laundry-service.cjs) |
| Debug QR entry, sign-in, or state refresh | Check the QR routes, resident routes, and Node-RED gateway. [`server/routes/`](server/routes/) · [Node-RED guide](nodered/README.md) |
| Change the iPhone connection sheet or offline persistence | Swift shell, WebViews, and offline adapter. [`iOS/LaundryLoop/`](iOS/LaundryLoop/) · [`ios-offline-api.js`](web/adapters/ios-offline-api.js) |
| Change the standalone Expo classroom UI | Navigation, screens, and state hooks. [`native/App.js`](native/App.js) · [`native/src/`](native/src/) |
| Diagnose a missing wash or pickup state on the physical unit | Trace sampling and cycle detection, then reporting. [`hardware/pi5/pi5_monitor/`](hardware/pi5/pi5_monitor/) · [Hardware guide](hardware/README.md) |

## Directory map

```text
Group10_LaundryLoop_Code/
├── shared/                             Shared rules and fixtures
│   ├── constants.js                    Washer IDs, demo timings, booking duration
│   ├── pickupTiming.js                 Pickup time and clock/countdown formatting
│   ├── pickupScore.js                  Reliability score and 72-hour booking restriction
│   ├── mock.js                         Classroom fixture and local demo factory
│   └── i18n/base.js                    Shared Chinese and English strings
├── data/DATA_CONTRACT.md               HTTP snapshot and field definitions
├── server/                             Live backend
│   ├── index.cjs                       HTTP startup, timers, shutdown
│   ├── config.cjs                      Ports, environment, LAN addresses
│   ├── http.cjs                        JSON request parsing and responses
│   ├── db/database.cjs                 SQLite schema, migrations, transactions
│   ├── domain/
│   │   ├── laundry-service.cjs         Bookings, telemetry, room snapshots
│   │   ├── account-service.cjs         Resident accounts and phone enrollment
│   │   ├── credentials.cjs             Password and session token hashing
│   │   ├── devices.cjs                 Washer identifiers and hardware binding
│   │   └── lab-simulator.cjs           Simulator ticks, controls, hardware dispatch
│   ├── middleware/                     Request checks, login limits, sessions
│   ├── routes/
│   │   ├── resident-routes.cjs         Resident pages, enrollment, SSE, gateway dispatch
│   │   ├── resident-api.cjs            State, sign-in, profile, booking handlers
│   │   ├── internal-routes.cjs         Device controls, Pi telemetry, public state
│   │   ├── gateway-proxy.cjs           Local Node-RED resident API proxy
│   │   ├── qr-routes.cjs               Routes for /qr, /qr.svg and /join
│   │   ├── qr-rendering.cjs            QR page, SVG, and terminal rendering
│   │   └── assets.cjs                  Static assets
│   ├── realtime/sse-hub.cjs            SSE connections, refresh notices, heartbeats
│   └── vendor/QRCode/                  Vendored encoder and licenses
├── web/                                Shared live and offline web interface
│   ├── index.html                      Page and asset entry point
│   ├── script.js                       Navigation, rendering, action dispatch
│   ├── adapters/
│   │   ├── live-api.js                 Live HTTP requests
│   │   ├── ios-offline-api.js          Local simulation, fast-forward, persistence
│   │   └── ios-offline-controls.js     Offline demo controls and UI
│   ├── core/                           Room state and navigation
│   ├── views/                          Room, washer, history, scores, dialogs
│   ├── data/                           Web-specific strings and formatting adapters
│   ├── effects/                        Glass effects, color tuning, phase animations
│   └── styles/                         Base styles, themes, offline layout
├── public/virtual-washer.js            SSE subscription and simulated pickup
├── iOS/                                Native iPhone project
│   └── LaundryLoop/
│       ├── App/                        SwiftUI app, connection sheet, appearance
│       └── WebBridge/                  Live and offline WebViews, JS bridge
├── native/                             Expo classroom client
│   ├── App.js                          Standalone classroom entry point
│   ├── App.web.js                      QR classroom entry and shared web interface
│   └── src/
│       ├── navigation/                 Tab bar, icons, stacks, deep links
│       ├── hooks/
│       │   ├── useWallClock.js         One-second clock and room time
│       │   ├── useRemoteRoomSync.js    Remote polling and stale-response handling
│       │   └── useResidentSession.js   Sign-in, booking, dialog state
│       ├── context/                    Laundry state and appearance
│       ├── screens/                    Routed screen containers
│       └── components/                 Glass surfaces, color tools and cards in laundry/
├── hardware/
│   ├── pi5/
│   │   ├── monitor.py                  calibrate, probe and run commands
│   │   └── pi5_monitor/
│   │       ├── sensors.py              LIS3DH and NAU7802 sampling and calibration
│   │       ├── detector.py             Detect cycle phases from vibration and weight
│   │       └── reporter.py             Background HTTP reporting and retries
│   └── esp32/                          Button, motor, and cycle light firmware
├── nodered/
│   └── laundry-loop-flows.json         Canonical Node-RED flow source
└── scripts/
    ├── start.cjs                       Start local services and optional Pi monitor
    ├── resident-flows.cjs              Sync gateway flows to the runtime deployment
    └── sync-ios-web.sh                 Generate offline assets from Web source
```

## Trace a booking through pickup

1. **Join by QR.** The resident scans the QR code in the terminal or on the `/qr` page. In phone demo mode, `/join` redirects to `/phone/` for first-time enrollment. The classroom QR opens the Expo web page. [QR routes](server/routes/qr-routes.cjs)
2. **Book a washer.** The client sends a booking request to the same HTTP origin that served the resident interface. The Node-RED Resident Gateway forwards it to the backend, which validates the cookie session, washer state, and booking rules, then updates SQLite. [Gateway](server/routes/gateway-proxy.cjs) · [Laundry service](server/domain/laundry-service.cjs)
3. **Refresh each client.** The server sends a room-change notice over SSE. The browser then reads its state endpoint with the session cookie, for example `GET /state` for the classroom or `GET /phone/state` for the phone entry. The snapshot shares washer status across residents and returns `isMine`, the current resident’s finished wash records in `sessions`, and `reservationBlockedUntil`. The interface computes the displayed reliability score from those records using the shared scoring rules. [SSE hub](server/realtime/sse-hub.cjs) · [Data contract](data/DATA_CONTRACT.md)
4. **Wash and collect.** In the ordinary live demo, the simulator automatically starts a reserved washer. In the classroom QR demo, a separate start event through Node-RED triggers the cycle. The owner can confirm simulated pickup in the app. On the physical washer, the front-panel button makes the ESP32 run the motor and work light for ten seconds. The Pi 5 detects a wash from sustained vibration, waits for the drum to stop and its weight to stabilize, then detects pickup when the drum reads empty. The Pi sends these observations directly to the backend at `/internal/washer-telemetry/03` for the default physical washer. The backend updates the wash record. [Simulator](server/domain/lab-simulator.cjs) · [Pi 5 monitor](hardware/pi5/monitor.py)

**Default demo timings.** The demo wash runs for 10 seconds, the pickup window lasts 90 seconds, and a pre-start booking holds the washer for five minutes. The standalone Expo client also offers its own wash programs and demo modes. [Shared constants](shared/constants.js) · [Demo fixtures](shared/mock.js)

**Troubleshoot the gateway.** When the resident API returns `502 nodeRedUnavailable`, check the local Node-RED process and its Resident Gateway flow first. The backend validates resident sessions and reads or updates SQLite. The gateway relays requests and responses. [Node-RED guide](nodered/README.md)

## Page transitions

The resident website, iPhone WebView, and Expo classroom QR site share transitions between in-page routes. Browsers with the View Transition API animate snapshots of the page, the tab bar, and matching cards. Older browsers use element animations. Snapshots received during a transition are rendered afterward. Reduced Motion opens the destination directly. The iPhone and classroom entries enable the washer details route. [Routing and rendering](web/script.js)

The active tab and its transition group share `--dock-tab-radius`. Safari and the iPhone WebView apply the backdrop filter to the transition group. Clipping that group to the tab’s corners keeps the filter inside the moving tab. [Transition styles](web/styles/room-navigation.css)

The HTTP server serves the resident HTML shell and the exported Expo JavaScript bundle. The shared web views render the room and its screens in the browser. The Expo provider supplies state, refresh and action callbacks. A remount reconnects to the same page nodes and event listeners. [Page and Expo entry](native/scripts/serve-export.cjs) · [Classroom data connection](native/App.web.js)

## Run modes

| Entry | Use |
| --- | --- |
| `npm start` | Run the live simulated room on the computer |
| `npm run phone` | Invite phones on the same LAN by QR code |
| `npm run native` (project root) | Preview the standalone Expo interface in a browser |
| `npm run phone` (inside `native/`) | Start the standalone React Native app through Expo Go. With its default configuration, it starts in local simulation and restores saved preferences on later runs. |
| `npm run classroom` | Build Expo Web and serve the QR classroom flow with resident accounts and bookings |
| `npm run hardware` | Run with the Pi 5 and ESP32 prototype, using washer 03 by default |
| Xcode · `LaundryLoop` | Start the bundled iPhone demo offline. The connection sheet opens the live room in a WebView at the selected local HTTP address. |

The classroom QR site reads and writes resident data at the origin that served the page. Standalone Expo can use a local simulation, the bundled `mock` fixture, a public room endpoint or the configured resident API. Remote endpoints are polled roughly every two seconds after each completed refresh. The classroom browser also requests a refresh when it receives an SSE room-change notice. [Expo data sources](native/src/context/LaundryContext.js) · [Remote updates](native/src/hooks/useRemoteRoomSync.js)

**Stop live services.** Press `Ctrl+C` in the launch terminal. The launcher stops its child services and cancels scheduled retries. HTTP stops listening and ends SSE streams. New requests on existing connections receive `503 serverStopping`. In-flight requests have up to five seconds to finish network I/O before remaining connections are closed. The SQLite lock is released once request processing finishes. [Launcher](scripts/start.cjs) · [HTTP shutdown](server/index.cjs)

Xcode generates the bundled `WebApp` from `web/`. Run `sh scripts/sync-ios-web.sh` to inspect the generated assets separately in `.runtime/ios-preview/WebApp/`. [Sync script](scripts/sync-ios-web.sh) · [Setup and launch](README.md)
