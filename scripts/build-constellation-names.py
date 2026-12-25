"""Build exact constellation aliases from pinned Stellarium Western/IAU names."""

import argparse
import ast
import hashlib
import json
import pathlib

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--source-dir", required=True, type=pathlib.Path)
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
src = args.source_dir
western = json.loads((src / "index.json").read_text())


def read_po(path):
    """Read non-fuzzy singular translations, preserving their IAU name context."""
    entries, row, key, fuzzy = {}, {}, None, False
    for line in path.read_text().splitlines() + [""]:
        if not line.strip():
            if row.get("msgid") and row.get("msgstr") and not fuzzy:
                entries[(row.get("msgctxt", ""), row["msgid"])] = row["msgstr"]
            row, key, fuzzy = {}, None, False
            continue
        if line.startswith("#,") and "fuzzy" in line:
            fuzzy = True
        if line.startswith("#"):
            continue
        for part in ["msgctxt", "msgid", "msgstr"]:
            if line.startswith(part + " "):
                key = part
                row[key] = ast.literal_eval(line[len(part) + 1:])
                break
        else:
            if line.startswith('"') and key:
                row[key] += ast.literal_eval(line)
    return entries


languages = ["ru", "de", "fr", "es", "cs", "uk"]
translations = {lang: read_po(src / f"names-{lang}.po") for lang in languages}
# Application-authored grammatical forms, not a model-generated runtime translation.
variants = """And|Андромеды|Андромеде
Ant|Насоса|Насосе
Aps|Райской Птицы|Райской Птице
Aqr|Водолея|Водолее
Aql|Орла|Орле
Ara|Жертвенника|Жертвеннике
Ari|Овна|Овне
Aur|Возничего|Возничем
Boo|Волопаса|Волопасе
Cae|Резца|Резце
Cam|Жирафа|Жирафе
Cnc|Рака|Раке
CVn|Гончих Псов|Гончих Псах
CMa|Большого Пса|Большом Псе
CMi|Малого Пса|Малом Псе
Cap|Козерога|Козероге
Car|Киля|Киле
Cas|Кассиопеи|Кассиопее
Cen|Центавра|Центавре|Кентавр|Кентавра|Кентавре
Cep|Цефея|Цефее
Cet|Кита|Ките
Cha|Хамелеона|Хамелеоне
Cir|Циркуля|Циркуле
Col|Голубя|Голубе
Com|Волос Вероники|Волосах Вероники
CrA|Южной Короны|Южной Короне
CrB|Северной Короны|Северной Короне
Crv|Ворона|Вороне
Crt|Чаши|Чаше
Cru|Южного Креста|Южном Кресте
Cyg|Лебедя|Лебеде
Del|Дельфина|Дельфине
Dor|Золотой Рыбы|Золотой Рыбе
Dra|Дракона|Драконе
Equ|Малого Коня|Малом Коне
Eri|Эридана|Эридане
For|Печи
Gem|Близнецов|Близнецах
Gru|Журавля|Журавле
Her|Геркулеса|Геркулесе
Hor|Часов|Часах
Hya|Гидры|Гидре
Hyi|Южной Гидры|Южной Гидре
Ind|Индейца|Индейце
Lac|Ящерицы|Ящерице
Leo|Льва|Льве
LMi|Малого Льва|Малом Льве
Lep|Зайца|Зайце
Lib|Весов|Весах
Lup|Волка|Волке
Lyn|Рыси
Lyr|Лиры|Лире
Men|Столовой Горы|Столовой Горе
Mic|Микроскопа|Микроскопе
Mon|Единорога|Единороге
Mus|Мухи|Мухе
Nor|Наугольника|Наугольнике
Oct|Октанта|Октанте
Oph|Змееносца|Змееносце
Ori|Ориона|Орионе
Pav|Павлина|Павлине
Peg|Пегаса|Пегасе
Per|Персея|Персее
Phe|Феникса|Фениксе
Pic|Живописца|Живописце
Psc|Рыб|Рыбах
PsA|Южной Рыбы|Южной Рыбе
Pup|Кормы|Корме
Pyx|Компаса|Компасе
Ret|Сетки|Сетке
Sge|Стрелы|Стреле
Sgr|Стрельца|Стрельце
Sco|Скорпиона|Скорпионе
Scl|Скульптора|Скульпторе
Sct|Щита|Щите
Ser|Змеи|Змее
Sex|Секстанта|Секстанте
Tau|Тельца|Тельце
Tel|Телескопа|Телескопе
Tri|Треугольника|Треугольнике
TrA|Южного Треугольника|Южном Треугольнике
Tuc|Тукана|Тукане
UMa|Большой Медведицы|Большой Медведице
UMi|Малой Медведицы|Малой Медведице
Vel|Парусов|Парусах
Vir|Девы|Деве
Vol|Летучей Рыбы|Летучей Рыбе
Vul|Лисички|Лисичке"""
variants = {parts[0].lower(): parts[1:] for parts in
            (line.split("|") for line in variants.splitlines())}
rows = []
coverage = {lang: 0 for lang in languages}
for constellation in sorted(western["constellations"], key=lambda c: c["iau"]):
    names = constellation["common_name"]
    localized = {}
    for lang in languages:
        table = translations[lang]
        value = (table.get(("IAU constellation name", names["english"]))
                 or table.get(("IAU constellation name", names["native"]))
                 or table.get(("", names["native"])))
        if value:
            localized[lang] = value
            coverage[lang] += 1
    extras = {"UMa": ["Großer Bär"], "UMi": ["Kleiner Bär"]}.get(constellation["iau"], [])
    for lang in languages:
        table = translations[lang]
        for key in [("IAU constellation name", names["native"]), ("", names["native"])]:
            if table.get(key):
                extras.append(table[key])
    aliases = list(dict.fromkeys([
        constellation["iau"], names["native"], names["english"],
        *localized.values(), *extras, *variants[constellation["iau"].lower()]
    ]))
    rows.append({"id": constellation["iau"], "latinName": names["native"],
                 "englishName": names["english"], "localized": localized, "aliases": aliases})
assert len(rows) == 88 and all(coverage[lang] == 88 for lang in languages)
revision = (src / "commit.txt").read_text().strip()
translation_revision = (src / "translations-commit.txt").read_text().strip()
assert revision == "2d80ce70984c14bba7da2d31a0f9b27e292861c9"
assert translation_revision == "61b5f160cc1ada854e094717fa4c8189db92bc09"
metadata = {
    "schemaVersion": 1,
    "policyVersion": "constellation-names:1",
    "source": {
        "url": f"https://github.com/Stellarium/stellarium-skycultures/tree/{revision}/western",
        "revision": revision,
        "translationsUrl": f"https://github.com/Stellarium/stellarium/tree/{translation_revision}/po/stellarium-skycultures",
        "translationsRevision": translation_revision,
        "retrievedOn": "2026-11-27",
        "attribution": "Stellarium contributors and translation teams; Western/IAU constellation-name context only. Names are identifiers, not a statement of figure or boundary membership. Russian inflected aliases and common German bear-name variants are application-authored.",
        "sourceDataLicense": "Western text and data: CC BY-SA; no illustrations are included.",
        "sha256": {path.name: hashlib.sha256(path.read_bytes()).hexdigest()
                   for path in [src / "index.json", *[src / f"names-{lang}.po" for lang in languages]]},
        "languageCoverage": coverage,
    },
    "constellations": rows,
}
output = pathlib.Path("src/features/cosmos/data/constellationNames.snapshot.json")
if args.check:
    assert json.loads(output.read_text()) == metadata, "Constellation name snapshot is stale."
else:
    output.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n")
print({"records": len(rows), "coverage": coverage, "bytes": output.stat().st_size})
