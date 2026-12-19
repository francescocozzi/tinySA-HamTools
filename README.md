# tinySA HamTools

Firmware for the **tinySA basic** (the original model) with a simple list
menu for radio amateurs on top of the official tinySA firmware. Every
function of the instrument is still there: one entry gives the classic
screens back, and the classic menu has a way back to the simple one.

It is a fork of [erikkaashoek/tinySA](https://github.com/erikkaashoek/tinySA)
(v1.4-345). The idea of simple, task-oriented screens comes from
[NanoVNA-DipStick](https://github.com/HamRadioDude/NanoVNA-DipStick) and from
the author's
[NanoVNA-V2Plus4-AntennaCheck](https://github.com/francescocozzi/NanoVNA-V2Plus4-AntennaCheck).

> **Unofficial firmware.** Use it at your own risk. The tinySA updates through
> the DFU loader in the ROM of its processor, so the official firmware can
> always be written back.

## Screenshots

Captured from a tinySA basic over USB with `tools/tinysa_screenshot.py`; the
signal is the 30 MHz CAL output of the tinySA itself, on the LOW input.

<table>
<tr>
<td><img src="doc/hamtools/main-menu.png" width="320"><br><b>Main menu</b> at power-on.</td>
<td><img src="doc/hamtools/tx-check.png" width="320"><br><b>Transmitter check</b>: carrier, harmonics in dBc, worst spur.</td>
</tr>
<tr>
<td><img src="doc/hamtools/find-signal.png" width="320"><br><b>Find signal</b> over the whole LOW input.</td>
<td><img src="doc/hamtools/generator.png" width="320"><br><b>Generator</b> on the LOW output.</td>
</tr>
<tr>
<td><img src="doc/hamtools/band-spectrum.png" width="320"><br><b>Band spectrum</b>: pick a band, then OPEN.</td>
<td></td>
</tr>
</table>

## What it does

At power-on the instrument shows the **MAIN MENU**:

| Entry | What it does |
|---|---|
| **Transmitter check** | Finds the carrier on the LOW input (1-350 MHz) and measures its frequency and power (dBm and W), the level at the input of the tinySA, harmonics 2 to 5 in dBc and the worst spur. Green below -40 dBc (a reference, not a rule). The external attenuator is set on the screen (0-70 dB) and added to every reading. |
| **Find signal** | The strongest signal in an amateur band (IARU Region 1, 160 m to 70 cm) or over the whole LOW or HIGH input, with frequency and level. The HIGH input is used above 350 MHz. |
| **Generator** | A CW signal on the LOW output, 0.1 to 350 MHz, with frequency and level on the jog and a chosen step. The output stops when you go back to the menu. |
| **Band spectrum** | Pick a band and the classic spectrum opens on it, with the band limits marked. |
| **Theme** | Dark (the original colours), Day (white background, for the sun) or Night (red only). Each OPEN moves to the next one. The theme also applies to the classic screens and is saved with the configuration. |
| **Full instrument** | The classic tinySA screens and menus. **SIMPLE MENU**, the first item of the classic menu, comes back. |

The jog moves and changes values, a push opens or picks; the keys at the
bottom of each screen do the same by touch.

## Companion web page

Open https://francescocozzi.github.io/tinySA-HamTools/ in Chrome, Edge or Opera on a computer, connect the tinySA with USB and press **Connect**. Nothing to install (Web Serial). English and Italian.

Every measuring tool has the same guide: what you need, a connection drawing, safety checks, steps to tick, how to read the result and the limits of the measurement.

- **Transmitters**: every tool shows the level expected at the tinySA input from the power and the attenuation you write, and refuses to measure above +10 dBm.
  - transmitter report (carrier, power, harmonics up to 960 MHz, strongest spur; print or CSV), with a reference to compare before and after a change;
  - frequency drift over 1-30 minutes, in Hz and ppm;
  - channel power, occupied bandwidth (99 %) and adjacent channel power, for FM and wide modes;
  - spurious emissions mask from 1 to 960 MHz against your limit line in dBc;
  - power ramp: power and harmonics at each power setting, to see compression.
- **Signals and spectrum**: spectrum with amateur band presets, max hold, marker, CSV and PNG; band monitor with a waterfall and a table of the signals seen (level, presence, last seen); local noise (QRM) survey band by band in three steps (50 Ω load, antenna with everything off, antenna with a suspect device on); field strength and fox hunting with a level bar, peak, a tone that follows the signal and dBµV/m from the antenna factor.
- **Signal generator** (memories, sweeps and sensitivity are experimental): CW on the LOW output with memories, a slow frequency sweep and level steps; receiver sensitivity with the attenuator sums, levels in µV and a table of what you hear. A badge in the header shows while the output is on.
- **Instrument**: remote control (the screen of the tinySA in the page, click to touch), firmware update from the browser over WebUSB with the DFU bootloader (tested in Opera on macOS; erases only the firmware pages, verifies by reading back, can save a backup of the whole flash first), screen capture and the command console.
- **With a noise source** (experimental; the tinySA basic has no tracking generator): filters and duplexers (insertion loss, -3/-20 dB bandwidth, rejection at a frequency), cable loss per band, and antenna SWR for those who have a reflection bridge. Reference first, then the measurement, averaged in power over several sweeps.
- **Calculators** (no tinySA needed): signal levels (dBm, W, V, µV, dBµV, S units), attenuator for a transmitter, π and T pads with E24 values, SWR and return loss, coax loss, antenna and stub lengths, harmonics of a frequency.
- **Instrument**: screen capture, console with every firmware command.
- **Log**: measurements saved in the browser with notes and station details; print the ones you need, export or import as JSON.

The page is in `docs/` (plain HTML, CSS and JavaScript, no build step).

## Measuring a transmitter safely

The tinySA basic takes at most **+10 dBm** at its input. A 5 W transmitter is
+37 dBm: always use an attenuator (or a dummy load with a sampling port) rated
for the power, set its value with **ATT**, and start with the lowest power of
the radio. The screen shows the level at the tinySA input: yellow above
-10 dBm (the tinySA starts adding harmonics of its own), red above 0 dBm.

## Compatibility

- **tinySA basic** (STM32F072): tested on hardware v0.3.
- **tinySA Ultra / Ultra+**: not supported. The simple screens are built only
  for the basic model; the Ultra code of the upstream firmware is untouched.

## Limits

- The frequency reading is good to about +-1.5 kHz (the narrowest sweep uses
  the automatic RBW).
- Attenuator, band and generator settings are not kept across power-off.
- Only the LOW input is used by the transmitter check, so harmonics above
  350 MHz are not measured (shown as "above 350 MHz").
- Flash is almost full. To make room, three features of the official firmware
  are disabled: the audio listen mode (`__LISTEN__`), the editor of the
  level correction tables (`__CURVE_EDIT__`; correction saved before keeps
  working) and the channel power measurement (`__CHANNEL_POWER__`; the
  companion page measures channel power, occupied bandwidth and adjacent
  channels).

## Languages

English by default; Italian with `UI_LANG=it`. The texts are in
`app_lang.h` (English) and `app_lang_it.h` (Italian), with the same keys and
the same placeholders. The font has no accented letters.

## Building

Use **Arm GNU Toolchain 11.3.Rel1** exactly, as the upstream firmware asks:
parts of the firmware depend on how fast the code runs, and other versions
show noise or fail the self test.

```
git submodule update --init
make TARGET=F072                 # English
make clean && make TARGET=F072 UI_LANG=it   # Italian
```

The binary is `build/tinySA.bin`.

## Flashing

1. Put the tinySA in DFU mode: CONFIG -> MORE -> DFU, or switch it on with
   the jog pushed. The screen stays dark.
2. Write the firmware with [dfu-util](https://dfu-util.sourceforge.net/):
   ```
   dfu-util -a 0 -d 0483:df11 -s 0x08000000:leave -D tinySA.bin
   ```
3. Coming from a much older firmware, the configuration is reset: redo the
   touch calibration and the LEVEL CAL (CAL output to LOW input with a short
   cable), then run the SELF TEST.

To keep a copy of what is on the instrument before flashing, read the whole
flash in DFU mode:
```
dfu-util -a 0 -d 0483:df11 -s 0x08000000:131072 -U backup.bin
```

## Tools

`tools/tinysa_screenshot.py` saves the screen as a PNG over USB
(needs `pyserial`).

## Licence and credits

GPL v3, as the upstream firmware. Thanks to Erik Kaashoek and the tinySA
contributors for the firmware this builds on, and to HamRadioDude for
NanoVNA-DipStick. The original README is in `README.upstream.md`.

73 de IZ7KHR
