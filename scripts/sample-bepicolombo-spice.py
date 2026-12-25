"""Generate Atlas's BepiColombo ephemeris with SpiceyPy and pinned public kernels.

Run from any directory: python scripts/sample-bepicolombo-spice.py PATH_TO_KERNELS
"""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import spiceypy as spice

SPK_ROOT = "https://spiftp.esac.esa.int/data/SPICE/BEPICOLOMBO/kernels/spk/"
MISSION_SPK = "bc_mpo_fcp_00246_20181020_20270411_v02.bsp"
PLANET_SPK = "de432s.bsp"
LEAP_SECONDS = "naif0012.tls"
MISSION_TARGET = "-121"
FRAME = "ECLIPJ2000"
DAY = 86400
ORBIT_INSERTION = "2026-11-21T18:24:00"
REPLAY_END = "2026-11-25T00:00:00"
SNAPSHOT_END = "2026-12-01T23:59:59"
FLYBYS = [
    ("earth-1", "earth", "2020-04-10"),
    ("venus-1", "venus", "2020-10-15"),
    ("venus-2", "venus", "2021-08-10"),
    ("mercury-1", "mercury", "2021-10-01"),
    ("mercury-2", "mercury", "2022-06-23"),
    ("mercury-3", "mercury", "2023-06-19"),
    ("mercury-4", "mercury", "2024-09-04"),
    ("mercury-5", "mercury", "2024-12-01"),
    ("mercury-6", "mercury", "2025-01-08"),
]


def state(target, time, observer="SUN"):
    return spice.spkezr(target, time, FRAME, "NONE", observer)[0]


def closest_approach(day, planet):
    start = spice.utc2et(f"{day}T00:00:00")
    end = start + DAY
    for _ in range(40):
        middle = (start + end) / 2
        vector = state(MISSION_TARGET, middle, planet)
        if spice.vdot(vector[:3], vector[3:]) < 0:
            start = middle
        else:
            end = middle
    return (start + end) / 2


def intervals(start, end, step):
    return [start + i * step for i in range(int((end - start) // step) + 1)] + [end]


def utc_ms(time):
    iso = spice.et2utc(time, "ISOC", 3)
    return round(datetime.fromisoformat(iso).replace(tzinfo=timezone.utc).timestamp() * 1000)


def state_sample(target, time):
    julian_date = utc_ms(time) / (DAY * 1000) + 2440587.5
    position_velocity = state(target, time)
    return [julian_date, *[round(float(component), 8) for component in position_velocity]]


def generate(directory):
    for name in (LEAP_SECONDS, PLANET_SPK, MISSION_SPK):
        spice.furnsh(str(directory / name))
    coverage = spice.spkcov(str(directory / MISSION_SPK), int(MISSION_TARGET))
    start = coverage[0] + 0.001
    insertion = spice.utc2et(ORBIT_INSERTION)
    end = spice.utc2et(SNAPSHOT_END)
    times = intervals(start, end, 2 * DAY)
    times += intervals(start, start + 3 * 3600, 60)
    times += intervals(insertion - 2 * DAY, end, 15 * 60)
    times += [insertion, spice.utc2et(REPLAY_END)]
    encounters = []
    output = Path(__file__).resolve().parents[1] / "src/features/solar/data/bepiColomboEphemeris.json"

    def add_encounter(planet, centre, first, last, flyby_id=None):
        encounter = {
            "planet": planet,
            "timeMs": utc_ms(centre),
            "planetSamples": [state_sample(planet, t) for t in intervals(first, last, 6 * 3600)],
        }
        if flyby_id:
            encounter["flybyId"] = flyby_id
            encounter["distanceKm"] = round(spice.vnorm(state(MISSION_TARGET, centre, planet)[:3]), 3)
        encounters.append(encounter)

    add_encounter("earth", start, start, start + 2 * DAY)
    for flyby_id, planet, day in FLYBYS:
        approach = closest_approach(day, planet)
        add_encounter(planet, approach, approach - 2 * DAY, approach + 2 * DAY, flyby_id)
        for extent, step in [(2 * DAY, 3 * 3600), (6 * 3600, 5 * 60), (45 * 60, 30)]:
            times += intervals(approach - extent, approach + extent, step)
    add_encounter("mercury", insertion, insertion - 2 * DAY, end)

    # Deduplicate at UTC millisecond precision before converting to Julian dates.
    distinct_times = {utc_ms(t): t for t in times}
    data = {
        "source": "ESA SPICE Service",
        "sourceUrl": SPK_ROOT + MISSION_SPK,
        "planetSourceUrl": SPK_ROOT + PLANET_SPK,
        "interpolation": "cubic Hermite from position and velocity samples",
        "replayEndTimeMs": utc_ms(spice.utc2et(REPLAY_END)),
        "insertionTimeMs": utc_ms(insertion),
        "encounters": encounters,
        "record": {
            "command": MISSION_TARGET,
            "centre": "500@10",
            "samples": [state_sample(MISSION_TARGET, distinct_times[t]) for t in sorted(distinct_times)],
        },
    }
    output.write_text(json.dumps(data, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kernels", type=Path)
    generate(parser.parse_args().kernels)
