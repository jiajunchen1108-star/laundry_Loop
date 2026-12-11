# Node-RED, HTTP and MQTT Guide

Run `npm start` from the project root. Once the terminal prints `Laundry Loop ready`, open the [Node-RED editor](http://127.0.0.1:1886/). On startup, the launcher syncs the resident gateway tab and public state reader from the [bundled flows](laundry-loop-flows.json) into the runtime deployment while preserving existing device and MQTT tabs.

To stop a live session, press `Ctrl+C` in the launch terminal. Node-RED stops its flows, Mosquitto exits, and the HTTP service closes open event streams. Once Node-RED prints `Stopped flows` and the shell prompt returns, you can launch again. If Node-RED exits unexpectedly while the demo is running, the launcher automatically restarts it after five seconds.

| Endpoint | Purpose |
| --- | --- |
| `GET http://127.0.0.1:8096/state` | Same-origin resident API returning an anonymous or signed-in room snapshot through the resident gateway |
| `GET http://127.0.0.1:1886/laundry/state` | Public anonymous room snapshot served directly by Node-RED |
| `GET`, `POST` `/laundry/resident` | Loopback-only relay called by the HTTP entry point for state, sign-in, sign-out, profile updates, bookings, cancellations and simulated pickups |
| `POST http://127.0.0.1:1886/laundry/device-events` | Loopback endpoint for simulated washer control events |
| `mqtt://127.0.0.1:18886` | Local Mosquitto MQTT broker |

The **Laundry Loop · Resident Gateway** tab displays the most recent resident request and account response. Phones, Expo Go and browsers connect through the Laundry Loop HTTP address. Four resident entry prefixes (`/`, `/test1/`, `/test2/` and `/phone/`) maintain separate session cookies. Public queries use the dedicated anonymous reader, while simulated device events and physical washer telemetry use their own internal routes.

## HTTP device events

```sh
curl -fsS http://127.0.0.1:1886/laundry/device-events \
  -H 'Content-Type: application/json' \
  -d '{"washerId":"03","action":"start","loadWeightGrams":120}'
```

Supported `action` values are `start`, `finish` and `weight`. A `weight` event requires a non-negative integer `loadWeightGrams`. Simulated washes run for 10 seconds by default; reporting `0` grams after a cycle finishes returns the washer to `Available`. You can trigger the same actions from the **Laundry Loop · Washer Controls** tab and inspect responses in the Debug sidebar.

## Mosquitto device events and indicators

```sh
mosquitto_sub -h 127.0.0.1 -p 18886 -v -q 2 -t 'laundry/mark6/washer/+/indicator'
```

In a second terminal, publish a simulated event—or trigger one from the **Laundry Loop · MQTT** tab:

```sh
mosquitto_pub -h 127.0.0.1 -p 18886 -q 2 -t 'laundry/mark6/washer/03/event' \
  -m '{"action":"start","loadWeightGrams":120}'
```

Node-RED subscribes to `laundry/mark6/washer/+/event`, forwards valid control commands to the HTTP backend, and publishes status changes to `laundry/mark6/washer/<id>/indicator`. A complete cycle transitions through `WASHING → PICKUP → READY`. Device events and indicators use QoS 2 without retain. Running `npm run phone` exposes only the resident website and HTTP API to phones on the same Wi-Fi network; Node-RED and Mosquitto remain bound to loopback.

## Physical washer mode

When running `npm run hardware` on the Raspberry Pi 5, Node-RED reads sensor-backed room snapshots and publishes MQTT indicator updates for the bound physical washer. Simulated HTTP and MQTT controls remain active for the remaining simulated washers; targeting the physical washer returns `409 hardwareWasher`. Physical sensor telemetry reports directly over loopback HTTP on the Pi. See the [hardware guide](../hardware/README.md) for details.
