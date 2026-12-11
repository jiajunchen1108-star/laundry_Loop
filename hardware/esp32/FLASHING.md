# ESP32 Firmware Flashing Guide

Target board: **ESP32 DevKitC V4 / ESP32-WROOM-32E**. The prebuilt binary is compiled from [Esp32Actuator.ino](Esp32Actuator/Esp32Actuator.ino) using Arduino ESP32 (**ESP32 Dev Module**) with flash parameters **4 MB, DIO, 40 MHz**.

## Flash the merged binary image

1. Use [LaundryLoop-ESP32.bin](LaundryLoop-ESP32.bin). This merged image flashes at offset **`0x0000`** and includes the bootloader, partition table, boot app data and firmware application.
2. Disconnect external `5 V` power from the ESP32 before connecting a Micro-USB data cable to your computer. Identify the serial port and close any open serial monitor.
3. From `hardware/esp32/`, replace `PORT` below with your serial device and flash with **esptool 5**. If flashing stalls at `Connecting…`, hold **BOOT**, tap **EN**, and release **BOOT** once transfer starts. [Espressif esptool basic commands](https://docs.espressif.com/projects/esptool/en/latest/esp32/esptool/basic-commands.html) · [DevKitC V4 user guide](https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html)

```sh
python3 -m esptool --chip esp32 --port PORT --baud 115200 write-flash 0x0000 LaundryLoop-ESP32.bin
```

Unplug USB before reconnecting external `5 V` power. The momentary button connects to **GPIO32**, the work LED to **GPIO25**, and the MOSFET motor gate drive to **GPIO23**. Pressing the button once runs both the LED and motor for **10 seconds** before shutting off automatically. Holding the button down triggers only a single cycle until released.

To build and upload from source instead, open [Esp32Actuator.ino](Esp32Actuator/Esp32Actuator.ino) in Arduino IDE, select **ESP32 Dev Module** and your serial port, set Flash Mode / Frequency / Size to **DIO / 40 MHz / 4 MB**, and click **Upload**. [SHA-256 checksums](../SHA256SUMS.txt)
