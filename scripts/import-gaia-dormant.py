"""Extract the new DR4 high-confidence cohort. Requires DuckDB and the ESA Parquet file."""
import hashlib
import json
from pathlib import Path
import sys
import duckdb

source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != '48366622b3a75e12bd3ffa5a73100979369f42510db8a19038eefd1c104bd0f6':
    raise ValueError('Unexpected BhTwoBodyOrbit release')
table_data = duckdb.read_parquet(str(source))
rows = duckdb.sql("""
    SELECT gaia_black_hole_name, source_id::VARCHAR AS dr4, ra, dec, parallax, period,
           eccentricity, inclination, arg_periastron, pos_ascending_node, t_periastron,
           m1, m2, m2_lower, m2_upper, bp_rp, notes
    FROM table_data WHERE confidence_level = 1 ORDER BY gaia_black_hole_candidate_id
""")
records = [dict(zip(rows.columns, row)) for row in rows.fetchall()]
if [r['gaia_black_hole_name'] for r in records] != [f'Gaia-BH{i}' for i in range(1, 27)]:
    raise ValueError('Unexpected DR4 selection')
target = Path(__file__).resolve().parents[1] / 'src/features/compact-objects/data/gaiaDormant.json'
target.write_text(json.dumps(records[3:], indent=2) + '\n')
