"""Pack the two original files from CSIRO deposit v18 for the offline Atlas importer."""

import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path
import sqlite3
import tarfile


def checked_bytes(path, expected):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"{path}: expected CSIRO deposit v18")
    return data


def prepare(database_path, sqlite_path, output_path):
    measurements = checked_bytes(
        database_path, "bac32471fef3e60cfd734f1db85503a9bd0a565018cb98edff54475f87eb642f"
    )
    checked_bytes(sqlite_path, "4bdf05bf2b4baf902347336f4eebe8767f6c331bef468a327ddae52291fdd81b")
    connection = sqlite3.connect(sqlite_path.resolve().as_uri() + "?mode=ro", uri=True)
    try:
        citations = {}
        for key, author, year, title, journal, volume, pages, doi, url in connection.execute(
            "SELECT v1label, author, year, title, journal, volume, pages, doi, url "
            "FROM citation ORDER BY v1label"
        ):
            link = f"https://doi.org/{doi}" if doi else url
            fields = [author, year, title, journal, volume, pages, link]
            description = ", ".join(" ".join(field.split()) for field in fields if field)
            if description:
                citations[key] = description
    finally:
        connection.close()
    # The v1 bibliography used e+11 for the same Esposito et al. paper.
    citations["e+11"] = citations["eit+11"]
    references = (json.dumps(citations, ensure_ascii=False, sort_keys=True) + "\n").encode()
    notice = Path(__file__).resolve().parents[1] / "public/catalog/query/ATNF-LICENSE.txt"
    packed = io.BytesIO()
    with gzip.GzipFile(filename="", fileobj=packed, mode="wb", mtime=0) as compressed:
        with tarfile.open(fileobj=compressed, mode="w", format=tarfile.USTAR_FORMAT) as archive:
            members = [
                ("psrcat.db", measurements),
                ("references.json", references),
                ("LICENSE.txt", notice.read_bytes()),
            ]
            for name, data in members:
                member = tarfile.TarInfo(name)
                member.size = len(data)
                archive.addfile(member, io.BytesIO(data))
    output_path.write_bytes(packed.getvalue())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path)
    parser.add_argument("sqlite_database", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    prepare(args.database, args.sqlite_database, args.output)
