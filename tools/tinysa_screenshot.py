#!/usr/bin/env python3
"""Save the tinySA screen as a PNG over USB: tinysa_screenshot.py [file.png] [port]

Uses the "capture" console command (raw RGB565, 320x240 on the tinySA basic,
480x320 on the Ultra). Needs only pyserial.
"""
import glob, struct, sys, time, zlib
import serial


def png(path, w, h, rgb):
    def chunk(t, d):
        c = t + d
        return struct.pack('>I', len(d)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)
    raw = b''.join(b'\0' + rgb[y * w * 3:(y + 1) * w * 3] for y in range(h))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0))
                           + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else time.strftime('tinysa-%Y%m%d-%H%M%S.png')
    ports = [sys.argv[2]] if len(sys.argv) > 2 else sorted(glob.glob('/dev/cu.usbmodem*'))
    if not ports:
        sys.exit('No /dev/cu.usbmodem* port found.')
    s = serial.Serial(ports[0], 115200, timeout=3)
    s.reset_input_buffer()
    s.write(b'version\r')
    time.sleep(0.3)
    ultra = b'ZS4' in s.read(s.in_waiting) or b'Ultra' in s.read(0)
    w, h = (480, 320) if ultra else (320, 240)
    s.reset_input_buffer()
    s.write(b'capture\r')
    s.read_until(b'capture\r\n')
    data = b''
    while len(data) < w * h * 2:
        d = s.read(w * h * 2 - len(data))
        if not d:
            sys.exit(f'Timeout after {len(data)} bytes.')
        data += d
    s.read_until(b'ch>')
    rgb = bytearray()
    for (v,) in struct.iter_unpack('>H', data):
        r, g, b = v >> 11, (v >> 5) & 63, v & 31
        rgb += bytes(((r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2)))
    png(out, w, h, bytes(rgb))
    print(f'Saved {out} ({w}x{h}) from {ports[0]}')


if __name__ == '__main__':
    main()
