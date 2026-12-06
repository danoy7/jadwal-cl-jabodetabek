"""Ekstrak tabel Gapeka dari PDF KAI Commuter berdasarkan posisi kolom.

Pemakaian: python3 -I extract.py <pdf> <out.json>
Setiap jam/Ls dipetakan ke kolom stasiun terdekat (pusat x), sehingga sel kosong
(stasiun yang tidak dilalui) tidak menggeser data.
"""
import json
import re
import sys

import pdfplumber

TIME = re.compile(r"^\d{2}:\d{2}$")
CODE = re.compile(r"^[A-Z]{2,4}$")
SKIP = {"NO.", "KA", "NOMOR", "RELASI", "STASIUN", "KETERANGAN"}


def rows_by_top(words, tol=2.2):
    rows = []
    for w in sorted(words, key=lambda w: (w["top"], w["x0"])):
        if rows and abs(rows[-1][0] - w["top"]) <= tol:
            rows[-1][1].append(w)
        else:
            rows.append([w["top"], [w]])
    return [(t, sorted(ws, key=lambda w: w["x0"])) for t, ws in rows]


def parse_table(words, title):
    lines = rows_by_top(words)
    header = None
    for top, ws in lines:
        codes = [w for w in ws if CODE.match(w["text"]) and w["text"] not in SKIP]
        if len(codes) >= 5 and len(codes) == len([w for w in ws if w["text"] not in SKIP]):
            header = (top, codes)
            break
    if not header:
        raise SystemExit("header tidak ditemukan: " + title)
    cols = [((w["x0"] + w["x1"]) / 2, w["text"]) for w in header[1]]
    first_x = min(c[0] for c in cols) - 14
    last_x = max(c[0] for c in cols) + 14
    out = []
    for top, ws in lines:
        if top <= header[0]:
            continue
        if not ws:
            continue
        lead = ws[0]["text"]
        cells, rel, note = {}, [], []
        for w in ws[1:] if lead.isdigit() else ws:
            cx = (w["x0"] + w["x1"]) / 2
            t = w["text"]
            if (TIME.match(t) or t == "Ls") and first_x <= cx <= last_x:
                d, code = min((abs(c[0] - cx), c[1]) for c in cols)
                if d > 9:
                    raise SystemExit(f"{title}: sel jauh dari kolom {t} {cx}")
                if code in cells:
                    raise SystemExit(f"{title}: dua sel di kolom {code} baris {lead}")
                cells[code] = t
            elif cx < first_x:
                rel.append(t)
            else:
                note.append(t)
        if lead.isdigit() and cells:
            out.append(
                {
                    "no": int(lead),
                    "ka_rel": " ".join(rel),
                    "cells": cells,
                    "note": " ".join(note),
                }
            )
        elif not lead.isdigit() and out and not cells and note:
            # sambungan keterangan yang terbungkus ke baris berikutnya
            out[-1]["note"] = (out[-1]["note"] + " " + " ".join(note)).strip()
    return {"title": title, "stations": [c[1] for c in cols], "rows": out}


def main(pdf_path, out_path):
    tables = []
    with pdfplumber.open(pdf_path) as pdf:
        for i, page in enumerate(pdf.pages):
            words = page.extract_words()
            titles = [
                w for w in rows_by_top(words) if w[1] and w[1][0]["text"] == "Jadwal"
            ]
            if len(titles[0][1]) > 0 and any(w["x0"] > page.width / 2 for w in titles[0][1]) and i == 12:
                mid = page.width / 2 + 10
                halves = [
                    [w for w in words if w["x1"] < mid],
                    [w for w in words if w["x0"] >= mid],
                ]
            else:
                halves = [words]
            for h in halves:
                tl = [w for w in h if abs(w["top"] - min(x["top"] for x in h)) < 2]
                title = " ".join(w["text"] for w in sorted(tl, key=lambda w: w["x0"]))
                t = parse_table(h, title)
                t["page"] = i + 1
                tables.append(t)
    json.dump(tables, open(out_path, "w"), ensure_ascii=False, indent=1)
    for t in tables:
        print(t["page"], t["title"][:70], len(t["rows"]), t["stations"][:3], "...")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
