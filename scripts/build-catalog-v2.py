#!/usr/bin/env python3
"""
Genera lib/trainingCatalogV2.generated.ts da docs/training-catalogo-v2.json
(lista candidati + review di Ste). NON toccare a mano il file generato:
modifica il JSON (o la review xlsx) e rilancia.

Uso: python3 scripts/build-catalog-v2.py
"""
import ast
import json
import re
import unicodedata

rows = json.load(open("docs/training-catalogo-v2.json", encoding="utf-8"))
TS_V1 = open("lib/trainingCatalog.ts", encoding="utf-8").read()
V1 = {m.group(2).lower(): m.group(1) for m in re.finditer(r"id: '([^']+)', nome: '([^']+)'", TS_V1)}

PREFIX = {
    "forza-parte-bassa": "fpb", "forza-parte-alta": "fpa", "core": "core2", "forza-esplosiva": "fesp",
    "pliometria-estensiva": "plioe", "pliometria-intensiva": "plioi", "velocita": "vel", "resistenza-aerobica": "aer",
    "resistenza-metabolico": "met", "resistenza-rsa": "rsa", "fascia-prevenzione": "fasc", "tecnica-palleggi": "tpal",
    "tecnica-passaggi": "tpas", "tecnica-conduzione": "tcon", "tecnica-tiro": "ttir", "tecnica-visione": "tvis",
    "riscaldamento": "risc", "mobilita-recupero": "mob", "test": "test2", "da-classificare": "dacl",
}


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s[:48].rstrip("-")


def ts_str(v):
    return json.dumps(v, ensure_ascii=False)


# I nomi v1 sono in inglese dal 19/12: qui valgono ancora anche quelli di prima (V1_NOMI_PRIMA in build-blocks.py),
# altrimenti rigenerando si perdeva il `v1Id` di otto esercizi (29/12)
_m = re.search(r"^V1_NOMI_PRIMA = (\{.*?^\})", open("scripts/build-blocks.py", encoding="utf-8").read(), re.S | re.M)
for _n, _i in ast.literal_eval(_m.group(1)).items():
    V1.setdefault(_n, _i)


def v1_id(nome):
    n = nome.lower()
    if n in V1:
        return V1[n]
    for k, v in V1.items():
        if len(k) > 8 and (k in n or n in k):
            return v
    return None


seen = set()
lines = []
for r in rows:
    # `id` esplicito nel JSON → id stabile anche se il nome cambia (i blocchi lo referenziano)
    base = r.get("id") or f"{PREFIX[r['qualita']]}-{slug(r['nome'])}"
    sid, k = base, 2
    while sid in seen:
        sid = f"{base}-{k}"; k += 1
    seen.add(sid)
    fields = [
        f"id: {ts_str(sid)}",
        f"nome: {ts_str(r['nome'])}",
        f"qualita: {ts_str(r['qualita'])}",
        f"attrezzatura: {ts_str(r['attrezzatura'])}",
        f"difficolta: {int(r['difficolta'])}",
        f"livelloMin: {ts_str(r['livello_min'])}",
        f"unita: {ts_str(r['unita'])}",
        f"attivo: {'true' if r['attivo'] else 'false'}",
        f"fonte: {ts_str(r['fonte'])}",
    ]
    if r.get("sottogruppo"):
        fields.append(f"sottogruppo: {ts_str(r['sottogruppo'])}")
    if r.get("qualita_secondaria"):
        fields.append(f"qualitaSecondaria: {ts_str(r['qualita_secondaria'])}")
    if r.get("per_lato"):
        fields.append("perLato: true")
    if r.get("in_coppia"):
        fields.append("inCoppia: true")
    if r.get("video"):
        fields.append(f"videoUrl: {ts_str(r['video'])}")
    if r.get("video_schermo"):
        fields.append(f"videoSchermoUrl: {ts_str(r['video_schermo'])}")  # video dei segnali da mettere sul telefono durante l'esercizio (Ste, 15/10)
    if r.get("note"):
        fields.append(f"note: {ts_str(r['note'])}")
    if r.get("solo_livello"):
        fields.append("soloLivello: true")
    if r.get("nota_livello"):
        fields.append(f"notaLivello: {ts_str(r['nota_livello'])}")
    if r.get("descrizione"):
        fields.append(f"descrizione: {ts_str(r['descrizione'])}")
    if r.get("sensazioni"):
        fields.append(f"sensazioni: {ts_str(r['sensazioni'])}")
    if r.get("finestra_partita") is not None:
        fields.append(f"finestraPartita: {int(r['finestra_partita'])}")
    if r.get("nome_everfit") and r["nome_everfit"] != r["nome"]:
        fields.append(f"nomeEverfit: {ts_str(r['nome_everfit'])}")
    # Schede (9/10/2026, docs/campo-audit-2026-10-09.md §B): nome inglese secondario + scheda di esecuzione.
    # `da_confermare` resta nel JSON e nel file di review (docs/schede/*.md), non arriva all'app.
    if r.get("nome_en") and r["nome_en"] != r["nome"]:
        fields.append(f"nomeEn: {ts_str(r['nome_en'])}")
    if r.get("scheda"):
        sc = r["scheda"]
        parts = [f"esecuzione: {ts_str(sc.get('esecuzione', []))}", f"errori: {ts_str(sc.get('errori', []))}"]
        for k_json, k_ts in (("piu_facile", "piuFacile"), ("piu_difficile", "piuDifficile"), ("sicurezza", "sicurezza")):
            if sc.get(k_json):
                parts.append(f"{k_ts}: {ts_str(sc[k_json])}")
        fields.append("scheda: { " + ", ".join(parts) + " }")
    v1 = v1_id(r["nome"]) if r["azione"] == "già in v1" else None
    if v1:
        fields.append(f"v1Id: {ts_str(v1)}")
    if r.get("tags"):
        fields.append(f"tags: {ts_str(r['tags'])}")
    # Kettlebell (Ste, 25/9): fascia base/intermedio/avanzato e peso di partenza (docs/training-regole-costruzione.md §5)
    if r.get("fascia_kb"):
        fields.append(f"fasciaKb: {ts_str(r['fascia_kb'])}")
    if r.get("peso_kg") is not None:
        fields.append(f"pesoKg: {int(r['peso_kg'])}")
    # Che cosa vuol dire il numero (10/11, Ste: «bisogna mettere il peso da usare»): per manubrio, per kettlebell, bilanciere in tutto…
    if r.get("peso_per"):
        fields.append(f"pesoPer: {ts_str(r['peso_per'])}")
    lines.append("  { " + ", ".join(fields) + " },")

header = """/**
 * FYF Training — catalogo v2 GENERATO (non modificare a mano).
 *
 * Sorgente: docs/training-catalogo-v2.json = lista candidati (Everfit custom +
 * File_DB DB ESERCIZI + v1) con la review di Ste del 2 set 2026.
 * Rigenera con:  python3 scripts/build-catalog-v2.py
 *
 * Il catalogo v1 (lib/trainingCatalog.ts) resta la fonte delle catene corpo
 * libero, dei test e dei bounds live; questo file aggiunge la libreria estesa
 * per qualità (forza palestra, pliometria, velocità, resistenza, tecnica,
 * fascia, mobilità). Gli esercizi con attivo=false sono importati ma non
 * proposti dal planner (headball non disponibile, duplicati v1, esclusi).
 */
import type { ExerciseV2 } from './trainingCatalogV2';

export const ESERCIZI_V2: ExerciseV2[] = [
"""
open("lib/trainingCatalogV2.generated.ts", "w", encoding="utf-8").write(header + "\n".join(lines) + "\n];\n")
print(f"lib/trainingCatalogV2.generated.ts: {len(lines)} esercizi ({sum(1 for r in rows if r['attivo'])} attivi)")
