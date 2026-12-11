# Run Laundry Loop on Windows

Use this guide to host the three-washer demo on a Windows 10 or 11 PC, let phones join it by QR code, run the software checks, or flash the tabletop washer’s ESP32. The commands use **Windows PowerShell** and work from either a Git clone or the extracted project folder.

[Desktop and phone launch](#start-the-room) · [Classroom QR demo](#prepare-a-classroom-qr-demo) · [Software checks](#run-the-software-checks) · [ESP32 and Raspberry Pi](#use-the-pc-to-prepare-the-hardware)

## Get the project

Clone the repository if Git is installed.

```powershell
git clone https://github.com/jiajunchen1108-star/laundry_Loop.git
Set-Location .\laundry_Loop
```

Alternatively, download the [original submission ZIP](Group10_LaundryLoop_Code.zip). In a PowerShell window opened in the download folder, run the commands below. Use a new destination folder so the extracted files stay together. The checksum applies to the named submission file; GitHub also offers its own generated source archive.

```powershell
$archive = Get-Item -LiteralPath .\Group10_LaundryLoop_Code.zip
$expected = '276779a1a8fddc5c6bfceb600761d8383e0a7d9632ce8af3f8a4aa7e21f3e5a8'
if ((Get-FileHash -LiteralPath $archive.FullName -Algorithm SHA256).Hash -ne $expected) {
    throw 'Submission ZIP checksum mismatch'
}
Expand-Archive -LiteralPath $archive.FullName -DestinationPath .\LaundryLoop-demo
Set-Location .\LaundryLoop-demo\Group10_LaundryLoop_Code
```

Run the remaining software commands in the project root. It contains `package.json`, `server.cjs` and `mosquitto.conf`.

## Install the host tools

Install **Node.js 24 or later** with npm and **Eclipse Mosquitto** using their Windows installers. Reopen PowerShell, then check the commands below. The first launch needs internet access to fetch Node-RED. [Node.js downloads](https://nodejs.org/en/download) · [Mosquitto for Windows](https://mosquitto.org/download/)

```powershell
node.exe --version
npm.cmd --version
Get-Command npx.cmd, mosquitto.exe
```

If the Mosquitto installer placed the executable in its default directory and PowerShell cannot find it, add that directory to the current terminal’s PATH. Substitute the installation directory you chose if it differs. The child terminals opened below inherit this setting.

```powershell
$env:Path += ";$env:ProgramFiles\mosquitto"
Get-Command mosquitto.exe
```

## Prepare a classroom QR demo

For the desktop demo or ordinary phone website, skip directly to **Start the room**. For the Expo classroom website, install and build its browser assets first. Rebuild after changing the Expo client.

```powershell
npm.cmd --prefix native ci
npm.cmd --prefix native run build:web
```

## Start the room

Open PowerShell in the project root. **Choose exactly one** of these lines for the session you want.

| Session | Set this PowerShell variable | How to join |
| --- | --- | --- |
| Desktop | `$roomFlags = @()` | Open `http://127.0.0.1:8096/` on the host. Reserved simulated machines start automatically. |
| Phone browser | `$roomFlags = @('--lan')` | Open the printed LAN link on a phone on the same Wi-Fi. New residents can enroll at the phone entry. |
| Classroom QR | `$roomFlags = @('--lan', '--classroom')` | Open `http://127.0.0.1:8096/qr` on the host and scan it. The presenter triggers the wash in Node-RED. |

After setting `$roomFlags`, run the following block **in the same PowerShell window**. It starts Mosquitto and Node-RED in separate command windows and runs the resident HTTP server in the current window. All three use the same project directory. Node-RED and the resident server inherit a fresh, matching gateway key.

```powershell
$projectDir = (Get-Location).Path
$env:LAUNDRY_TEST_PORT = '8096'
$env:LAUNDRY_RESIDENT_GATEWAY_KEY = node.exe -p "require('node:crypto').randomBytes(32).toString('hex')"
New-Item -ItemType Directory -Path .runtime/node-red -Force | Out-Null
node.exe -e "require('./scripts/resident-flows.cjs').installResidentFlows('.runtime/node-red', 'nodered/laundry-loop-flows.json')"
if ($LASTEXITCODE -ne 0) { throw 'Could not prepare the Node-RED flows.' }

Start-Process -FilePath $env:ComSpec -WorkingDirectory $projectDir -ArgumentList '/d /k mosquitto.exe -c mosquitto.conf'
Start-Process -FilePath $env:ComSpec -WorkingDirectory $projectDir -ArgumentList '/d /k npx.cmd --yes --prefer-offline node-red --settings nodered/settings.cjs --userDir .runtime/node-red flows.json'
node.exe .\server.cjs @roomFlags
```

This uses the same broker configuration, Node-RED flows and HTTP entry point as the standard launcher. The native recipe invokes `npx.cmd` through `cmd.exe`, which Windows uses to run command scripts. Using `npm.cmd` in PowerShell also avoids relying on the execution policy for `npm.ps1`. [Node.js documentation on Windows command scripts](https://nodejs.org/api/child_process.html#spawning-bat-and-cmd-files-on-windows)

**Check readiness.** In another PowerShell window, run the commands below. Once the gateway is ready the second command returns three washer rows, `01`, `02` and `03`. Open the selected entry in a browser. In the classroom, sign in to reserve 03, trigger **Start wash · 10 s** in the Node-RED editor at `http://127.0.0.1:1886/`, and collect as the same resident. [Two-resident walkthrough](README.md#demonstrate-the-shared-room-with-two-residents)

```powershell
Invoke-RestMethod http://127.0.0.1:8096/health
(Invoke-RestMethod http://127.0.0.1:8096/state).washers | Select-Object washerId, status
```

**Stop or restart.** Press `Ctrl+C` in each of the three service windows; confirm termination if the command window asks. Close the two extra windows. Start the block again from the project root when switching modes. The manual Windows launch runs each service independently, so restart the Node-RED command in its own window if it exits. The live room retains its records in `.runtime/laundry.sqlite`.

## Run the software checks

Run the basic data, scoring and device-flow checks from the project root.

```powershell
npm.cmd --prefix native run verify
```

For the six-resident integration test, stop the desktop or classroom session. Start a single broker with `mosquitto.exe -c mosquitto.conf` in another terminal in the project root. In the test terminal, prepare the classroom assets as above, then run the following block. The test starts its own HTTP server, Node-RED process and temporary database. It takes a path to Node-RED’s JavaScript entry point so Node can launch it directly on Windows.

```powershell
npm.cmd install --prefix .runtime/test-tools --no-save --package-lock=false node-red
$env:MARK6_NODE_RED_EXECUTABLE = (Resolve-Path .runtime/test-tools/node_modules/node-red/red.js).Path
npm.cmd --prefix native run verify -- --gateway
Remove-Item Env:MARK6_NODE_RED_EXECUTABLE
```

Stop the test broker with `Ctrl+C`. To explore the standalone Expo browser preview, install the native dependencies and run `npm.cmd run native`. For Expo Go on a compatible phone, use `npm.cmd --prefix native run phone`. The standalone app starts in local simulation; the [Expo setup guide](native/README.md) explains how to point it at the shared Windows host.

## Use the PC to prepare the hardware

**Flash the ESP32 over USB.** Disconnect external 5 V from the ESP32, connect a Micro-USB data cable and close any serial monitor. Open Device Manager (`devmgmt.msc`) and look under **Ports (COM & LPT)**. Unplug and reconnect the board to identify its COM port. Install Python 3.10 or later for esptool 5, then run these commands from the project root. Replace `COM5` with the port you identified. The firmware is a merged image for the ESP32 DevKitC V4, written at offset `0x0000`. [ESP32 flashing guide](hardware/esp32/FLASHING.md) · [Espressif serial connection guide](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/get-started/establish-serial-connection.html) · [esptool installation](https://docs.espressif.com/projects/esptool/en/latest/esp32/installation.html)

```powershell
$serialPort = 'COM5'
py -3 -m venv .runtime/espflash-venv
& .\.runtime\espflash-venv\Scripts\python.exe -m pip install 'esptool>=5,<6'
& .\.runtime\espflash-venv\Scripts\python.exe -m esptool --chip esp32 --port $serialPort --baud 115200 write-flash 0x0000 .\hardware\esp32\LaundryLoop-ESP32.bin
```

**Deploy to the Raspberry Pi.** With SSH enabled on the Pi and OpenSSH Client available on Windows, transfer the [Pi deployment ZIP](hardware/pi5/LaundryLoop-Pi5.zip) using the commands below. Enter your actual Pi user and hostname or IP when prompted. After signing in, follow the [Pi setup and calibration instructions](hardware/README.md) on Raspberry Pi OS. The Pi reads the I²C sensors and measures drum weight. The Windows PC can open its resident site over the same network.

```powershell
$piTarget = Read-Host 'Pi username@hostname or username@IP'
scp.exe .\hardware\pi5\LaundryLoop-Pi5.zip "${piTarget}:"
ssh.exe $piTarget
```

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `npm.ps1` cannot run, or startup reports `spawn EINVAL` | Use `npm.cmd` for the documented npm commands and use the three-process recipe above for the live room. |
| The page opens but shows that Node-RED is unavailable | Check the Node-RED terminal for **Started flows**. Check that both services were launched from the same prepared PowerShell session, then retry `/state`. |
| The host works but a phone cannot join | Use phone or classroom mode, join the same Wi-Fi and compare the printed LAN address with the host’s Wi-Fi IPv4 address in `ipconfig`. On a trusted private network, allow the resident HTTP service through Windows Firewall on TCP `8096`. Node-RED `1886` and MQTT `18886` are host-local. |
| A port is already in use on a second launch | Check the previous service windows. `Get-NetTCPConnection -State Listen -LocalPort 8096,1886,18886` shows the owning process IDs. Stop the previous Laundry Loop session before launching again. |
| The iPhone or a sensor is the target | Windows can host a room for an iPhone browser or Expo Go. Building the native iPhone Xcode project requires macOS. Run I²C probing and load-cell calibration on the Pi. |

The PowerShell examples passed syntax checks, and the checksum and extraction steps reproduced all 255 archived files. The same three service processes also returned three washers and accepted a demo login on the development host. Native Windows startup and shutdown, phone access through Windows Firewall and COM-port flashing still need a Windows machine for end-to-end acceptance. [Project verification](README.md#verify-the-software-and-the-assembled-unit)
