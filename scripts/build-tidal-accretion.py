"""Extract changes in cumulative sink mass from Price & Liptai's Phantom runs."""
from pathlib import Path
import json
import sys
import zipfile

UNIT_SECONDS = 4.92553565362697
PARTICLES = 4_188_896
OUTPUT = Path(__file__).resolve().parents[1] / "src/features/replay/tidalAccretion.json"


def series(path, last):
    rows = []
    with zipfile.ZipFile(path) as archive:
        for index in range(1, last + 1):
            name, = [n for n in archive.namelist() if n.endswith(f"/tde{index:02}.ev")]
            raw = archive.read(name)
            lines = raw.decode().splitlines()
            assert "[20 accretedmas]" in lines[0]
            block = []
            for line in lines[1:]:
                if line.startswith("#") or not line.strip():
                    continue
                values = line.split()
                time = float(values[0]) * UNIT_SECONDS
                count = round(float(values[19]) * 1e6 * PARTICLES)
                block.append((time, float(values[1]), count))
            # Discard overlapped output when a job was restarted.
            rows = [r for r in rows if r[0] < block[0][0]] + block
    assert rows[-1][0] > 31 * 86400
    peri = max((r for r in rows if r[0] < 12*3600), key=lambda r: r[1])[0]
    changes = []
    previous = 0
    for time, _, count in rows:
        if time - peri > 30 * 86400:
            break
        assert count >= previous
        if count > previous:
            changes.append([round(time - peri, 2), count])
            previous = count
    return dict(periSeconds=round(peri, 2), changes=changes)


if __name__ == "__main__":
    runs = [series(sys.argv[1], 2), series(sys.argv[2], 4)]
    for run in runs:
        print(run['periSeconds'], run['changes'][:2], run['changes'][-1])
    OUTPUT.write_text(json.dumps(runs, separators=(',', ':')) + '\n')
