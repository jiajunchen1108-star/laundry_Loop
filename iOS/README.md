# Laundry Loop · iPhone App

Open `LaundryLoop.xcodeproj`, select the **LaundryLoop** scheme and an iPhone simulator, then press **⌘R**. For a physical iPhone, choose your development team under **Signing & Capabilities**. The minimum deployment target is iOS 16.0.

During an Xcode build, the [offline asset sync script](../scripts/sync-ios-web.sh) bundles the [shared web interface](../web/index.html) and offline adapters into the app's `WebApp` resource folder. Edit `web/` directly when updating the offline interface.

Tap a washer row in **Laundry room** or **Details** on an active washer under **My laundry** to inspect that machine. Back returns to the originating screen. In-page transitions in both the offline demo and live connection share the web source, while SwiftUI animates switches between offline and live modes. With **Reduce Motion** enabled in iOS settings, screens switch immediately.

When a simulated cycle finishes, open the washer's details screen or **My laundry** and tap **I've collected my laundry** to release the machine. In live mode, if pickup fails, the reason appears immediately below the button and the owner can retry in place while connected and the cycle is still awaiting pickup.

- **Offline demo.** The app launches directly into a local simulation covering reservations, washing, pickup and reliability scoring. The slider button at the upper right opens custom color tuning for the top/bottom background gradient and individual glass frames, with an option to reset to the default mist-blue palette. Offline preferences and wash records persist locally on the device.
- **Live connection.** Start the backend from the `Group10_LaundryLoop_Code` root with `npm start`, then tap the bell icon (**Pickup reminders → Live connection**) in the app. Use `http://127.0.0.1:8096` in the iOS Simulator. On a physical iPhone connected to the same Wi-Fi as the Mac, enter the LAN link printed by `npm run phone`. The live room shares accounts and washer state with web browsers. Tap **Offline demo** in the top bar to return to local simulation. Press `Ctrl+C` in the terminal to stop the live services.
- **V5 physical prototype.** Connect the iPhone and Raspberry Pi 5 to the same local network and enter the phone link printed by `npm run hardware` on the Pi. Reserve the empty physical washer in the app, load the drum and press the front-panel Start button. Once the Pi detects a stable empty drum after collection, it automatically records pickup. See the [hardware guide](../hardware/README.md) for wiring and operation.

Press **⌘U** in Xcode to run the UI test suite covering multi-washer flows, pickup, scoring, persistence, portrait/landscape layouts and live-room switching. The live-connection test case runs automatically when the local Laundry Loop service is listening on port `8096`.
