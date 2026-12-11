# Laundry Loop · Data contract

The [classroom fixture](mock.js) and the resident API use the same field names. Import `washers` for the classroom list and pass a single `washerId` to look up details. Import `mockState` for a full example. Each data screen refreshes the shared `GET /state` snapshot through the same-origin Node-RED resident gateway.

Node-RED exposes the shared room at `GET /laundry/state` through an internal anonymous read. Anonymous rows have `isMine: false` and `sessionId: null`. The anonymous response has `username: null`, `sessions: []`, and `reservationBlockedUntil: null`.

Resident actions send JSON to `POST /auth/login`, `/auth/logout`, `/auth/profile`, `/washers/:washerId/check-in`, `/washers/:washerId/cancel-check-in` and `/test/washers/:washerId/pickup/:sessionId`. Phone enrollment uses `POST /phone/auth/enroll`. The same-origin connection preserves each session and returns the updated snapshot after a successful write. All open browsers receive a room-change notice and independently refresh with their own cookies. Only the owner sees the session in their snapshot. If Node-RED is unavailable, the resident API returns HTTP 502 with `{"error":"nodeRedUnavailable"}`.

During shutdown, the HTTP service ends event streams and stops accepting connections. A new request on a connection already open may receive HTTP 503 with `{"error":"serverStopping"}`.

Local device processes send JSON to Node-RED at `POST /laundry/device-events`. Each request contains `washerId` and an `action` of `start`, `finish`, or `weight`. Send `loadWeightGrams` for `weight`. A `start` can include a measured `loadWeightGrams` and the demo account's `username`. A successful response returns `ok: true`, the action, and the updated public `washer` object. Washer 03 in the editor uses this endpoint for its simulated device events. [Node-RED controls](../nodered/README.md)

The MQTT demo uses local Mosquitto at `127.0.0.1:18886`. A device publishes the same event JSON to `laundry/mark6/washer/<id>/event`. The topic supplies the washer ID, so the payload may omit `washerId`. If present, it must match the topic. Node-RED subscribes once with `laundry/mark6/washer/+/event` and uses the same washer controls as the HTTP endpoint.

Node-RED publishes `{ washerId, status, indicator }` to `laundry/mark6/washer/<id>/indicator` when the washer status changes. The indicator is `READY`, `WASHING`, `PICKUP`, or `DARK` for an unavailable or offline washer. The demo uses QoS 2 and sends these messages without retain.

In hardware mode, the Raspberry Pi reports to the loopback endpoint documented in the [hardware guide](../hardware/README.md#telemetry-endpoint). The physical washer includes `hardware: true` in its public state. It consumes a reservation when a detected wash begins, finishes on a stable quiet reading, and records pickup on a stable empty reading.

Timestamps use whole Unix milliseconds. The pickup display also supplies a formatted clock time and a count of whole minutes. A nullable field uses JSON `null` when its value is unavailable.

The React Native laundry room renders `washers` in a FlatList and uses `washerId` for each key. Tapping a row opens the WasherDetails stack screen with `{ washerId }`. The screen finds that ID in the current room snapshot, so an open detail follows updates from Node-RED. My Laundry uses ownership and timing from the same washers. History and Reliability Score use the same snapshot’s `sessions`. [Run the classroom App](../native/README.md)

## State response

| Field | Type | Example | Meaning |
| --- | --- | --- | --- |
| `username` | string or null | `"test1"` | Signed-in resident |
| `now` | number | `1796137200000` | Server clock for countdowns and scoring |
| `reservationBlockedUntil` | number or null | `1796396400000` | UTC Unix milliseconds when the resident can start a new wash again, or null when no restriction is active |
| `washers` | array of washer objects | `[{"washerId":"01","status":"Awaiting pickup",…}]` | Shared machine list with ownership flags for this resident |
| `sessions` | array of session objects | `[{"id":"mock-test1-01","confirmedAt":null,…}]` | This resident's finished washes, including clothes still awaiting pickup |
| `roomName` | string | `"Dorm laundry room"` | Display label for the room. It may include both languages. |

## Washer object

| Field | Type | Example | Meaning |
| --- | --- | --- | --- |
| `washerId` | string | `"01"` | Washer ID, including leading zero |
| `pickupDeadline` | string | `"16:30"` | Local 24-hour pickup deadline while awaiting pickup, otherwise an empty string |
| `minutesLeft` | number | `2` | Remaining pickup minutes rounded up, zero after the deadline or outside pickup. An offline washer uses its last observation time. |
| `online` | boolean | `true` | Recent device telemetry available |
| `status` | string | `"Awaiting pickup"` | One of `Available`, `Unavailable`, `Checked in`, `Washing` or `Awaiting pickup` |
| `isMine` | boolean | `true` | The current resident booked or owns the active wash |
| `loadWeightGrams` | number or null | `2400` | Load weight in whole grams |
| `lastSeenAt` | number or null | `1796137199000` | Latest telemetry time |
| `checkInExpiresAt` | number or null | `null` | Booking expiry before the cycle starts |
| `cycleKey` | string or null | `"quick"` | Cycle code, `standard`, `quick` or `other` |
| `startedAt` | number or null | `1796137165000` | Start time |
| `washEndsAt` | number or null | `1796137175000` | Estimated finish time |
| `finishedAt` | number or null | `1796137175000` | Actual finish time |
| `deadlineAt` | number or null | `1796137265000` | Pickup deadline |
| `durationMinutes` | number or null | `1` | Cycle length rounded up in minutes |
| `sessionId` | string or null | `"mock-test1-01"` | Active session ID shown only to its owner |

## Session object

| Field | Type | Example | Meaning |
| --- | --- | --- | --- |
| `id` | string | `"mock-test1-01"` | Stable session ID |
| `washerId` | string | `"01"` | Washer associated with this session |
| `cycleKey` | string or null | `"quick"` | Cycle code |
| `durationMinutes` | number | `1` | Completed duration rounded up in minutes |
| `startedAt` | number | `1796137165000` | Start time |
| `finishedAt` | number | `1796137175000` | Actual finish time |
| `deadline` | number | `1796137265000` | Pickup deadline, matching `deadlineAt` while the session is active |
| `confirmedAt` | number or null | `null` | First confirmed pickup, or null while waiting |

My laundry stacks one numbered panel per active washer, using each washer's `isMine` and `status`. During washing and pickup, each panel shows its own washer details, countdown and timeline. A route with `washerId` scrolls to that washer's panel. When a simulated washer is `Awaiting pickup`, its owner can confirm the active `sessionId` from My laundry or, in the iPhone app and classroom QR site, from Washer details. Physical washers confirm pickup through an empty-drum reading. Confirming pickup updates the corresponding washer and leaves the other active panels visible. The reminder bell shows up to three concentric rings, one per washer with a running timer on the signed-in account. It orders the rings by `washerId` from the innermost to the outermost ring. Each ring tracks its washer's wash or pickup phase independently.

The demo washes for 10 seconds and allows 90 seconds for pickup. The interface derives each washer's countdown from `now` and the relevant timestamp. The signed-in resident's sessions determine their history and reliability score. When an account can book a washer and its score drops from 60 or above to below 60, `reservationBlockedUntil` is the time of the drop plus 72 hours. During that restriction, the resident can still finish active washes, confirm pickup, and view history. The deadline unlocks new washes automatically, even if the score remains below 60. After access returns, a further drop from 60 or above to below 60 triggers a new restriction.

The backend stores account and laundry data in a deployment-local SQLite database, by default `.runtime/laundry.sqlite`. When a visitor has no valid sign-in session, the first phone visit from a LAN IP creates an account and displays its generated credentials once. Later visits from the same IP require a valid sign-in session or the account credentials. The session lasts seven days from sign-in. A resident can sign in from another device with their credentials.

`POST /auth/profile` on the signed-in entry accepts `username`, `currentPassword`, and an optional `password`. A username must match `[A-Za-z0-9_-]{1,32}`, and a new password must be 8–128 characters. An omitted or empty `password` keeps the existing password. A successful password change ends the account's other sessions. Laundry history and the reliability score stay with the same account when its username changes.
