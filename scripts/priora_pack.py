"""Lossless transport for R5 bodies and the R14 Roadster. No mesh/animation changes.

python3 scripts/priora_pack.py pack source.glb path/to/Priora-R5-High.glb.pack
python3 scripts/priora_pack.py unpack path/to/Priora-R5-High.glb.pack car.glb

The High Priora stream is split after gzip into four ordered parts. The original GLB
JSON and padding are preserved. Only dense, little-endian arrays are filtered.
"""
import argparse
import gzip
import json
import struct
import sys
from array import array
from pathlib import Path

HEAD = struct.Struct('<4sI')
FIELD = struct.Struct('<IIBBBx')  # file offset, rows, word bytes, columns, codec
MAGIC = b'APD5'
NEG_ZERO = -(1 << 31)
UINT = {1: 'B', 2: 'H', 4: 'I'}


def words(code, data):
    v = array(code)
    v.frombytes(data)
    if sys.byteorder != 'little':
        v.byteswap()
    return v


def encode(data):
    magic, version, length, size, kind = struct.unpack_from('<4s4I', data)
    if (magic, version, length, kind) != (b'glTF', 2, len(data), 0x4e4f534a):
        raise ValueError('Expected a complete GLB 2.0')
    meta = json.loads(data[20:20+size])
    base = 28+size
    payload, directory = bytearray(data), bytearray()
    last = base
    # GLBs with embedded artwork may have unfiltered image views ahead
    # of their accessors. Store the directory in ascending byte order.
    ordered = sorted(meta['accessors'],key=lambda a: meta['bufferViews'][a['bufferView']].get('byteOffset', 0))
    for i, a in enumerate(ordered):
        view = meta['bufferViews'][a['bufferView']]
        n = a['count']
        start = base + view.get('byteOffset', 0)
        end = start + view['byteLength']
        width = {5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}[a['componentType']]
        stride = (end-start)//(width*n)
        if (a.get('byteOffset') or 'sparse' in a or
                start < last or start % width or not 1 <= stride <= 4 or
                width*n*stride != end-start or end > len(data)):
            raise ValueError('Unsupported buffer view '+str(i))
        last = end
        raw = data[start:end]
        v = words(UINT[width], raw)
        mode = int(width != 1)
        if a['componentType'] == 5126:
            # Try a 10 micron lattice ONLY if the original float bytes,
            # including the sign of zero, round-trip exactly. The authored
            # cockpit typically falls through to bitwise integer deltas.
            f = words('f', raw)
            integers = [NEG_ZERO if u == 0x80000000 else round(x*100000) for u, x in zip(v, f)]
            test = array('f', (-0.0 if x == NEG_ZERO else x/100000 for x in integers))
            if test == f and all(NEG_ZERO <= x < (1 << 31) for x in integers):
                mode, v = 2, integers
        directory += FIELD.pack(start, n, width, stride, mode)
        mask, sign = (1 << (width*8))-1, 1 << (width*8-1)
        for col in range(stride):
            lane = v[col::stride]
            if mode:
                previous = 0
                codes = array(UINT[width])
                for x in lane:
                    delta = (x-previous+sign & mask)-sign
                    codes.append((delta << 1) ^ (delta >> 31))
                    previous = x
                if sys.byteorder != 'little':
                    codes.byteswap()
                lane = codes
            encoded = lane.tobytes()
            for b in range(width):
                p = start+(col*width+b)*n
                payload[p:p+n] = encoded[b::width]
    return HEAD.pack(MAGIC, len(directory)//FIELD.size) + directory + payload


def decode(data):
    magic, count = HEAD.unpack_from(data)
    base = HEAD.size+count*FIELD.size
    if magic != MAGIC or base+28 > len(data):
        raise ValueError('Bad APD5 header')
    out = bytearray(data[base:])
    last = 28
    for i in range(count):
        start, n, width, stride, mode = FIELD.unpack_from(data, HEAD.size+i*FIELD.size)
        size = n*width*stride
        if (not n or width not in UINT or not 1 <= stride <= 4 or start < last or
                start % width or start+size > len(out) or mode not in (0, 1, 2) or
                (mode == 2 and width != 4)):
            raise ValueError('Bad APD5 field')
        last = start+size
        result = array('f' if mode == 2 else UINT[width], [0])*(n*stride)
        for col in range(stride):
            tmp = bytearray(n*width)
            for b in range(width):
                p = base+start+(col*width+b)*n
                tmp[b::width] = data[p:p+n]
            values = words(UINT[width], tmp)
            prev = 0
            mask = (1 << (8*width))-1
            for j, v in enumerate(values):
                if mode:
                    prev = (prev+(v >> 1 ^ -(v & 1))) & mask
                    v = prev
                if mode == 2:
                    v = v if v < (1 << 31) else v-(1 << 32)
                    v = -0.0 if v == NEG_ZERO else v/100000
                result[j*stride+col] = v
        if sys.byteorder != 'little':
            result.byteswap()
        out[start:last] = result.tobytes()
    return bytes(out)


def pack(data):
    coded = encode(data)
    if decode(coded) != data:
        raise ValueError('Lossless transport check failed')
    return gzip.compress(coded, compresslevel=9, mtime=0)


def chunks(data, count):
    size = (len(data)+count-1)//count
    return [data[i*size:(i+1)*size] for i in range(count)]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('pack', 'unpack'))
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.action == 'pack':
        files = chunks(pack(args.source.read_bytes()), 4 if '-High.' in args.output.name and not args.output.name.startswith('Roadster-') else 1)
        for i, fragment in enumerate(files):
            target = Path(str(args.output)+'.part'+str(i)) if len(files) > 1 else args.output
            target.write_bytes(fragment)
            print(target, len(fragment))
    else:
        parts = [args.source] if args.source.is_file() else [Path(str(args.source)+'.part'+str(i)) for i in range(4)]
        args.output.write_bytes(decode(gzip.decompress(b''.join(p.read_bytes() for p in parts))))
