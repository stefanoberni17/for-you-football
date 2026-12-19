#!/usr/bin/env python3
"""
Genera lib/trainingBlocks.generated.ts (+ docs/training-blocchi.md) dai workout
Everfit esportati (docs/everfit-workouts.json). NON toccare a mano il file
generato: cambia questo script (alias, euristiche) o il catalogo e rilancia.

Uso: python3 scripts/build-blocks.py
"""
import json
import os
import re
import unicodedata
from collections import Counter

WORKOUTS = json.load(open("docs/everfit-workouts.json", encoding="utf-8"))
ALTERNATI = {"kettlebell rotational swing"}
if isinstance(WORKOUTS, dict):
    WORKOUTS = WORKOUTS.get("workouts", [])
GEN = open("lib/trainingCatalogV2.generated.ts", encoding="utf-8").read()
V1 = open("lib/trainingCatalog.ts", encoding="utf-8").read()

# ── Catalogo: nome → (id, qualità, unità, attrezzatura, attivo, inCoppia) ─────
CAT = {}
for m in re.finditer(r'\{ id: "([^"]+)", nome: "([^"]+)", qualita: "([^"]+)", attrezzatura: "([^"]+)", difficolta: \d, livelloMin: "[^"]+", unita: "([^"]+)", attivo: (true|false)(.*?)\},\n', GEN):
    i, nome, q, attr, unita, attivo, rest = m.groups()
    ne = re.search(r'nomeEverfit: "([^"]+)"', rest)
    info = (i, q, unita, attr, attivo == "true", "inCoppia: true" in rest)
    CAT.setdefault(nome.lower().strip(), info)
    if ne:
        CAT.setdefault(ne.group(1).lower().strip(), info)
V1CAT = {}
for m in re.finditer(r"\{ id: '([^']+)', nome: '([^']+)', area: '([^']+)', gradino: \d+, unita: '([^']+)'", V1):
    i, nome, area, unita = m.groups()
    V1CAT[nome.lower().strip()] = (i, area, unita)
# I nomi ITALIANI degli esercizi v1 prima del 19/12 (Ste: "unifica nomi esercizi in inglese"):
# restano riconosciuti, così i workout Everfit abbinati per nome a quei gradini non cambiano.
V1_NOMI_PRIMA = {
    "piegamenti sulle ginocchia": "push-1",
    "piegamenti": "push-2",
    "piegamenti arciere inclinati": "push-4",
    "piegamenti arciere": "push-3",
    "piegamenti 1 braccio, negative": "push-5",
    "piegamenti 1 braccio inclinati": "push-6",
    "piegamenti 1 braccio orizzontali": "push-7",
    "piegamenti 1 braccio declinati": "push-8",
    "australian pull-up ginocchia piegate": "pull-1",
    "australian pull-up gambe tese": "pull-2",
    "negativa lenta alla sbarra (5\")": "pull-3",
    "pull-up assistito (elastico/appoggio)": "pull-4",
    "pull-up": "pull-5",
    "pull-up presa larga": "pull-6",
    "archer pull-up": "pull-7",
    "typewriter / full moon": "pull-8",
    "one-arm pull-up assistito": "pull-9",
    "one-arm pull-up": "pull-10",
    "plank sulle ginocchia": "core-1",
    "plank": "core-2",
    "plank a braccia tese, mani avanti (leva lunga)": "core-3",
    "plank con braccio e gamba opposti sollevati": "core-4",
    "hollow hold ginocchia piegate": "core-5",
    "hollow hold": "core-6",
    "hollow rocks": "core-7",
    "dragon flag, negativa": "core-8",
    "superman hold": "lomb-1",
    "superman alternato": "lomb-2",
    "swimmer": "lomb-3",
    "arch hold": "lomb-4",
    "arch rocks": "lomb-5",
    "squat a corpo libero": "squat-1",
    "squat con pausa 3\" in basso": "squat-2",
    "squat su una gamba alla panca (box pistol)": "squat-3",
    "pistol assistito": "squat-4",
    "pistol": "squat-5",
    "pistol su rialzo o con zavorra": "squat-6",
    "affondi sul posto": "aff-1",
    "affondi in camminata": "aff-2",
    "affondo inverso controllato (2\")": "aff-3",
    "bulgaro a corpo libero": "aff-4",
    "atg split squat": "aff-5",
    "atg lunge": "aff-6",
    "shrimp squat": "aff-7",
    "rdl a due gambe a corpo libero": "rdl-1",
    "rdl kickstand": "rdl-2",
    "single leg rdl": "rdl-3",
    "single leg rdl con asciugamano": "rdl-4",
    "single leg rdl ginocchio piegato": "rdl-5",
    "single leg rdl in deficit": "rdl-6",
    "glute bridge a due gambe": "bridge-1",
    "glute bridge con pausa 3\" in alto": "bridge-2",
    "ponte glutei a una gamba": "lomb-6",
    "hip thrust a una gamba, spalle sul rialzo": "bridge-4",
    "hamstring bridge a una gamba, tallone sul rialzo": "bridge-5",
    "hamstring bridge a una gamba, eccentrico": "bridge-6",
    "nordic eccentrico": "bridge-7",
    "nordic hamstring completo": "bridge-8",
    "plank laterale sulle ginocchia": "lat-1",
    "plank laterale": "lat-2",
    "plank laterale con abduzione gamba": "lat-3",
    "copenhagen plank ginocchio piegato": "lat-4",
    "copenhagen plank gamba tesa": "lat-5",
    "russian twist / rotazioni controllate": "lat-6",
    "b-skip": "skip-b",
    "b-skip in avanzamento con corsa": "skip-b-corsa",
    "towel curls": "fascia-towel-curls",
    "toes up/down": "fascia-toes-updown",
    "toes up/down 2": "fascia-toes-updown-2",
    "toe bounces": "fascia-toe-bounces",
    "fy towel slrdl": "fascia-towel-slrdl",
    "fy towel 8": "fascia-towel-8",
    "sl toe bounces": "fascia-sl-toe-bounces",
    "iso runner": "fascia-iso-runner",
    "sl runner (towel)": "fascia-sl-runner",
    "palleggi collo alternato": "pall-1",
    "palleggi collo solo sx / solo dx": "pall-2",
    "palleggi interno (+ solo sx/dx)": "pall-3",
    "palleggi piramide / combo": "pall-4",
    "palleggi sotto il ginocchio / sopra il bacino": "pall-5",
    "palleggi solo un piede / gamba sospesa": "pall-6",
    "palleggi solo testa": "pall-7",
    "palleggi con occhio chiuso (sx/dx)": "pall-8",
    "palleggi palla + pallina da tennis": "pall-9",
    "palleggi avanzati (cinesino) / freestyle 3 conetti": "pall-10",
    "palleggi al muro due tocchi (sx/dx/liberi)": "muro-1",
    "palleggi al muro un tocco (interno, libero)": "muro-2",
    "due tocchi, primo tocco di collo": "muro-3",
    "stop (ad aprire / di suola) + passaggio": "muro-4",
    "passaggi di prima (conteggio in 2 minuti)": "muro-5",
    "al volo (due tocchi / un tocco)": "muro-6",
    "passaggi alti/bassi, distanze 5-10 mt": "muro-7",
    "occhio chiuso · visione di gioco": "muro-8",
    "passaggi in difficoltà": "muro-9",
    "slalom solo interno": "cond-1",
    "slalom solo esterno": "cond-2",
    "slalom solo dx / solo sx": "cond-3",
    "slalom interno + suola": "cond-4",
    "conduzione 10m + cambio direzione (suola/esterno/cruyff)": "cond-5",
    "box dribbling bassa intensità": "cond-6",
    "box dribbling intensità alternata": "cond-7",
    "box dribbling + visione (colori)": "cond-8",
    "sessione mobilità/yoga guidata (video)": "mobilita-yoga",
}
for _nome, _id in V1_NOMI_PRIMA.items():
    for _i, _area, _unita in list(V1CAT.values()):
        if _i == _id:
            V1CAT.setdefault(_nome, (_i, _area, _unita))
V1_QUALITA = {  # area v1 → qualità v2 equivalente (per il peso delle qualità nel blocco)
    "spinta": "forza-parte-alta", "tirata": "forza-parte-alta", "core": "core", "lombari": "core", "laterale": "core",
    "fascia": "fascia-prevenzione", "palleggi": "tecnica-palleggi", "muro": "tecnica-passaggi", "conduzione": "tecnica-conduzione",
    "mobilita": "mobilita-recupero",
}

# ── Alias: nome Everfit (libreria standard) → id catalogo ─────────────────────
ALIAS = {
    # 15/10: nei workout di Ste "Test Salto in lungo - broad jump" è usato come ESERCIZIO (Forza Esplosiva A1, Pliometria
    # Rapidità Velocità B1/B2, Forza Mix P1, Forza funzionale e pliometria PRO1): il validatore rifiuta gli esercizi di
    # categoria test nel piano, quindi quei blocchi non passavano mai. Nel piano è lo Standing Broad Jump.
    "test salto in lungo - broad jump": "fesp-salto-in-lungo-da-fermo",
    # idem per gli sprint: in "VELOCITA' B1" (calendari) i test da 50 e 100 m sono gli sprint della seduta
    "test velocita' 50m": "vel-sprint", "test velocita' 100m": "vel-sprint",
    "push-up": "push-2", "modified push up": "push-1", "archer push up": "fpa-archer-pushup",
    "band assisted pull up": "pull-4", "inverted row": "pull-2", "chin-up": "fpa-chin-up",
    # "Pull-Up" di Everfit = il gradino 5 della scala di tirata (v1), NON l'esercizio v2 fpa-trazioni: dal 12/10 il v2
    # si chiama "Pull-Up" e senza alias vincerebbe lui (e il blocco B1 chiederebbe la sbarra come attrezzatura)
    "pull-up": "pull-5",
    "panca inclinata con manubri (flyes)": "fpa-bench-flyes-fy",  # doppione tolto da Ste il 12/10: stesso video
    "incline bench dumbbell flyes": "fpa-bench-flyes-fy",
    "pogo jumps progression (ankle stiffness )": "plioe-ankle-stiffness-pogo-jumps-progression",  # doppione tolto da Ste il 14/10: stesso video
    # doppioni tolti da Ste il 15/10 (stesso video): il blocco punta all'originale
    "allenamento rapidità, tecnica, tiro in porta e velocità di pensiero per il calcio": "ttir-tiri-in-porta-e-visione",
    "esercizi resistenza alla velocità": "aer-allenamento-tecnica-resistenza-velocita-forza-es",
    "esercizio tecnica + resistenza funzionale calcio": "aer-esercizio-resistenza-e-tecnica-funzionale",
    "dips - chest version": "fpa-dips", "barbell bench press": "fpa-panca-piana-con-bilanciere",
    "barbell squat": "fpb-squat", "barbell stiff leg romanian deadlift": "fpb-stacco-rumeno",
    "calves raises": "fpb-calf-raises", "single leg fascia rdl": "fasc-fy-towe-slrdl", "fascia single leg rdl": "fasc-fy-towe-slrdl", "fascia single leg runner (towel)": "fasc-fy-towe-slrdl",
    "hollow hold": "core-6", "plank": "core-2", "alternating 2 point plank": "core-4",
    "hanging knee raise": "core2-hanging-knee-raises", "jump squat": "plioi-squat-jump",
    "box dribbling": "cond-6", "palleggi solo testa - tecnica": "pall-7", "allungo": "risc-allungo-riscaldamento",
    # Nomi Everfit rinominati nel tempo → stesso esercizio in catalogo (chiusura blocchi incompleti, 7 set 2026)
    "passaggi al muro 1 tocco interno 1 piede - tecnica": "tpas-passaggi-al-muro-1-tocco-interno-tecnica",
    "passaggi al muro 2 tocchi, stop di esterno, passaggio interno - tecnica": "tpas-passaggi-al-muro-2-tocchi-controllo-esterno-pass",
    "passaggi al muro solo collo di prima - tecnica": "tpas-passaggi-al-muro-1-tocco-collo-tecnica",
    "yoga prevenzione e forza adduttori": "fasc-sequenza-yoga-prevenzione-pubalgia-e-rinforzo",
}


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()[:56].rstrip("-")


def num(x):
    try:
        return float(str(x).replace(",", "."))
    except (TypeError, ValueError):
        return None


def lookup(name):
    k = name.lower().strip()
    if k in ALIAS:
        a = ALIAS[k]
        for info in CAT.values():
            if info[0] == a:
                return a, info[1], info[2], info[3], info[4], info[5]
        for i, area, unita in V1CAT.values():
            if i == a:
                return i, V1_QUALITA.get(area, "da-classificare"), unita, "corpo libero", True, False
        # Alias che punta a un id sparito dal catalogo: NON inventare, il blocco resta incompleto
        print(f"⚠️  ALIAS '{k}' → '{a}' non esiste nel catalogo")
        return None
    if k in CAT:
        return CAT[k]
    if k in V1CAT:
        i, area, unita = V1CAT[k]
        return i, V1_QUALITA.get(area, "da-classificare"), unita, "corpo libero", True, False
    return None


# ── Sets → items (raggruppa serie consecutive uguali) ─────────────────────────
def set_key(s):
    return (num(s.get("reps")), num(s.get("duration")), num(s.get("distance_short")) or num(s.get("distance")),
            num(s.get("weight")), num(s.get("rest")) or 0)


def items_from_exercise(ex, sezione, formato):
    name = ex.get("esercizio", "?")
    info = lookup(name)
    groups = []
    for s in ex.get("serie", []):
        k = set_key(s)
        if groups and groups[-1][0] == k:
            groups[-1][1] += 1
        else:
            groups.append([k, 1])
    out = []
    for (reps, dur, dist, weight, rest), n in groups:
        cat_unita = info[2] if info else None
        if dist:
            unita, q = "metri", dist
        elif dur:
            unita, q = "secondi", dur
            if cat_unita == "minuti" and dur >= 60 and dur % 60 == 0:
                unita, q = "minuti", dur / 60
        elif reps:
            unita, q = "reps", reps
        else:
            unita, q = (cat_unita or "reps"), 1
        it = {"esercizio_id": info[0] if info and info[4] else None, "nomeEverfit": name,
              "serie": n, "quantita": q, "unita": unita, "recupero_sec": int(rest)}
        if weight:
            it["carico_kg"] = weight
        # Esercizi ALTERNATI dx/sx a ogni rep (Ste, 23/9): non si fanno "per lato" anche se Everfit dice each_side,
        # le reps indicate sono il totale (12 = 6 dx + 6 sx alternate)
        if ex.get("per_lato") and name.strip().lower() not in ALTERNATI:
            it["perLato"] = True
        if formato in ("interval", "amrap"):
            it["schema"] = formato
        elif dur and dur <= 20 and n >= 3 and rest <= 30:
            it["schema"] = "attivazione"
        if sezione:
            it["sezione"] = sezione
        if ex.get("nota"):
            it["nota"] = str(ex["nota"])[:160]
        out.append(it)
    return out, info


# ── Meta dal titolo ──────────────────────────────────────────────────────────
KEYWORDS = [
    ("test", "test"), ("yoga", "mobilita-recupero"), ("riscaldamento", "riscaldamento"),
    ("circuito addominali", "core"), ("fascia", "fascia-prevenzione"), ("visione", "tecnica-visione"),
    ("palleggi", "tecnica-palleggi"), ("muro", "tecnica-passaggi"), ("passaggi", "tecnica-passaggi"),
    ("dribbling", "tecnica-conduzione"), ("freestyle", "tecnica-palleggi"), ("tiri", "tecnica-tiro"),
    ("tecnica", "tecnica-palleggi"), ("pliometria", "pliometria-intensiva"),
    ("resistenza alla velocità", "resistenza-rsa"), ("rapidità", "velocita"), ("velocità", "velocita"), ("velocita'", "velocita"),
    ("fartlek", "resistenza-aerobica"), ("ripetute", "resistenza-aerobica"), ("resistenza", "resistenza-aerobica"),
    ("metabolico", "resistenza-metabolico"), ("salite", "resistenza-metabolico"),
    ("forza parte alta", "forza-parte-alta"), ("forza parte bassa", "forza-parte-bassa"),
    ("forza max", "forza-parte-bassa"), ("forza esplosiva", "forza-esplosiva"), ("kettlebell", "forza-esplosiva"),
]


def meta_from_title(t):
    tl = t.lower()
    # "C" = variante sopra ad avanzato (Ste, 16/10) → livello PRO (prima i due "C1 - short" erano saltati)
    m = re.search(r"\b(pro|b|a|c|p)\s?(\d)\b", tl)
    livello = None
    prog = None
    ruolo = None
    if m:
        code = m.group(1)
        livello = {"b": "B", "a": "A", "c": "PRO", "pro": "PRO", "p": None}[code]
        prog = int(m.group(2))
        if code == "p":
            ruolo = "portiere"  # "P1" = blocco nato per il portiere [STE] — riusato anche per gli altri, quindi non escluso
    if re.search(r"(push|pull)\s?p\d\b", tl):
        ruolo = "portiere"
    else:
        m2 = re.search(r"\b(\d)[a-e]?\b", tl)
        if m2 and "fascia" in tl:
            prog = int(m2.group(1))
    # "- in season" = variante più corta dello stesso codice (Ste, 16/10: Forza Prevenzione A1, Parte alta PRO A3,
    # Parte Bassa Completa Palestra): stessa famiglia e stessa chiave di codice del blocco pieno, come "- short"
    variante = "short" if "short" in tl or "soft" in tl or "in season" in tl else "full"
    qual = None
    for kw, q in KEYWORDS:
        if kw in tl:
            qual = q
            break
    sotto = None
    ms = re.search(r"\b\d([A-E])\b|\s-([A-E])\b", t)
    if ms:
        sotto = (ms.group(1) or ms.group(2))
    if t.rstrip().endswith("+"):
        sotto = "+"  # "B3 +" = versione più dura dello stesso codice (calendari 2026)
    fam = re.sub(r"\s*\+\s*$", "", t)
    fam = re.sub(r"\s*-?\s*in season\s*$", "", fam, flags=re.I)
    fam = re.sub(r"\s*-\s*(short|soft)( \d)?", "", fam, flags=re.I)
    fam = re.sub(r"\b(PRO|B|A|C|P)\s?\d[A-E]?\b", "", fam, flags=re.I)
    fam = re.sub(r"\b\d[A-E]?\b", "", fam)
    fam = re.sub(r"\s-[A-E]\b", "", fam)
    fam = re.sub(r"\s*-\s*$", "", fam)
    fam = re.sub(r"\s{2,}", " ", fam).strip(" -")
    fam = re.sub(r"foundations?", "Foundation", fam, flags=re.I)
    fam = " ".join(w.capitalize() if w.islower() or w.isupper() and len(w) > 3 else w for w in fam.split())
    return livello, prog, variante, qual, fam, sotto, ruolo


# ── EMOM a rotazione (Ste, 17/9/2026) ────────────────────────────────────────
# Un EMOM serve a migliorare le skill con POCHE ripetizioni di qualità e il resto del minuto di
# recupero: max 3-4 reps, 1-2 quasi massimali se è forza esplosiva (broad jump, salto in alto).
# In Everfit un EMOM è una sezione `interval` per giro (stesso titolo, una sotto l'altra): qui
# diventa UN item per esercizio con serie = giri, quantità = reps al minuto (o secondi di lavoro
# per le tenute), recupero 0 (il resto del minuto). Il player lo fa girare un minuto per esercizio.
EMOM_REPS = 3             # skill e forza: poche reps di qualità (max 3-4)
EMOM_REPS_ESPLOSIVO = 2   # esplosivi: 1-2 reps quasi massimali
QUALITA_ESPLOSIVE = {"forza-esplosiva", "pliometria-intensiva", "pliometria-estensiva", "velocita"}
RE_ESPLOSIVO = re.compile(r"jump|salto|balz|broad|hop\b|bound|box |lancio|throw|sprint", re.I)


def is_emom(sec, titolo):
    return "emom" in ((sec.get("title") or "") + " " + titolo).lower()


def emom_items(sections, titolo):
    """Sezioni EMOM consecutive con lo stesso titolo = giri di un circuito a minuti."""
    gruppo = slug(sections[0].get("title") or titolo) or "emom"
    ordine, per_ex = [], {}
    for s in sections:
        for ex in s.get("esercizi", []):
            name = ex.get("esercizio", "?")
            if name not in per_ex:
                ordine.append(name)
                per_ex[name] = {"ex": ex, "giri": 0}
            per_ex[name]["giri"] += 1
    out = []
    for name in ordine:
        ex = per_ex[name]["ex"]
        info = lookup(name)
        s0 = (ex.get("serie") or [{}])[0]
        reps, dur = num(s0.get("reps")), num(s0.get("duration"))
        cat_unita = info[2] if info else "reps"
        if reps:
            unita, q = "reps", reps                      # EMOM misto: reps scritte in Everfit (duration 60 + reps + rest 0)
        elif cat_unita in ("secondi", "minuti") and dur and dur < 60:
            unita, q = "secondi", dur                    # tenuta: i secondi di lavoro dentro il minuto
        else:
            esplosivo = bool(info and (info[1] in QUALITA_ESPLOSIVE or RE_ESPLOSIVO.search(name)))
            unita, q = "reps", (EMOM_REPS_ESPLOSIVO if esplosivo else EMOM_REPS)
        it = {"esercizio_id": info[0] if info and info[4] else None, "nomeEverfit": name,
              "serie": per_ex[name]["giri"], "quantita": q, "unita": unita, "recupero_sec": 0,
              "schema": "emom", "emomGruppo": gruppo, "sezione": sections[0].get("title") or None}
        if ex.get("nota"):
            it["nota"] = str(ex["nota"])[:160]
        out.append((it, info))
    return out


def durata_min(items, amrap_sec):
    if amrap_sec:
        return round(amrap_sec / 60) + 3
    sec = 0
    for it in items:
        q = it["quantita"]
        if it.get("schema") == "emom":
            sec += it["serie"] * 60                      # un minuto per giro, recupero compreso
            continue
        lav = q if it["unita"] == "secondi" else q * 60 if it["unita"] == "minuti" else q / 5 if it["unita"] == "metri" else q * 3
        # per lato: Everfit elenca già i due lati come serie separate → niente raddoppio
        sec += it["serie"] * (lav + it["recupero_sec"])
    return max(5, round(sec / 60) + 3)


# ── Build ────────────────────────────────────────────────────────────────────
by_title = {}
# 16/10: oltre alla libreria, i workout DENTRO i programmi di Ste (docs/everfit-programs.json): 20 titoli stavano solo lì
# (Fascia Foundations 1C/1E/2B, Forza Prevenzione B1, Salite Resistenza B1, EMOM B3, HIIT B2, Push corpo libero B1/B2,
# Tecnica Palleggi A1/A4, Tecnica Freestyle…) e lasciavano buchi nelle scale per codice. Stesso formato normalizzato.
PROGRAMMI = json.load(open("docs/everfit-programs.json", encoding="utf-8"))
DAI_PROGRAMMI = [wo for p in PROGRAMMI for w in p.get("calendario", []) for d in w.get("giorni", []) for wo in d.get("workouts", [])]
# Titoli da tenere fuori dalla libreria (16/10 i due "C1 - short" stavano qui: "C" = variante sopra ad avanzato → PRO, dal 18/10 entrano)
SALTA_TITOLI = set()
# 16/10: i workout che esistono SOLO sui calendari dei ragazzi (scripts/everfit-normalize-assegnazioni.py, nomi tolti)
ASSEGNATI = json.load(open("docs/everfit-workouts-assegnati.json", encoding="utf-8")) if os.path.exists("docs/everfit-workouts-assegnati.json") else []
# Titoli senza codice che nel programma di Ste sono la settimana 1 della famiglia ("forza corpo libero avanzato w1")
CODICE_FORZATO = {"forza parte alta push corpo libero": ("B", 1)}
for w in WORKOUTS + DAI_PROGRAMMI + ASSEGNATI:
    t = (w.get("titolo") or "").strip()
    if not t or t.lower() in SALTA_TITOLI:
        continue
    n_items = sum(len(s.get("esercizi", [])) for s in w.get("sezioni", []))
    if t not in by_title or n_items > by_title[t][0]:
        by_title[t] = (n_items, w)

blocchi = []
seen = set()
for t, (_, w) in sorted(by_title.items(), key=lambda x: x[0].lower()):
    items, mancanti, quali, attrezz, coppia = [], [], Counter(), set(), False
    amrap_sec = None

    def registra(its, info, nome):
        items.extend(its)
        if not info or not info[4]:
            mancanti.append(nome)
        else:
            quali[info[1]] += sum(i["serie"] for i in its) or 1
            if info[3] and info[3] != "corpo libero":
                attrezz.add(info[3])
            if info[5]:
                coppia = True

    sezioni = w.get("sezioni", [])
    i = 0
    while i < len(sezioni):
        s = sezioni[i]
        if is_emom(s, t):
            # giri = sezioni EMOM consecutive con lo stesso titolo
            j = i
            while j < len(sezioni) and is_emom(sezioni[j], t) and (sezioni[j].get("title") or "") == (s.get("title") or ""):
                j += 1
            for it, info in emom_items(sezioni[i:j], t):
                registra([it], info, it["nomeEverfit"])
            i = j
            continue
        formato = s.get("formato") or "regular"
        if formato == "amrap" and s.get("time"):
            amrap_sec = int(s["time"])
        sez = (s.get("title") or "").strip() or None
        for ex in s.get("esercizi", []):
            its, info = items_from_exercise(ex, sez, formato)
            registra(its, info, ex.get("esercizio", "?"))
        i += 1
    livello, prog, variante, qual_kw, fam, sotto, ruolo = meta_from_title(t)
    if t.lower() in CODICE_FORZATO:
        livello, prog = CODICE_FORZATO[t.lower()]
    qual = qual_kw or (quali.most_common(1)[0][0] if quali else "da-classificare")
    base = slug(t) + ("-plus" if t.rstrip().endswith("+") else "")
    sid, k = base, 2
    while sid in seen:
        sid = f"{base}-{k}"
        k += 1
    seen.add(sid)
    blocchi.append({
        "id": sid, "nome": t, "nomeEverfit": t, "famiglia": fam, "qualita": qual, "qualitaSet": dict(quali),
        "livello": livello, "progressione": prog, "variante": variante, **({"sottovariante": sotto} if sotto else {}), **({"ruolo": ruolo} if ruolo else {}),
        "durataMin": durata_min(items, amrap_sec), "attrezzatura": sorted(attrezz), "inCoppia": coppia,
        "items": items, "completo": not mancanti, "mancanti": sorted(set(mancanti)),
        **({"amrapSec": amrap_sec} if amrap_sec else {}),
        **({"descrizione": w["descrizione"][:300]} if w.get("descrizione") else {}),
        "tags": w.get("tags", []),
    })

header = f"""/**
 * FYF Training — libreria BLOCCHI GENERATA (non modificare a mano).
 *
 * Sorgente: docs/everfit-workouts.json ({len(WORKOUTS)} workout Everfit, {len(blocchi)} titoli
 * distinti) → scripts/build-blocks.py. Alias ed euristiche nello script.
 * Blocchi completi: {sum(1 for b in blocchi if b['completo'])} · incompleti (esercizi non mappati): {sum(1 for b in blocchi if not b['completo'])}.
 */
import type {{ Blocco }} from './trainingBlocks';

export const BLOCCHI: Blocco[] = """
# ── Integrità: ogni esercizio_id nei blocchi deve esistere nel catalogo ──────
_ids = {info[0] for info in CAT.values()} | {v[0] for v in V1CAT.values()}
_orfani = sorted({it["esercizio_id"] for b in blocchi for it in b["items"] if it.get("esercizio_id") and it["esercizio_id"] not in _ids})
if _orfani:
    raise SystemExit(f"❌ esercizio_id non presenti nel catalogo: {', '.join(_orfani)} — correggi ALIAS o il JSON prima di rigenerare")

open("lib/trainingBlocks.generated.ts", "w", encoding="utf-8").write(
    header + json.dumps(blocchi, ensure_ascii=False, indent=1) + ";\n")

# ── Report ───────────────────────────────────────────────────────────────────
miss = Counter()
for b in blocchi:
    for m in b["mancanti"]:
        miss[m] += 1
lines = ["# Libreria blocchi — report generazione", "",
         f"{len(WORKOUTS)} workout Everfit → {len(blocchi)} blocchi (titoli distinti). "
         f"Completi: {sum(1 for b in blocchi if b['completo'])} · incompleti: {sum(1 for b in blocchi if not b['completo'])}.",
         "", "Rigenerare: `python3 scripts/build-catalog-v2.py && python3 scripts/build-blocks.py`.", "",
         "## Esercizi non mappati (occorrenze in blocchi)", "",
         " · ".join(f"{n} ({c})" for n, c in miss.most_common()) or "nessuno", "",
         "## Blocchi", "", "| id | nome | qualità | livello | prog | variante | ~min | attrezzatura | completo | mancanti |",
         "|---|---|---|---|---|---|---|---|---|---|"]
for b in blocchi:
    lines.append(f"| `{b['id']}` | {b['nome']} | {b['qualita']} | {b['livello'] or '—'} | {b['progressione'] or '—'} | {b['variante']} | {b['durataMin']} | {', '.join(b['attrezzatura']) or '—'} | {'✓' if b['completo'] else '✗'} | {', '.join(b['mancanti'])} |")
open("docs/training-blocchi.md", "w", encoding="utf-8").write("\n".join(lines) + "\n")
print(f"lib/trainingBlocks.generated.ts: {len(blocchi)} blocchi ({sum(1 for b in blocchi if b['completo'])} completi)")
