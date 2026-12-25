#!/usr/bin/env python3
"""Gom các file .cube thành một file gói cho Linh Đi Cafe.

    python3 tools/pack.py <thư mục .cube> <file ra>

Mỗi thư mục con là một nhóm filter. LUT được đưa về 33x33x33, 8 bit, đỏ chạy nhanh nhất.
File gói: "LDCLUT01", độ dài JSON (uint32 little-endian), JSON, rồi dữ liệu các LUT nối tiếp nhau.
Không đưa file gói lên kho mã: nhiều LUT có bản quyền.
"""
import json, re, struct, sys
from pathlib import Path
import numpy as np

SIZE = 33


def parse(path):
    size, rows = 0, []
    for line in path.read_text(encoding='utf-8-sig', errors='replace').splitlines():
        line = line.strip()
        if line[:1] and line[0] in '-.0123456789':
            rows.append(line)
        elif line.startswith('LUT_3D_SIZE'):
            size = int(line.split()[1])
        elif line.startswith(('LUT_1D_SIZE', 'DOMAIN_MIN', 'DOMAIN_MAX')):
            if line.startswith('LUT_1D') or any(float(v) != line.startswith('DOMAIN_MAX') for v in line.split()[1:4]):
                raise ValueError(f'{path}: chưa hỗ trợ {line}')
    lut = np.array(' '.join(rows).split(), float)
    if not size or lut.size != size ** 3 * 3:
        raise ValueError(f'{path}: file hỏng')
    return lut.reshape(size, size, size, 3)


def resize(lut):
    for axis in range(3):
        n = lut.shape[axis]
        x = np.linspace(0, n - 1, SIZE)
        i = np.minimum(x.astype(int), n - 2)
        f = (x - i).reshape([-1 if a == axis else 1 for a in range(4)])
        lut = np.take(lut, i, axis) * (1 - f) + np.take(lut, i + 1, axis) * f
    return lut


def clean(stem):
    return ' '.join(re.sub(r'[_ ]33$', '', stem.strip()).replace('_', ' ').split())


def is_vlog(path):
    head = path.read_text(encoding='utf-8-sig', errors='replace')[:2000]
    return bool(re.search(r'V-?LOG', head, re.I))


def main(src, out):
    groups, data = [], []
    for folder in sorted((p for p in Path(src).iterdir() if p.is_dir()), key=lambda p: p.name.lower()):
        names = []
        for path in sorted(folder.glob('*.cube'), key=lambda p: clean(p.stem).lower()):
            if is_vlog(path):
                print('bỏ (V-Log):', path.relative_to(src))
                continue
            name = clean(path.stem)
            if name in names:
                raise ValueError(f'{folder.name}: trùng tên {name}')
            names.append(name)
            data.append(np.round(np.clip(resize(parse(path)), 0, 1) * 255).astype(np.uint8).tobytes())
        groups.append({'name': folder.name, 'filters': names})
        print(folder.name, len(names))
    head = json.dumps({'size': SIZE, 'groups': groups}, ensure_ascii=False).encode()
    Path(out).write_bytes(b'LDCLUT01' + struct.pack('<I', len(head)) + head + b''.join(data))
    print(len(data), 'filter,', Path(out).stat().st_size, 'byte')


main(*sys.argv[1:])
