# Laundry Loop mobile app

The Expo app includes a standalone washer demo for Android, iOS and the web. The classroom QR website connects the app to the team's resident service and Node-RED flow. See the [navigation map](<../Laundry Loop - Navigation Map.pdf>) and [data contract](../data/DATA_CONTRACT.md).

## Classroom QR website

Install Node.js 24+ and Mosquitto on the computer. Connect the phone and computer to the same Wi-Fi. In the project root, run the following commands. Install the native dependencies again when the lockfile changes.

```sh
npm --prefix native ci
npm run classroom
```

Open the printed QR code in a phone browser. The page and API share an address and require no `.env` file. Choose an available simulated washer, select **Use washer**, sign in with `test1` or `test2` (initial password `laundry-test-only`) and confirm the reservation. Refresh within five minutes. The person who booked the washer sees **Reserved by you** and another resident sees **Reserved**. New users can register from the sign-in dialog.

Start the wash from [Node-RED](../nodered/README.md). After it finishes, the owner can select **I've collected my laundry** on the washer details or My Laundry screen. If a request fails, the owner can retry while the wash is awaiting pickup. Navigation and room changes refresh the current session. A Node-RED outage shows a connection message until the service returns. Press `Ctrl+C` in the classroom terminal to stop the three services.

## Standalone Expo Go on Android or iPhone

1. Install the native dependencies as above. Connect the computer and phone to the same Wi-Fi. Install Expo Go for SDK 57. Android users can select the matching package from the Expo download page. For iPhone, sign in to the same Expo account in Expo Go and with `npx expo login` on the computer. If the App Store version uses a different SDK, a team enrolled in the Apple Developer Program can use `eas go` to prepare an SDK 57 TestFlight build. [Expo Go downloads](https://expo.dev/go) · [SDK compatibility](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/) · [iPhone sign-in](https://docs.expo.dev/get-started/start-developing/)
2. A fresh installation starts in local simulation. Later launches restore the last selected source. To fix the startup source, copy `.env.example` to `.env` inside `native/`, enable one setting and restart Expo. The table below lists the choices.
3. From `native/`, run `npm run phone` and leave the terminal open. Accept an alternative port if prompted. Scan the Expo Go QR code with Expo Go on Android or Camera on iPhone. Choose Expo Go if the phone asks, and allow local network access.

| Mode | Setting in `native/.env` |
| --- | --- |
| Fixed read-only classroom sample | `EXPO_PUBLIC_LAUNDRY_STATE_URL=mock` |
| Public washer status | `EXPO_PUBLIC_LAUNDRY_STATE_URL=http://HOST:8096/state` |
| Resident login and reservations | `EXPO_PUBLIC_LAUNDRY_RESIDENT_URL=http://HOST:8096` |

For live data, start `npm run phone` **from the project root** to launch the services. In a second terminal, run `npm run phone` **inside `native/`** to launch Expo Go. Replace `HOST` and the port with the LAN address printed by the first command, or use the Pi's address for the physical room. The public URL can be formed by changing the printed `/join` suffix to `/state`. The Node-RED editor runs on the computer, where `http://127.0.0.1:1886/laundry/state` exposes public status at the default port. Personal history and scores require a resident session. With a VPN or multiple network adapters, compare the printed Metro host to the computer's Wi-Fi IPv4 address. If they differ, add `REACT_NATIVE_PACKAGER_HOSTNAME=YOUR_WIFI_IP` to `native/.env`, replace the placeholder, restart Expo and rescan.

## Browser preview and checks

From `native/`, run `npm run web`. Open `/washers/01`, `/washers/02` or `/washers/03` directly, or select a machine from the room list, check its number and return to the list. In the fixed sample, `01` awaits pickup and shows its deadline, `02` is washing on the Quick cycle, and `03` is available with a net drum weight of 0 g. My Laundry shows separate countdowns for `01` and `02`. The [sample records](../data/mock.js) use two-character washer IDs.

Run `npm run verify` from `native/` with Node.js 24+ for the data, scoring, snapshots, flow and telemetry checks. These use an in-memory database. For integration checks with Node-RED and six test accounts, run `npm run build:web`, then `npm run verify -- --gateway`. Set `MARK6_PLAYWRIGHT_MODULE` to the local Playwright `index.mjs` to include mobile-size Chrome checks.
