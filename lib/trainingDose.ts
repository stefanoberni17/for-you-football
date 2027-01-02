/**
 * La dose successiva di un esercizio, in UN posto solo (campo-da-fare punto 2, 20/10).
 *
 * Prima c'erano tre lettori dello stesso log: `adattaDose` (piano), `riepilogoUi` (hint "Ultima volta" nel player) e
 * `riepilogoTesto` (prompt del planner e della chat), e dicevano cose diverse (il caso Windmill: il piano 16 kg, l'hint
 * "12 kg → prova a salire", il preparatore "+2.5 %"). Ora `prossimaDose` fa i conti e gli altri tre la raccontano.
 *
 * Regole (tutte decise prima, qui solo raccolte): CONFERMA = riparte da quanto fatto senza passo; SALI = un passo in più
 * (+1 rep fino a 10, +2 oltre; +5" fino a 30", +10" oltre; +2.5 % kg, minimo 1 kg; kettlebell +4 kg); SCENDI = un passo
 * indietro (kg −5 %, kettlebell −4 kg); tetto +30 % sul programma di Ste per reps e secondi (sui kg nessun tetto dal 16/11), reps al
 * massimo 30 e tenute al massimo 120"; pavimento 70 % del programma. Solo schema fisso e stessa unità del log.
 */
import { esercizioById } from './trainingCatalog';
import { esercizioV2ById } from './trainingCatalogV2';
import { ACCESSORI_CORPO_LIBERO_REPS_MAX } from './trainingRulesV2';
import type { RiepilogoEsercizio, Suggerimento } from './trainingAdapt';
import { CONTORNO_REPS_MAX, CONTORNO_REPS_MIN, profiloFatica } from './faticaAttesa';
import { dosePerEsecuzione, ESECUZIONE_LABEL, OK_PER_SBLOCCARE_SALI } from './trainingEsecuzione';

export const PROGRESSIONE_MAX_DRIFT = 0.3;   // dose massima oltre il programma di Ste (+30 %)
export const PASSO_KG_PCT = 0.025;           // +2.5 % kg (SALI) — SCENDI: −5 %
export const PASSO_KG_MIN = 1;               // almeno 1 kg, arrotondato a 0.5
export const SECONDI_MAX = 120;              // tenute: mai oltre 2'
export const KB_PASSO_KG = 4;                // kettlebell: il passo è discreto, 8 → 12 → 16 → 20 (Ste, 25/9)
export const PAVIMENTO_PCT = 0.7;            // mai sotto il 70 % del programma

export const isEsercizioKettlebell = (id: string) => esercizioV2ById(id)?.attrezzatura === 'kettlebell';
const round05 = (x: number) => Math.round(x * 2) / 2;
export const fmtDose = (q: number, unita: string) => `${q}${unita === 'secondi' ? '"' : unita === 'minuti' ? "'" : ''}`;

/** Il programma su cui si calcola: l'item del piano (programma di Ste) o, per hint e prompt, l'ultima prescrizione dai log. */
export interface ProgrammaDose {
  esercizio_id: string;
  quantita: number;
  carico_kg?: number | null;
  unita?: string | null;   // se manca si legge dal catalogo
  schema?: string | null;  // solo 'fisso' (o assente) si adatta
}

export interface ProssimaDose {
  verso: Suggerimento;         // sali / scendi / conferma / tieni (dal riepilogo)
  cambiata: boolean;           // la dose è diversa dal programma
  quantita: number;            // reps / secondi (programma se non cambia)
  caricoKg: number | null;     // kg (programma se non cambia)
  unita: string;
  motivo: string;              // per l'atleta ("le ultime due volte ti era facile")
  condizioni: string[];        // cosa deve restare vero ("vale se le serie restano ≤ 6", "tetto +30 % sul programma")
  perche: string;              // motivo tecnico (dal riepilogo), per il prompt
}

/** Passo in su/giù per una quantità (reps o secondi). */
export function passoDose(quantita: number, unita: string, verso: 1 | -1): number {
  if (unita === 'secondi') return verso * (quantita <= 30 ? 5 : 10);
  if (unita === 'reps') return verso * (quantita <= 10 ? 1 : 2);
  return 0; // minuti / metri: dose fissa
}

export function unitaDiEsercizio(id: string): string | null {
  return esercizioById(id)?.unita ?? esercizioV2ById(id)?.unita ?? null;
}

/** SALI per due volte facili o per tre volte giuste alla stessa dose: la nota dice quella vera (29/12). */
const perGiuste = (r: RiepilogoEsercizio) => /stessa dose/.test(r.motivo);
const perUna = (r: RiepilogoEsercizio) => /più facile del previsto/.test(r.motivo);
const quante = (r: RiepilogoEsercizio) => (perGiuste(r) ? 'le ultime tre volte' : perUna(r) ? 'l\'ultima volta' : 'le ultime due volte');
const era = (r: RiepilogoEsercizio) => (perGiuste(r) ? 'era giusta' : 'ti era facile');

/** Contorno di forza con i pesi: prima da 8 a 12 ripetizioni, poi peso nuovo e si riparte (Ste, 31/12). Con meno di 6 ripetizioni nel programma non vale. */
export const aRipetizioni = (p: ProgrammaDose, unita: string): boolean =>
  unita === 'reps' && !!p.carico_kg && p.carico_kg > 0 && p.quantita >= 6 && profiloFatica(p.esercizio_id) === 'contorno';

/** Oltre il doppio del programma la dose non sale (e un numero segnato oltre il doppio non si prende per buono). */
export const DOSE_MAX_MULTIPLO = 2;
/** Salti, sprint e gesti esplosivi: lì contano i contatti, una dose lontana dal programma non si trascina. */
const QUALITA_ESPLOSIVE = new Set(['pliometria-intensiva', 'velocita', 'forza-esplosiva']);

/**
 * L'ultima dose prevista vale come punto di partenza? Entro il 35 % dal programma sì; SOPRA vale fino al doppio, perché ci si
 * arriva salendo (24/12, stagione simulata: 22" → 27" → 42", poi la dose fatta veniva scartata e si tornava a 27", in ciclo).
 */
function doseDaTenere(da: number, prog: number, esercizioId: string): boolean {
  if (Math.abs(da - prog) <= Math.max(2, prog * (PROGRESSIONE_MAX_DRIFT + 0.05))) return true;
  return da > prog && da <= prog * DOSE_MAX_MULTIPLO && !QUALITA_ESPLOSIVE.has(esercizioV2ById(esercizioId)?.qualita ?? '');
}

/** Il "programma" ricavato dall'ultima seduta nei log (per hint e prompt, quando l'item del piano non c'è). */
export function programmaDaiLog(r: RiepilogoEsercizio): ProgrammaDose {
  const u = r.ultimaSeduta;
  return { esercizio_id: r.esercizioId, quantita: u.quantitaPrevista, carico_kg: u.caricoPrevistoKg ?? u.caricoKg ?? null, unita: u.unita || unitaDiEsercizio(r.esercizioId), schema: 'fisso' };
}

/**
 * La dose della prossima seduta. `r` null → il programma com'è; 'tieni' → la dose dell'ultima volta (`tieniDallUltima`).
 * Con i kg si muovono i kg; a corpo libero o a tempo la quantità; tetto e pavimento sul programma.
 */
export function prossimaDose(programma: ProgrammaDose, r: RiepilogoEsercizio | null | undefined): ProssimaDose {
  const unita = programma.unita ?? unitaDiEsercizio(programma.esercizio_id) ?? 'reps';
  const base: ProssimaDose = {
    verso: r?.suggerimento ?? 'tieni', cambiata: false, quantita: programma.quantita, caricoKg: programma.carico_kg ?? null, unita,
    motivo: r?.suggerimento === 'tieni' && r.ultimaSeduta.rpeMedio != null ? 'tieni così: l\'ultima volta era giusta' : 'tieni così',
    condizioni: [], perche: r?.motivo ?? 'nessun log',
  };
  if (!r) return base;
  if (programma.schema && programma.schema !== 'fisso') return { ...base, motivo: 'dose del blocco (EMOM, AMRAP o a intervalli): non si adatta' };
  // Punto 18 (esecuzione): PRIMA si abbassa. "Non riesco" una volta o "faccio fatica" due di fila → kg −15 % o −20 % di reps/tempo,
  // qualunque cosa dicano i voti di fatica; e il passo in più aspetta due sedute "ok" (la M5 non scavalca l'esecuzione)
  const es = r.esecuzione;
  if (es && es.passo !== 'normale') {
    // Kettlebell (Ste, 26/10 sera): un kettlebell sotto E meno ripetizioni per pulire il gesto, poi si torna a salire
    const kb = isEsercizioKettlebell(programma.esercizio_id);
    // (il kettlebell sotto si conta dal peso usato l'ultima volta, se c'è: con 20 kg si scende a 16, non al peso di partenza)
    const kgDa = kb && r.ultimaSeduta.caricoKg ? Math.max(r.ultimaSeduta.caricoKg, programma.carico_kg ?? 0) : programma.carico_kg;
    const meno = dosePerEsecuzione({ quantita: programma.quantita, carico_kg: kgDa, unita }, kb ? KB_PASSO_KG : undefined);
    const perche = `l'ultima volta hai detto "${ESECUZIONE_LABEL[es.ultima]}"${es.passo === 'dedicata' && !kb ? ', e nella seduta dedicata poche ripetizioni pulite' : ''}`;
    if (!meno) return { ...base, verso: 'scendi', motivo: `resti a ${programma.carico_kg ? `${programma.carico_kg} kg` : fmtDose(programma.quantita, unita)}, prima l'esecuzione pulita: ${perche}`, perche: es.motivo };
    // (il kettlebell più leggero può coincidere con quello del programma: 20 → 16 sul programma 16, si dice lo stesso il peso)
    const kg = meno.caricoKg != null && meno.caricoKg !== (kgDa ?? null);
    const q = meno.quantita !== programma.quantita;
    const dose = kb ? [kg ? `${meno.caricoKg} kg` : null, q ? `${fmtDose(meno.quantita, unita)} ripetizioni` : null].filter(Boolean).join(' e ') : kg ? `${meno.caricoKg} kg` : fmtDose(meno.quantita, unita);
    const come = kb ? (kg && q ? 'meno peso e meno ripetizioni, prima il gesto pulito' : kg ? 'meno peso, prima il gesto pulito' : 'meno ripetizioni, prima il gesto pulito') : kg ? 'meno peso' : 'meno';
    return {
      ...base, verso: 'scendi', cambiata: true, quantita: meno.quantita, caricoKg: meno.caricoKg,
      motivo: `${dose}, ${come}: ${perche}`,
      condizioni: [`si risale solo con l'esecuzione "ok" per ${OK_PER_SBLOCCARE_SALI} sedute`], perche: es.motivo,
    };
  }
  if (es?.saliBloccato && (r.suggerimento === 'sali' || r.suggerimento === 'conferma')) {
    return { ...base, verso: 'tieni', motivo: `resti a ${programma.carico_kg ? `${programma.carico_kg} kg` : fmtDose(programma.quantita, unita)}: ${es.motivo}`, perche: `${r.motivo}; ma ${es.motivo}` };
  }
  if (r.suggerimento === 'tieni' && aRipetizioni(programma, unita) && (!r.ultimaSeduta.unita || r.ultimaSeduta.unita === 'reps')) return doseContorno(programma, r, base);
  if (r.suggerimento === 'tieni') return tieniDallUltima(programma, r, base, unita);
  if (r.ultimaSeduta.unita && r.ultimaSeduta.unita !== unita) return { ...base, motivo: 'l\'ultima volta era in un\'altra unità: non si confronta' };

  if (aRipetizioni(programma, unita)) return doseContorno(programma, r, base);
  const conferma = r.suggerimento === 'conferma';
  const verso: 1 | -1 = r.suggerimento === 'scendi' ? -1 : 1;
  const ultima = r.ultimaSeduta;
  const condizioni: string[] = [];
  const out: ProssimaDose = { ...base, condizioni };

  if (programma.carico_kg && programma.carico_kg > 0) {
    // Carico: kg dall'ultima volta ± un passo, mai sotto il 70 % del programma. NESSUN tetto in alto (16/11, Ste: «il limite
    // è quanto peso il ragazzo riesce a fare per le reps e l'esercizio necessario»): il limite vale solo per il peso di partenza
    const prog = programma.carico_kg;
    const da = ultima.caricoKg && ultima.caricoKg > 0 ? ultima.caricoKg : prog;
    const kb = isEsercizioKettlebell(programma.esercizio_id);
    const delta = conferma ? 0 : kb ? verso * KB_PASSO_KG : verso === 1 ? Math.max(PASSO_KG_MIN, da * PASSO_KG_PCT) : -Math.max(PASSO_KG_MIN, da * PASSO_KG_PCT * 2);
    const grezzo = Math.max(prog * PAVIMENTO_PCT, da + delta);
    const nuovo = kb ? Math.max(KB_PASSO_KG, Math.round(grezzo / KB_PASSO_KG) * KB_PASSO_KG) : round05(grezzo);
    condizioni.push(kb ? `kettlebell: il passo è di ${KB_PASSO_KG} kg` : `passo ${verso === 1 ? `+${PASSO_KG_PCT * 100} %` : `−${PASSO_KG_PCT * 200} %`}, almeno ${PASSO_KG_MIN} kg`);
    condizioni.push(`nessun tetto in alto: sale finché chiude le ripetizioni previste; mai sotto il ${PAVIMENTO_PCT * 100} % del programma (${prog} kg)`);
    if (verso === 1 && !conferma) condizioni.push('vale se tieni le serie previste con il voto entro 6');
    if (nuovo !== prog) { out.caricoKg = nuovo; out.cambiata = true; }
    out.motivo = out.cambiata
      ? (verso === 1 ? `${nuovo} kg: ${quante(r)} a ${da} kg ${era(r)}` : `${nuovo} kg: l'ultima volta a ${da} kg era al limite`)
      : (verso === 1 ? `resti a ${prog} kg` : `resti a ${prog} kg: sei già al minimo del programma`);
  } else if (verso === 1 && QUALITA_ESPLOSIVE.has(esercizioV2ById(programma.esercizio_id)?.qualita ?? '')) {
    // Salti, sprint, gesti esplosivi (Ste, 30/12): è già massimo impegno, non si aggiungono ripetizioni
    out.motivo = `resti a ${fmtDose(programma.quantita, unita)}: qui non si fanno più ripetizioni, si va più forte`;
  } else if (unita === 'reps' || unita === 'secondi') {
    // Corpo libero / tenute: dalla dose dell'ultima volta (stessa unità) ± un passo.
    // Se ha FATTO più del previsto (Ste, 22/9: "8 previste, 10 facili"), si riparte da quanto ha fatto davvero:
    // il tetto sul programma (+30 %) non può stare sotto una dose già dimostrata più un passo
    const prog = programma.quantita;
    // (con i programmi piccoli, 2-5 ripetizioni, il 35 % è meno di una ripetizione: almeno 2 di scarto, stagione simulata 27/10)
    const prevista = ultima.quantitaPrevista > 0 && doseDaTenere(ultima.quantitaPrevista, prog, programma.esercizio_id) ? ultima.quantitaPrevista : prog;
    const fatta = ultima.quantitaFatta > 0 && ultima.quantitaFatta <= prog * DOSE_MAX_MULTIPLO ? ultima.quantitaFatta : prevista;
    const da = verso === 1 ? Math.max(prevista, fatta) : Math.min(prevista, fatta);
    const dimostrata = verso === 1 && fatta > prevista ? Math.round(conferma ? fatta : fatta + passoDose(fatta, unita, 1)) : 0;
    const capUnita = Math.min(unita === 'reps' ? ACCESSORI_CORPO_LIBERO_REPS_MAX : SECONDI_MAX, Math.max(prog + 2, prog * DOSE_MAX_MULTIPLO));
    // (mai sotto la dose prescritta e fatta l'ultima volta: con il verdetto SALI/CONFERMA non si torna indietro)
    const tetto = Math.min(capUnita, Math.max(Math.round(prog * (1 + PROGRESSIONE_MAX_DRIFT)), dimostrata, verso === 1 ? Math.min(prevista, fatta) : 0));
    const pavimento = Math.max(unita === 'reps' ? 1 : 5, Math.round(prog * PAVIMENTO_PCT));
    const nuovo = Math.min(tetto, Math.max(pavimento, Math.round(conferma ? da : da + passoDose(da, unita, verso))));
    condizioni.push(`mai oltre +${PROGRESSIONE_MAX_DRIFT * 100} % del programma (${fmtDose(prog, unita)}) o ${fmtDose(capUnita, unita)}, né sotto ${fmtDose(pavimento, unita)}`);
    if (verso === 1 && !conferma) condizioni.push('vale se tieni tutte le serie con il voto entro 6');
    if (nuovo !== prog) { out.quantita = nuovo; out.cambiata = true; }
    // I numeri citati sono quelli usati davvero (prima la nota diceva "ne hai fatte 6 su 4" anche quando li aveva scartati)
    const piuDelPrevisto = verso === 1 && fatta > prevista;
    out.motivo = out.cambiata
      ? (verso === 1
        ? (piuDelPrevisto ? `${fmtDose(nuovo, unita)}: l'ultima volta ne hai fatte ${fmtDose(fatta, unita)} su ${fmtDose(prevista, unita)}${conferma ? ', si riparte da lì' : ''}` : `${fmtDose(nuovo, unita)}: ${quante(r)} ${era(r)}`)
        : `${fmtDose(nuovo, unita)}: l'ultima volta era al limite`)
      : (verso === 1 ? `resti a ${fmtDose(prog, unita)}: qui basta così, è giusto che resti facile` : `resti a ${fmtDose(prog, unita)}: sei già al minimo del programma`);
  } else {
    out.motivo = 'dose fissa (minuti o metri): non si adatta';
  }
  return out;
}

/** La dose di un esercizio di contorno con i pesi, dall'ultima volta: una ripetizione in più, o il peso dopo quando arriva a 12. */
function doseContorno(programma: ProgrammaDose, r: RiepilogoEsercizio, base: ProssimaDose): ProssimaDose {
  const u = r.ultimaSeduta, kb = isEsercizioKettlebell(programma.esercizio_id);
  const prog = programma.carico_kg!;
  const inizio = programma.quantita < CONTORNO_REPS_MAX ? programma.quantita : CONTORNO_REPS_MIN;
  const fine = Math.max(CONTORNO_REPS_MAX, programma.quantita); // un programma da 15 resta da 15: lì si muove solo il peso
  const fatti = u.caricoKg && u.quantitaFatta >= u.quantitaPrevista ? u.caricoKg : u.caricoPrevistoKg ?? u.caricoKg ?? prog;
  const kg = kb ? Math.max(KB_PASSO_KG, Math.round(fatti / KB_PASSO_KG) * KB_PASSO_KG) : round05(fatti);
  const reps = Math.min(fine, Math.max(Math.min(6, programma.quantita), Math.round(u.quantitaPrevista)));
  const fatte = Math.min(fine, Math.max(reps, Math.round(u.quantitaFatta)));
  let nKg = kg, n = reps, motivo = `tieni ${kg} kg per ${reps}`;
  if (r.suggerimento === 'scendi') {
    if (reps > inizio) { n = Math.max(inizio, reps - 2); motivo = `${n} ripetizioni: l'ultima volta pesava troppo`; }
    else { nKg = kb ? Math.max(KB_PASSO_KG, kg - KB_PASSO_KG) : round05(Math.max(1, kg - Math.max(PASSO_KG_MIN, kg * PASSO_KG_PCT * 2))); motivo = `${nKg} kg: l'ultima volta a ${kg} kg pesava troppo`; }
  } else if (r.suggerimento !== 'tieni') {
    const da = r.suggerimento === 'conferma' || u.quantitaFatta > u.quantitaPrevista ? fatte : reps;
    if (reps >= fine || (r.suggerimento === 'sali' && da >= fine)) {
      nKg = kb ? kg + KB_PASSO_KG : round05(kg + Math.max(PASSO_KG_MIN, kg * PASSO_KG_PCT)); n = programma.quantita < CONTORNO_REPS_MAX ? inizio : programma.quantita;
      motivo = `${nKg} kg: con ${kg} kg sei arrivato a ${da} ripetizioni${n < da ? ', si riparte da meno' : ''}`;
    } else { n = r.suggerimento === 'conferma' ? da : da + 1; motivo = `${n} ripetizioni: ${r.suggerimento === 'conferma' ? `l'ultima volta ne hai fatte ${da}` : `${quante(r)} ${era(r)}`}`; }
  }
  return { ...base, caricoKg: nKg, quantita: n, cambiata: nKg !== prog || n !== programma.quantita, motivo,
    condizioni: [`contorno: da ${inizio} a ${fine} ripetizioni, poi il peso dopo; sale solo finché il voto resta leggero, da 8 in su si toglie`] };
}

/**
 * TIENI = la dose dell'ultima volta, non il programma (stagione simulata, 27/10). Prima "tieni così" riportava al
 * programma di Ste: dopo tre settimane di SCENDI (20 → 14) una seduta "giusta" rimetteva 20 (+43 %), e chi era salito
 * oltre il programma tornava giù alla prima seduta giusta; l'hint del player e il prompt dicevano invece l'ultima dose.
 * Sopra il programma si resta lì (il progresso non si perde); sotto, si torna verso il programma UN passo alla volta.
 * Fuori dalla tolleranza (l'ultima prescrizione era di un altro programma) vale il programma.
 */
function tieniDallUltima(programma: ProgrammaDose, r: RiepilogoEsercizio, base: ProssimaDose, unita: string): ProssimaDose {
  const u = r.ultimaSeduta;
  if (programma.schema && programma.schema !== 'fisso') return base;
  if (u.unita && u.unita !== unita) return base;
  const alLimite = (u.rpeMedio ?? 0) >= 9.5; // (29/12) chiusa al limite: si ripete, non si torna verso il programma
  const vicina = (da: number, prog: number) => Math.abs(da - prog) <= Math.max(2, prog * (PROGRESSIONE_MAX_DRIFT + 0.05));
  if (programma.carico_kg && programma.carico_kg > 0) {
    const prog = programma.carico_kg;
    // Ha usato più del previsto e ha chiuso le ripetizioni: si riparte da quel peso (29/12: 20 previsti, 40 usati, tornava 20).
    // Con meno ripetizioni è lo scambio di «Non hai questo peso?» (più pesante, meno volte): vale il peso previsto
    const kbDa = isEsercizioKettlebell(programma.esercizio_id);
    const usato = u.caricoKg && u.caricoPrevistoKg && u.caricoKg > u.caricoPrevistoKg && u.quantitaFatta >= u.quantitaPrevista
      ? (kbDa ? Math.round(u.caricoKg / KB_PASSO_KG) * KB_PASSO_KG : round05(u.caricoKg)) : null;
    const da = usato ?? u.caricoPrevistoKg ?? u.caricoKg;
    if (!da || da <= 0 || da === prog) return base;
    // sopra il programma il peso guadagnato resta, per quanto sia lontano (16/11: niente tetto in alto)
    // (ma solo se era per almeno queste ripetizioni: 24 kg × 5 non diventano 24 kg × 8)
    if (da > prog && u.quantitaPrevista < programma.quantita) return base;
    if (da > prog) return { ...base, caricoKg: da, cambiata: true, motivo: `tieni ${da} kg: l'ultima volta era giusta` };
    if (!vicina(da, prog)) return base;
    if (alLimite) return { ...base, caricoKg: da, cambiata: true, motivo: `resti a ${da} kg: l'ultima volta l'hai chiusa al limite` };
    const kb = isEsercizioKettlebell(programma.esercizio_id);
    const su = Math.min(prog, kb ? da + KB_PASSO_KG : round05(da + Math.max(PASSO_KG_MIN, da * PASSO_KG_PCT)));
    if (su >= prog) return { ...base, motivo: `torni a ${prog} kg: l'ultima volta a ${da} kg era giusta` };
    return { ...base, caricoKg: su, cambiata: true, motivo: `${su} kg: l'ultima volta a ${da} kg era giusta, si torna verso ${prog} kg un passo alla volta` };
  }
  if (unita !== 'reps' && unita !== 'secondi') return base;
  const prog = programma.quantita;
  const da = u.quantitaPrevista;
  if (!da || da <= 0 || da === prog || !doseDaTenere(da, prog, programma.esercizio_id)) return base;
  const tetto = Math.min(unita === 'reps' ? ACCESSORI_CORPO_LIBERO_REPS_MAX : SECONDI_MAX, Math.max(Math.round(prog * (1 + PROGRESSIONE_MAX_DRIFT)), da));
  if (da > prog) { const q = Math.min(tetto, da); return q === prog ? base : { ...base, quantita: q, cambiata: true, motivo: `tieni ${fmtDose(q, unita)}: l'ultima volta era giusta` }; }
  if (alLimite) return { ...base, quantita: da, cambiata: true, motivo: `resti a ${fmtDose(da, unita)}: l'ultima volta l'hai chiusa al limite` };
  const su = Math.min(prog, da + passoDose(da, unita, 1));
  if (su >= prog) return { ...base, motivo: `torni a ${fmtDose(prog, unita)}: l'ultima volta a ${fmtDose(da, unita)} era giusta` };
  return { ...base, quantita: su, cambiata: true, motivo: `${fmtDose(su, unita)}: l'ultima volta a ${fmtDose(da, unita)} era giusta, si torna verso ${fmtDose(prog, unita)} un passo alla volta` };
}

/** La dose detta in breve per il prompt: "SALI → 16 kg (kettlebell: il passo è di 4 kg)". */
export function doseTesto(d: ProssimaDose): string {
  const verso = d.verso === 'sali' ? 'SALI' : d.verso === 'scendi' ? 'SCENDI' : d.verso === 'conferma' ? 'CONFERMA' : 'TIENI';
  if (!d.cambiata) return `${verso}: ${d.motivo}`;
  const cosa = d.caricoKg != null && d.verso !== 'tieni' && d.motivo.startsWith(`${d.caricoKg} kg`) ? `${d.caricoKg} kg` : fmtDose(d.quantita, d.unita);
  return `${verso} → ${cosa} (${d.motivo}${d.condizioni[0] ? `; ${d.condizioni[0]}` : ''})`;
}

/** Le regole della dose per il prompt del planner e della chat (così il preparatore non inventa un +2.5 % sui kettlebell). */
export function doseRegoleTesto(): string {
  return `Dose per esercizio (la calcola il server dai log, tu la racconti con le stesse parole): CONFERMA = riparte da quanto ha fatto, senza passo; SALI dopo UNA seduta molto più facile del previsto per la forza (2 di fila per palla, fascia, salti) = +1 rep (fino a 10) o +2, +5" (fino a 30") o +10", +${PASSO_KG_PCT * 100} % kg (almeno ${PASSO_KG_MIN} kg), kettlebell +${KB_PASSO_KG} kg; SCENDI = un passo indietro (kg −${PASSO_KG_PCT * 200} %, kettlebell −${KB_PASSO_KG} kg); sulle ripetizioni e sui secondi tetto +${PROGRESSIONE_MAX_DRIFT * 100} % sul programma, sui kg NESSUN tetto (il limite è quello che chiude per le ripetizioni previste), reps al massimo ${ACCESSORI_CORPO_LIBERO_REPS_MAX}, tenute al massimo ${SECONDI_MAX}", mai sotto il ${PAVIMENTO_PCT * 100} %. Esercizi di contorno con i pesi: da ${CONTORNO_REPS_MIN} a ${CONTORNO_REPS_MAX} ripetizioni, poi peso nuovo e si riparte; devono restare leggeri (voto 5-6): da 8 in su si toglie subito.`;
}
