"""Peta jaringan mengikuti tata letak Peta Rute Jabodetabek KAI Commuter -> src/data/peta.json.

Pemakaian: python3 -I tools/layout.py src/data/peta.json

pins    : kode stasiun -> {lintas: [x, y]}; stasiun transit punya beberapa pin (digambar dalam kapsul)
labels  : kode -> [x, y, anchor]
codes   : kode -> {lintas: "B9"} nomor stasiun seperti di peta resmi
tracks  : jalur per lintas; node = kode stasiun (pakai pin lintas itu) atau titik [x, y]
ghosts  : stasiun yang tidak dilayani jadwal ini (digambar pudar)
terms   : ikon lintas di ujung jalur
air     : posisi ikon KA Bandara (A) di stasiun transit, disambung garis putus-putus ke pin
Lintas: B Bogor, K Lingkar Cikarang (ikon C), R Rangkasbitung, T Tangerang, P Tanjung Priok (ikon TP),
"""
import json
import sys

pins, labels, codes = {}, {}, {}


def st(code, line, x, y, lab=None, num=None):
    pins.setdefault(code, {})[line] = [x, y]
    if lab:
        labels[code] = lab
    if num:
        codes.setdefault(code, {})[line] = num


L = 392  # tepi kanan label di sisi kiri jalur
# Tangerang (x 425)
for i, (c, y) in enumerate([("TNG", 182), ("THI", 222), ("BPR", 265), ("PI", 308), ("KDS", 349),
                            ("RW", 390), ("BOI", 434), ("TKO", 475), ("PSG", 516), ("GRG", 557),
                            ("DU", 603)]):
    st(c, "T", 425, y, [L, y + 8, "end"], "T%d" % (11 - i))
# Lingkar Cikarang
st("DU", "K", 515, 603, None, "C9")
st("AK", "K", 515, 475, [540, 483, "start"], "C8")
st("KPB", "K", 712, 275, [732, 246, "start"], "C7")
for i, (c, y) in enumerate([("RJW", 337), ("KMO", 405), ("PSE", 475), ("GST", 543), ("KMT", 612),
                            ("POK", 684)]):
    st(c, "K", 1365, y, [1397, y + 8, "start"], "C%d" % (6 - i))
st("THB", "K", 515, 740, [L, 748, "end"], "C10")
st("SUDB", "K", 693, 740, [693, 712, "middle"], "C11")
st("SUD", "K", 785, 740, [785, 790, "middle"], "C12")
st("MRI", "K", 900, 740, [932, 714, "start"], "C13")
st("MTR", "K", 1248, 740, [1248, 712, "middle"], "C14")
st("JNG", "K", 1365, 740, [1397, 748, "start"], "C15")
for i, (c, y) in enumerate([("KLD", 806), ("BUA", 861), ("KLDB", 915), ("CUK", 969), ("KRI", 1023),
                            ("BKS", 1078), ("BKST", 1132), ("TB", 1187), ("CIT", 1241),
                            ("TLM", 1295), ("CKR", 1350)]):
    st(c, "K", 1365, y, [1397, y + 8, "start"], "C%d" % (16 + i))
# Tanjung Priok
st("JAKK", "P", 677, 360, [694, 410, "middle"], "TP1")
st("KPB", "P", 677, 275, None, "TP2")
st("AC", "P", 1032, 190, [1032, 240, "middle"], "TP3")
st("JIS", "P", 1168, 190, [1168, 240, "middle", "JIS"], "TP4")
st("TPK", "P", 1368, 190, [1368, 240, "middle"], "TP5")
# Bogor
st("JAKK", "B", 712, 360, None, "B1")
st("JAY", "B", 790, 360, [790, 334, "middle"], "B2")
for i, (c, y) in enumerate([("MGB", 423), ("SW", 466), ("JUA", 511), ("GMR", 556), ("GDD", 601),
                            ("CKI", 645)]):
    st(c, "B", 860, y, [887, y + 8, "start"], "B%d" % (3 + i))
st("MRI", "B", 860, 740, None, "B9")
for i, (c, y) in enumerate([("TEB", 797), ("CW", 841), ("DRN", 885), ("PSMB", 929), ("PSM", 972),
                            ("TNT", 1015), ("LNA", 1059), ("UP", 1103), ("UI", 1147),
                            ("POC", 1187), ("DPB", 1230), ("DP", 1273)]):
    st(c, "B", 860, y, [887, y + 8, "start"], "B%d" % (10 + i))
st("CTA", "B", 860, 1327, [832, 1335, "end"], "B22")
st("BJD", "B", 860, 1375, [832, 1383, "end"], "B23")
st("CLT", "B", 860, 1418, [832, 1426, "end"], "B24")
st("BOO", "B", 860, 1463, [832, 1471, "end"], "B26")
st("PDRG", "B", 1008, 1350, [1008, 1324, "middle"], "b23")
st("CBN", "B", 1160, 1350, [1160, 1324, "middle"], "b24")
st("NMO", "B", 1235, 1463, [1208, 1471, "end"], "b26")
# Rangkasbitung
st("THB", "R", 425, 740, None, "R1")
# Jarak antarstasiun dibuat rata dari Palmerah sampai Cikoya (tanpa celah bekas Parayasa).
R_ST = [("PLM", 2), ("KBY", 3), ("PDJ", 4), ("JMU", 5), ("SDM", 6), ("RU", 7), ("SRP", 8), ("CSK", 9),
        ("CC", 10), ("JTK", 11), ("PRP", 12), ("CJT", 14), ("DAR", 15), ("TEJ", 16), ("TGS", 18),
        ("CKY", 19)]
for i, (c, n) in enumerate(R_ST):
    y = round(797 + i * (1590 - 797) / (len(R_ST) - 1))
    st(c, "R", 425, y, [L, y + 8, "end"], "R%d" % n)
st("MJ", "R", 508, 1655, [508, 1622, "middle"], "R20")
st("CTR", "R", 587, 1655, [587, 1700, "middle"], "R21")
st("RK", "R", 670, 1655, [670, 1622, "middle"], "R22")

ghosts = [
    {"name": "Gunung Putri", "line": "B", "xy": [1235, 1418], "label": [1208, 1426, "end"], "code": "b25"},
]
G = {g["name"]: g["xy"] for g in ghosts}

tracks = [
    {"line": "T", "nodes": ["TNG", "THI", "BPR", "PI", "KDS", "RW", "BOI", "TKO", "PSG", "GRG", "DU"]},
    {"line": "K", "nodes": ["JNG", "MTR", "MRI", "SUD", "SUDB", "THB", "DU", "AK",
                            [515, 275], "KPB", [1365, 275], "RJW", "KMO", "PSE", "GST", "KMT",
                            "POK", "JNG"]},
    {"line": "K", "nodes": ["JNG", "KLD", "BUA", "KLDB", "CUK", "KRI", "BKS", "BKST", "TB", "CIT",
                            "TLM", "CKR"]},
    {"line": "K", "nodes": ["JAKK", "KPB"], "draw": False},
    {"line": "P", "nodes": ["JAKK", "KPB", [677, 190], "AC", "JIS", "TPK"]},
    {"line": "B", "nodes": ["JAKK", "JAY", [860, 360], "MGB", "SW", "JUA", "GMR", "GDD", "CKI", "MRI",
                            "TEB", "CW", "DRN", "PSMB", "PSM", "TNT", "LNA", "UP", "UI", "POC", "DPB",
                            "DP", "CTA", "BJD", "CLT", "BOO"]},
    {"line": "B", "nodes": ["CTA", [860, 1350], "PDRG", "CBN", [1235, 1350], G["Gunung Putri"], "NMO"]},
    {"line": "R", "nodes": ["THB", "PLM", "KBY", "PDJ", "JMU", "SDM", "RU", "SRP", "CSK", "CC", "JTK",
                            "PRP", "CJT", "DAR", "TEJ", "TGS", "CKY", [425, 1655], "MJ",
                            "CTR", "RK"]},
]

terms = [
    {"line": "T", "xy": [462, 182]},
    {"line": "P", "xy": [1404, 190]},
    {"line": "B", "xy": [896, 1463]},
    {"line": "B", "xy": [1271, 1463]},
    {"line": "R", "xy": [670, 1700]},
    {"line": "K", "xy": [1365, 1388]},
]

# Stasiun transit ke KA Bandara Soekarno-Hatta: ikon A di sebelah pin, disambung garis putus-putus.
air = {
    "MRI": [900, 688],
    "SUDB": [693, 792],
    "DU": [567, 603],
    "RW": [477, 390],
    "BPR": [477, 265],
    "DPB": [808, 1230],
    "BOO": [860, 1517],
}

extra = []

data = {
    "_info": "Mengikuti tata letak Peta Rute Jabodetabek KAI Commuter. Diedit lewat tools/layout.py.",
    "viewBox": [215, 150, 1455, 1590],
    "pins": pins,
    "labels": labels,
    "codes": codes,
    "tracks": tracks,
    "ghosts": ghosts,
    "terms": terms,
    "air": air,
    "extra": extra,
}
json.dump(data, open(sys.argv[1], "w"), ensure_ascii=False, indent=1)
print(len(pins), "stasiun,", len(tracks), "jalur")
