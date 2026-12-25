"""Pack the two Price et al. (2024) adiabatic Phantom runs for the local event."""
import hashlib
import math
from pathlib import Path
import struct
import sys
import zipfile

OUTPUT = Path(__file__).resolve().parents[1] / 'public/assets/tidal'
COUNT = 24576
SOURCES = {1: '9be9267e453249a1cb3fb4c8247aa4ab', 5: '26120fdccb4c3a5e36856ac1e5122e1b'}


def record(stream):
    size, = struct.unpack('<I', stream.read(4))
    data = stream.read(size)
    if struct.unpack('<I', stream.read(4))[0] != size:
        raise ValueError('Bad Fortran record')
    return data


def snapshot(stream):
    record(stream)
    assert record(stream).startswith(b'FT:Phantom')
    header = {}
    for fmt in 'ibhiqdfd':
        count, = struct.unpack('<i', record(stream))
        if count:
            names = record(stream)
            values = struct.unpack(f'<{count}{fmt}', record(stream))
            for i, value in enumerate(values):
                header[names[16*i:16*i+16].strip()] = value
    blocks, = struct.unpack('<i', record(stream))
    for _ in range(blocks):
        record(stream)
    n = header[b'nparttot']
    day = header[b'time'] * header[b'utime'] / 86400
    fields = {}
    # Stratify over the file. Particle order is not assumed to persist across dumps.
    indices = [((2*i+1)*n)//(2*COUNT) for i in range(COUNT)]
    for _ in range(24):
        name = record(stream).strip()
        data = record(stream)
        if name in (b'x', b'y', b'z', b'vx', b'vy', b'vz', b'u', b'h'):
            stride = len(data)//n
            one = struct.Struct('<d' if stride == 8 else '<f')
            fields[name] = [one.unpack_from(data, i*stride)[0] for i in indices]
        if name == b'h':
            break
    origin = [sum(fields[k])/COUNT if day == 0 else 0 for k in b'x y z'.split()]
    out = bytearray(struct.pack('<4f', day, *origin))
    radii = []
    for row in zip(*(fields[k] for k in b'x y z vx vy vz u h'.split())):
        x, y, z, vx, vy, vz, u, h = row
        radii.append(math.hypot(x, y, z))
        # Signed logarithmic coordinates in GM/c², velocities in c, log thermal energy.
        out.extend(struct.pack('<3h3bB', *(round(2000*math.asinh(q)) for q in (x-origin[0],y-origin[1],z-origin[2])),
                               *(round(25*math.asinh(q*100)) for q in (vx,vy,vz)),
                               max(1,min(255,round(16*(16+math.log10(max(u,1e-16)))))) if h>0 else 0))
    radii.sort()
    print(round(day, 2), [round(radii[int(COUNT*p)], 2) for p in (0,.01,.1,.5,.95)],
          [round(sum(fields[k])/COUNT,5) for k in b'x y z vx vy vz'.split()], flush=True)
    return day, out


def pack(beta, path):
    with open(path, 'rb') as f:
        digest = hashlib.md5(usedforsecurity=False)
        for block in iter(lambda: f.read(2**20), b''):
            digest.update(block)
        if digest.hexdigest() != SOURCES[beta]:
            raise ValueError('Expected Zenodo record 11438154 v1')
    frames = []
    with zipfile.ZipFile(path) as archive:
        for name in sorted(archive.namelist()):
            if '/tde_' in name and name[-5:].isdigit():
                with archive.open(name) as stream:
                    frames.append(snapshot(stream))
    assert len(frames) == 10 and frames[0][0] == 0
    data = struct.pack('<4sII', b'TDE1', COUNT, len(frames))
    (OUTPUT / f'beta{beta}.bin').write_bytes(data + b''.join(frame for _, frame in sorted(frames)))


if __name__ == '__main__':
    pack(int(sys.argv[1]), sys.argv[2])
