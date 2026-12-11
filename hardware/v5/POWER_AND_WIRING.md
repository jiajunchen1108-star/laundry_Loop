# V5 Standoffs, Power Distribution and Wiring

Use the [system overview](hardware-system-overview.svg) to identify each power branch and the [pin wiring diagram](v5-wiring-schematic.png) to trace the connections listed below.

## Standoffs and mounting dimensions

| Location | Specification | Qty |
| --- | --- | ---: |
| Baseplate to Raspberry Pi 5 | **M2.5 × 12 female-female hex brass standoff** (`M2.5 × 0.45` through-threaded, 4–4.5 mm across flats). | 4 |
| Raspberry Pi 5 to C30D SE | **M2.5 × 25+5 male-female hex brass standoff** (25 mm body, 5 mm male thread, ≥5.5 mm internal `M2.5` thread depth). | 4 |
| Underside of baseplate | **M2.5 × 6 ISO 4762 socket head cap screw**. | 4 |
| Top of C30D SE | **M2.5 × 6 ISO 4762 socket head cap screw** paired with `piCounterboreWasher.stl` (6.4 mm OD, 3.9 mm thickness). [Bossard ISO 4762 dimensions](https://www.tme.eu/Document/f588c4844c860e816e04d785a18a41e1/BN610.pdf#page=1) | 4 each |

1. Fasten the four lower 12 mm standoffs from beneath the baseplate with M2.5 × 6 socket head cap screws (~**2.7 mm** thread engagement).
2. Seat the Raspberry Pi 5 PCB (~1.6 mm thick). Thread the four 25+5 mm standoffs through the Pi mounting holes into the lower standoffs (~**3.4 mm** engagement, leaving ~**5.9 mm** clearance between upper and lower screw tips inside the 12 mm standoff). Hold the lower standoff with a thin wrench while tightening so it does not spin.
3. Connect the I²C header leads to the Pi **before** mounting the C30D SE board on top. Place the four counterbore washers flat against the C30D SE PCB with counterbores facing up; M2.5 × 6 screws engage ~**3.2 mm** into the upper standoffs with screw heads recessed ~**0.2 mm** below the washer top. Verify component clearance within Ø6.4 mm around each hole and tighten gently.

- Bare Pi 5 PCB: **85 × 56 mm** (Ø2.7 mm mounting holes). C30D SE outline: **85.5 × 57.5 mm**. Both boards share the **58 × 49 mm** hole pattern fastened with M2.5 hardware. Baseplate holes: **4 × Ø3.0 mm through** with coaxial **Ø5.4 × 2.7 mm flat counterbores** underneath. The Pi sits **12 mm** above the baseplate with **25 mm** clear board-to-board spacing, placing the C30D SE underside at **38.6 mm** above the baseplate top. [Raspberry Pi 5 mechanical drawing](https://pip-assets.raspberrypi.com/categories/892-raspberry-pi-5/documents/RP-008347-DS-1-raspberry-pi-5-mechanical-drawing.pdf?disposition=inline) · [C30D SE dimensions](https://shop.lucsysrobotics.com/products/c10b-c30d-se-c30d-robot-controller-boards)
- Measured from the front-left outer corner of the baseplate (`+X` right, `+Y` rear), the four hole centers are **(76, 119.5), (134, 119.5), (76, 168.5), (134, 168.5) mm**. On the rear panel, the upper **25 × 13 mm** cutout aligns with the C30D SE `5 V` USB-C output and the lower **25 × 14 mm** cutout aligns with the Pi 5 USB-C power input. Remove the rear wire cover before plugging in a **dual right-angle (`90°`) USB-C cable rated ≥3 A** (~16 cm flexible jacket, 3 mm OD, 8 mm bend radius; plug projection ≤12 mm behind the rear panel, cross-section ≤14 × 8 mm). [Rear wire bay view](model/rear-wire-bay.png)
- Orient the C30D SE black **Main switch** toward the left side of the cabinet (viewed from the front) so it is accessible through the **32 × 26 mm** side window. Route the two battery input leads downward toward the lower clip inside the service hatch, preserving the **Ø18 mm** finger access channel. [C30D SE interface layout](https://cdn.shopify.com/s/files/1/0777/8159/8407/files/12-c30d-se-interface-details.png?v=1795680997)
- Seat the E326S battery (**88.6 × 61.6 × 24 mm**) vertically from above into the left baseplate slot (**25.0 × 89.6 mm**), with the 88.6 mm length running front-to-back, 61.6 mm height upright, and leads exiting toward the rear panel. Before lowering the outer shell, secure the pack with two **2.5 × 250 mm** cable ties routed through the **3.8 × 7.0 mm** slots and recessed underside channels as detailed under [Battery retention slot](#battery-retention-slot).

## GPIO header routing and enclosure assembly

1. With power disconnected and the Pi mounted on its lower standoffs, plug the four straight 2.54 mm female DuPont leads of the merged I²C harness onto physical pins **1, 3, 5, 6**. Bend the wires forward off the header and anchor them to the right-side baseplate tie mount. Route the load-cell ADC branch along the left baseplate channel **behind the load cell and drum cradle**.
2. Confirm all header connectors are fully seated and low-profile before installing the C30D SE board above them (vertical pull-off travel is constrained once the top board is in place). After closing the shell, the side window operates the C30D SE main switch without exposing the GPIO pins, while the rear service hatch gives access to the two inline sensor connectors. See [Sensor replacement sequence](#sensor-replacement-sequence) for maintenance.
3. Before lowering the outer shell, tuck the LIS3DH branch inward. Once the shell rests on the baseplate, reach through the open front aperture to lay the LIS3DH cable into the two right-wall guide channels and secure it with thin cable ties (tie heads facing inward). Coil slack gently at the lower-right front corner before attaching the front and rear panels, checking that no wires cross panel seams or corner bosses. Route the main GPIO trunk past the magnetic screw at the right edge of the rear hatch and above the sensor extensions to meet the two inline plugs along the top lip of the hatch. Press the empty drum lightly and close the rear door to verify zero interference with the cradle, fasteners or power leads.

[Raspberry Pi 5 mechanical drawing](https://pip-assets.raspberrypi.com/categories/892-raspberry-pi-5/documents/RP-008347-DS-1-raspberry-pi-5-mechanical-drawing.pdf?disposition=inline)

## Inline service-hatch connectors

The blue **LIS3DH** and yellow **NAU7802** inline connectors rest along the upper lip of the rear service hatch, with the battery's DC5521 barrel connector centered in the opening. Both sensor branches use **1.25 mm 4-pin Molex PicoBlade** housings (plug **51047-0400**, receptacle **51021-0400**), color-coded for identification. [Molex PicoBlade drawing](https://www.molex.com/content/dam/molex/molex-dot-com/products/automated/en-us/salesdrawingpdf/510/51047/510470400_sd.pdf)

1. Before fitting the rear panel, anchor each cable root through the upper tie holes with a **2 mm nylon tie** (head inside the cabinet), keeping the two branches separate. Attach a releasable soft tie wrap to each fixed tie.
2. Leave **35–40 mm** of service slack on **both the Pi side and sensor side** of each inline connector (~74 mm Pi-side and ~82 mm sensor-side total lead length from anchor tie to housing entry, including bend radius), folded inward underneath the plugs.
3. For maintenance, power off, open the rear hatch, undo one soft wrap, pull the connector body ~**28 mm** outside the hatch opening, and unmate by gripping both housings. After remating, tuck the service loops back inside the hatch frame and re-secure the soft wrap.

## Single-battery power tree

```text
E326S battery pack (DC 5.5 × 2.1 mm, 9–12.6 V)
  └─ 4 A inline fuse & master power switch
        ├─ C30D SE power input → dedicated 5 V USB-C output → Raspberry Pi 5
        ├─ Buck converter 1 (trimmed to 5.0 V) → ESP32 DevKitC 5V / GND
        └─ Buck converter 2 (trimmed to 3.0 V) → 3 V vibration motor & AO3400A driver
```

The E326S label specifies **10.8 V nominal, 2,550 mAh, 6 A continuous discharge**, well within the C30D SE's **6–17 V** input range. Supply the Pi 5 from the C30D SE dedicated `5 V` USB-C output using a ≥3 A short cable (a headless Pi 5 without USB peripherals runs reliably within **5 V / 3 A**). Wiring both buck converters directly in parallel from the battery switch isolates motor start transients from the Pi's `5 V` rail. All three branches share a common star ground. [C30D power port reference](https://static1.squarespace.com/static/5e76e0c52a318c0c1a850442/t/63f5a800f40374568d9880b3/1677043748600/Module%2B2%2B-%2BEnvironment%2BSetup.pdf#page=21) · [Raspberry Pi 5 power specifications](https://www.raspberrypi.com/documentation/computers/sbcs.html)

Verify barrel-plug polarity with a multimeter before connecting `VIN+ / GND`. Trim the two buck converters open-circuit to **5.0 V** and **3.0 V** respectively before attaching loads. Verify Pi 5 voltage stability across repeated motor start/stop cycles. Never connect USB power and external `5 V` to the ESP32 simultaneously. Always shut down Raspberry Pi OS cleanly before switching off master power.

The C30D SE side-window switch controls only the Pi 5 rail; the master switch controls the entire battery bus including both buck converters.

## Rear-hatch charging and diagnostics

- Open the lower-right rear hatch to access the **E326S native DC 5.5 × 2.1 mm female jack** stowed beside the lower inner clip. Charge only with the matched external charger after verifying ratings and polarity against the battery label.
- During operation, the internal male DC5521 power plug mates with the battery jack ahead of the 4 A fuse and master switch. Pull the mated pair gently out of the hatch to probe battery voltage if needed.
- To charge: shut down the Pi 5, turn off the master switch, open the rear hatch, unplug the internal male power lead from the battery's female jack, and connect the external charger directly. Reconnect the internal plug and stow the harness before closing the hatch.

## Cycle detection overview

A single press of the front-panel Start button makes the ESP32 drive the vibration motor and work LED simultaneously for **10 seconds**. The Pi 5 detects sustained vibration on the LIS3DH across consecutive **0.25-second windows** and reports `washing` to the local Laundry Loop server. Once the motor stops and three consecutive 0.25 s windows confirm quiet vibration and stable weight, the Pi reports `finished` (`Awaiting pickup`). Removing the cloth brings the tared net weight stably within **±8 g**, automatically recording `0 g` pickup and returning the washer to `Available`.

## Signal pinout

Both Adafruit sensor breakouts use **4-pin JST-SH 1.0 mm (STEMMA QT)** connectors. Cut a **400 mm dual-ended STEMMA QT cable (Adafruit 5385)** in half and extend each pigtail with flexible 4-core wire to its Molex PicoBlade inline connector (~**0.65 m** for the LIS3DH branch and ~**0.24 m** for the NAU7802 branch, including 40 mm service slack). Solder and insulate each conductor in a fixed strain-relieved zone, verify pin-to-pin continuity across both PicoBlade halves, and terminate the Pi trunk in 2.54 mm female DuPont connectors. Probe both addresses on standard **100 kHz I²C** on initial power-up. [STEMMA QT technical specs](https://learn.adafruit.com/introducing-adafruit-stemma-qt/technical-specs)

| Component | Connections |
| --- | --- |
| Momentary button (**ONPOW GQ12-AF-10/J/S**) | Contacts between ESP32 **GPIO32** and `GND` (normally open, closes on press). |
| Work LED (**Kingbright WP7113GD**) | ESP32 **GPIO25** → **330 Ω** → LED anode (long lead); cathode (short lead) → `GND`. |
| Low-side MOSFET driver (**AO3400A**) | ESP32 **GPIO23** → **100 Ω** → Gate (`G`), with **10 kΩ** from `G` to `GND`. Source (`S`) → `GND`; Drain (`D`) → motor `−`. Motor `+` → **3.0 V**. Flyback diode **SS14** across motor (striped cathode to `+`). |
| **Adafruit 2809 LIS3DH & Adafruit 4538 Rev C NAU7802** | Parallel on Pi 5 I²C bus 1: STEMMA QT Red (`3.3 V`) → physical pin **1**, Blue (`SDA`) → pin **3** (`GPIO2`), Yellow (`SCL`) → pin **5** (`GPIO3`), Black (`GND`) → pin **6**. Addresses: LIS3DH `0x18`, NAU7802 `0x2A`. [LIS3DH pinouts](https://learn.adafruit.com/adafruit-lis3dh-triple-axis-accelerometer-breakout/pinouts) · [NAU7802 Rev C pinouts](https://learn.adafruit.com/adafruit-nau7802-24-bit-adc-stemma-qt-qwiic/pinouts) |
| **Tianjin Lijing 6012 load cell → NAU7802 terminal block** | Red → `E+`, Black → `E−`, Green → `A+`, White → `A−` (`B+` / `B−` unused). Verify against load-cell datasheet. |

Although the 6012 load cell is nominally rated for **5–12 V DC** excitation, this prototype powers the bridge from the NAU7802's on-board regulated excitation (`E+` / `E−` in a **3.3 V** system; at `3.0 V` excitation and `1 mV/V` sensitivity, **8 g** corresponds to ~**4.8 µV**). Never apply external `5 V` to `E+`. Always validate repeatability and zero return on the assembled unit after routing and tying down the 400 mm load-cell cable clear of the flexing beam section. [6012 load cell specs](https://www.labloadcell.com/6012-high-precision-load-mini-cell-load-cell-5kg-0-5kg-1kg-2kg10kg-20kg-micro-load-cell-mini-sensor-weight-product/) · [Sensor wire guide cross-section](model/sensor-wire-guides.png) · [Raspberry Pi GPIO pinout](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html)

## Mechanical & electrical acceptance checks

1. Verify print tolerances, outer shell fit, door hinge travel, all eight M2.5 brass standoffs and dual battery ties, ensuring USB-C plugs and C30D SE components clear the drum and rear cover.
2. Press the drum lightly to confirm **0.8–1.0 mm** travel before the four overload-stop screws engage. Tare the closed empty drum at rest, test repeatability with **50 g and 200 g** weights, and confirm zero return within **±8 g** (demo cloth load: **30–200 g**).
3. Verify button continuity, LED polarity, `3 V` motor start/stop and `3.3 V` sensor rails, comparing vibration levels empty vs. loaded with dry cloth.

## Battery retention slot

The E326S (**88.6 × 61.6 × 24 mm**) sits upright inside the **25.0 × 89.6 mm** baseplate pocket (5 mm retaining walls, 0.50 mm nominal per-side clearance).

1. Before fitting the outer shell, pre-thread two **2.5 × 250 mm** nylon cable ties through the **3.8 × 7.0 mm** slots and underneath the recessed bottom channels.
2. Seat the battery with leads exiting toward the rear, loop both ties over the top face with buckle heads positioned on the **inward-facing side** (~5.5 × 5.5 × 5.2 mm head envelope, tails trimmed to 0–3 mm pointing downward; ≥1.2 mm shell drop clearance verified in CAD), and cinch snugly while leaving a strain-free bend on the battery leads.

## Sensor replacement sequence

Before servicing either sensor, shut down Raspberry Pi OS, turn off the master switch, and unplug the DC5521 battery connector inside the rear hatch.

### LIS3DH (front panel)

1. Remove the detergent drawer and the four front-panel **M3 × 14** screws. Pull the front-panel and door assembly straight forward ~**22 mm** while supporting it. Grip the **JST-SH 4-pin** plug housing at the bottom of the LIS3DH and pull downward to unmate, then disconnect the three 2-pin quick-disconnects for the button, LED and motor.
2. Lay the front panel on a workbench, loosen the two **M2 × 6** screws with a **1.5 mm hex driver** (retaining the flat washers), and lift the PCB straight off. Align diagonal holes first when reinstalling.

### NAU7802 (baseplate)

1. Pull the front panel forward **22 mm**, unmate the LIS3DH JST-SH plug and three front-panel 2-pin connectors, and set the front panel aside to expose the two right-wall harness ties; release or cut those ties.
2. Remove the **M3 × 16** and **M3 × 18** screws on the rear USB-C wire cover and unplug the short USB-C jumper. Through the rear hatch, release the soft wraps, unmate both PicoBlade I²C inline connectors, remove the four rear-panel **M3 × 14** screws, and shift the rear panel back ~**8 mm**.
3. Remove the four bottom **M3 × 14** shell screws (retaining the four rigid spacers) and lift the outer shell straight up; the Pi 5, C30D SE, battery and drum remain on the baseplate.
4. Unmate the rear-facing **JST-SH 4-pin** plug on the NAU7802, label and unscrew the four load-cell leads, remove the two **M2 × 6** mounting screws and washers with a **1.5 mm hex driver**, and lift out the board. Re-calibrate the empty drum after reassembly.
