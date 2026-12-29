/**
 * Leggere il ragazzo a 360 gradi (Ste, 27/12; regole in docs/lettura-360.md). Modulo puro, nessuna lettura dal database.
 *
 * L'idea: ognuno si confronta solo con sé stesso. La stanchezza che sale nelle settimane di spinta è normale; quando è molto
 * diversa dal solito si CHIEDE, e la conferma la danno gli esercizi core. Si decide su tre tempi:
 *   oggi       `avvisoDiOggi`        un check-in storto → proposta di alleggerire, sceglie lui
 *   settimana  `domandaStanchezza` → `dopoLaRisposta` → `provaSeduta`
 *   andamento  `letturaSettimana`    ogni lunedì: i core e la stanchezza insieme, poi la causa
 * e nel tempo `quantoRegge`: la settimana più piena retta bene, da cui si sale un passo alla volta.
 *
 * I numeri segnati (*) sono scelti a tavolino, provati sui check-in veri (27/12): da tarare con i primi ragazzi.
 */
import { addDays } from './carta';
import { parteCore } from './coreForza';
import type { SetLogRow } from './trainingAdapt';
import { REGOLE } from './trainingCatalog';

// ─── Il suo solito ─────────────────────────────────────────────────────────────

export const SOLITO_GIORNI = 28;
export const SOLITO_CHECKIN_MIN = 10;      // sotto: l'app lo sta ancora conoscendo, valgono solo i limiti fissi
export const DOPO_PARTITA_MIN = 3;         // (*) tre "giorni dopo la partita" per confrontarli tra loro
export const DOPO_PARTITA_GIORNI = 56;     // (*) presi dalle ultime 8 settimane
export const CHIARO = { sd: 1, min: 1 } as const;      // (*) chiaramente sotto il suo solito
export const MOLTO = { sd: 2, min: 1.5 } as const;     // (*) molto sotto

export interface CheckinGiorno { date: string; fisico: number | null; recupero: number | null; sonno?: number | null; mentale?: number | null; gambe?: number | null }
export type QuantoSotto = 'no' | 'chiaro' | 'molto';
export interface Solito { media: number; sd: number; n: number }

const media = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const devst = (xs: readonly number[]) => { if (xs.length < 2) return 0; const m = media(xs); return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1)); };
const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const giorniTra = (da: string, a: string) => Math.round((Date.parse(a) - Date.parse(da)) / 86_400_000);
const ordina = (s: readonly CheckinGiorno[]) => [...s].sort((a, b) => a.date.localeCompare(b.date));

/** Come sta, in un numero solo: la media tra fisico e recupero. Le gambe restano a parte: nelle settimane di spinta è normale averle dure. */
export function energia(c: CheckinGiorno): number | null {
  const v = [c.fisico, c.recupero].filter((x): x is number => x != null);
  return v.length ? media(v) : null;
}

/** Il suo solito nelle 4 settimane prima di `data`. Null finché ci sono meno di 10 check-in. */
export function solitoPrima(storico: readonly CheckinGiorno[], data: string, valore: (c: CheckinGiorno) => number | null = energia): Solito | null {
  const da = addDays(data, -SOLITO_GIORNI);
  const v = storico.filter((c) => c.date >= da && c.date < data).map(valore).filter((x): x is number => x != null);
  return v.length < SOLITO_CHECKIN_MIN ? null : { media: media(v), sd: devst(v), n: v.length };
}

/** 1 o 2 se `data` è uno dei due giorni dopo una partita, altrimenti null. */
const dopoPartita = (data: string, partite: readonly string[]): 1 | 2 | null => (partite.includes(addDays(data, -1)) ? 1 : partite.includes(addDays(data, -2)) ? 2 : null);

export interface Confronto { data: string; valore: number; solito: number; scarto: number; quanto: QuantoSotto }

/** Il check-in di un giorno contro il suo solito. I due giorni dopo la partita si confrontano con gli altri dopo partita, quando ce ne sono 3. */
export function confronta(storico: readonly CheckinGiorno[], data: string, partite: readonly string[] = []): Confronto | null {
  const c = storico.find((x) => x.date === data);
  const v = c ? energia(c) : null;
  const s = solitoPrima(storico, data);
  if (v == null || !s) return null;
  let rif = s.media;
  const dp = dopoPartita(data, partite);
  if (dp) {
    const altri = storico.filter((x) => x.date < data && x.date >= addDays(data, -DOPO_PARTITA_GIORNI) && dopoPartita(x.date, partite) === dp).map(energia).filter((x): x is number => x != null);
    if (altri.length >= DOPO_PARTITA_MIN) rif = Math.min(rif, media(altri));
  }
  const scarto = rif - v;
  const quanto: QuantoSotto = scarto >= Math.max(MOLTO.min, MOLTO.sd * s.sd) ? 'molto' : scarto >= Math.max(CHIARO.min, CHIARO.sd * s.sd) ? 'chiaro' : 'no';
  return { data, valore: r1(v), solito: r1(rif), scarto: r1(scarto), quanto };
}

// ─── Oggi: un check-in storto ───────────────────────────────────────────────────

export interface AvvisoOggi { motivi: string[]; testo: string }

/**
 * Subito dopo il check-in, solo se oggi c'è una seduta pesante. Propone, non cambia niente: sceglie lui nella pagina della seduta.
 * I limiti fissi (fisico o recupero fino a 4) non scattano per chi vota sempre così: per lui è il solito.
 */
export function avvisoDiOggi(o: { storico: readonly CheckinGiorno[]; oggi: string; partite?: readonly string[]; sedutaPesante: boolean; nomeSeduta?: string }): AvvisoOggi | null {
  const c = o.storico.find((x) => x.date === o.oggi);
  if (!c || !o.sedutaPesante) return null;
  const conf = confronta(o.storico, o.oggi, o.partite);
  const motivi: string[] = [];
  const e = energia(c);
  const bassoFisso = (c.fisico != null && c.fisico <= REGOLE.scaricoFisicoMax) || (c.recupero != null && c.recupero <= REGOLE.scaricoRecuperoMax);
  const eIlSuoSolito = conf != null && conf.quanto === 'no';
  if (conf?.quanto === 'molto' || (bassoFisso && !eIlSuoSolito && e != null)) motivi.push('hai molta meno energia del solito');
  if (c.gambe != null && c.gambe >= REGOLE.scaricoGambeMin) motivi.push('hai le gambe pesanti');
  if (c.sonno != null && c.sonno < REGOLE.scaricoSonnoNotteOre) motivi.push('hai dormito poco');
  if (!motivi.length) return null;
  const elenco = motivi.length === 1 ? motivi[0] : `${motivi.slice(0, -1).join(', ')} e ${motivi[motivi.length - 1]}`;
  return { motivi, testo: `Oggi ${elenco}. Avresti ${o.nomeSeduta ?? 'una seduta pesante'}: ti propongo di alleggerirla. Scegli tu quando la apri.` };
}

// ─── La settimana: prima si chiede ──────────────────────────────────────────────

export const DOMANDA_OGNI_GIORNI = 7;
export type MotivoDomanda = 'due_giorni_molto' | 'quattro_su_cinque' | 'core_scendono';

/**
 * Quando aprire «Che tipo di stanchezza è?»: 2 check-in di fila molto sotto, 4 su 5 chiaramente sotto, oppure i core che scendono
 * anche se dice di stare bene. Al massimo una volta a settimana.
 */
export function domandaStanchezza(o: { storico: readonly CheckinGiorno[]; oggi: string; partite?: readonly string[]; coreScendono?: boolean; ultimaDomanda?: string | null }): MotivoDomanda | null {
  if (o.ultimaDomanda && giorniTra(o.ultimaDomanda, o.oggi) < DOMANDA_OGNI_GIORNI) return null;
  const recenti = ordina(o.storico).filter((c) => c.date <= o.oggi && energia(c) != null && giorniTra(c.date, o.oggi) < 7);
  if (recenti[recenti.length - 1]?.date !== o.oggi) return null; // si chiede solo dopo il check-in di oggi
  const q = recenti.map((c) => confronta(o.storico, c.date, o.partite)?.quanto ?? 'no');
  const due = recenti.slice(-2);
  if (due.length === 2 && giorniTra(due[0].date, due[1].date) <= 2 && q.slice(-2).every((x) => x === 'molto')) return 'due_giorni_molto';
  if (q.length >= 5 && q.slice(-5).filter((x) => x !== 'no').length >= 4 && q[q.length - 1] !== 'no') return 'quattro_su_cinque';
  return o.coreScendono ? 'core_scendono' : null;
}

export type TipoStanchezza = 'spossato' | 'meno_forza' | 'muscoli';
export type Cambiato = 'sonno' | 'squadra' | 'pensieri' | 'malato' | 'niente';
export const TIPI_STANCHEZZA: { id: TipoStanchezza; label: string; sotto: string }[] = [
  { id: 'spossato', label: 'Spossatezza', sotto: 'in tutto il corpo, poca energia in generale' },
  { id: 'meno_forza', label: 'Meno forza', sotto: 'i muscoli hanno meno energia' },
  { id: 'muscoli', label: 'Muscoli affaticati', sotto: 'indolenziti, o con qualche fastidio' },
];
export const COSA_E_CAMBIATO: { id: Cambiato; label: string }[] = [
  { id: 'sonno', label: 'Dormo poco' }, { id: 'squadra', label: 'La squadra ha spinto di più' }, { id: 'pensieri', label: 'Scuola, lavoro o pensieri' },
  { id: 'malato', label: 'Malanno o febbre' }, { id: 'niente', label: 'Niente' },
];
export const SENSAZIONI_PER_IMPARARE = 3; // (*) dopo 3 volte che spinge come al solito, «spossato» da solo pesa meno

/** `avanti` = niente da toccare · `prova` = decide la prossima seduta · `riposo` = è stato male. */
export type EsitoRisposta = { azione: 'avanti' | 'prova' | 'riposo'; testo: string };

/**
 * Cosa fare della risposta. Muscoli e meno forza, nelle settimane di spinta, sono normali; nello scarico o subito dopo pesano come la
 * spossatezza. `sensazioni` = quante volte di fila si era detto spossato e poi ha spinto come al solito.
 * Se la domanda è nata dai core che scendono decide comunque la seduta, qualunque cosa risponda: vincono gli esercizi.
 */
export function dopoLaRisposta(o: { motivo?: MotivoDomanda; tipo: TipoStanchezza; cambiato: Cambiato; spinta: boolean; settimanaDiSpinta?: 1 | 2 | 3; sensazioni?: number }): EsitoRisposta {
  if (o.cambiato === 'malato') return { azione: 'riposo', testo: 'Prima stai bene. Niente sedute pesanti finché non ti senti a posto, e con la febbre non ci si allena.' };
  const prova: EsitoRisposta = { azione: 'prova', testo: 'La seduta parte normale. Dopo il primo esercizio importante guardiamo come va, e se serve la alleggeriamo lì.' };
  if (o.motivo === 'core_scendono') return prova;
  if (o.tipo !== 'spossato' && o.spinta) {
    const quando = o.settimanaDiSpinta === 3 ? 'La prossima settimana si scarica.' : 'Lo scarico arriva tra poco.';
    return { azione: 'avanti', testo: `È normale: stai lavorando. ${quando}` };
  }
  if (o.tipo === 'spossato' && (o.sensazioni ?? 0) >= SENSAZIONI_PER_IMPARARE) {
    return { azione: 'avanti', testo: 'Le ultime volte ti sentivi così e hai spinto come sempre. Andiamo avanti, io tengo d\'occhio gli esercizi.' };
  }
  return prova;
}

// ─── La conferma la danno gli esercizi ─────────────────────────────────────────

export const CONFRONTO_GIORNI = 42;        // (*) le volte prima contano fino a 6 settimane
export const CONFRONTO_SEDUTE = 3;
const DOSE_SIMILE = [0.7, 1.45] as const;  // (*) stesso formato: 2 ripetizioni nell'EMOM non si confrontano con 5 a serie
const KG_SIMILI = [0.8, 1.25] as const;    // (*)
const KG_PER_RIPETIZIONE = 0.03;           // un 3 % di peso vale circa una ripetizione

interface UnaVolta { data: string; sessionKey: string; unita: string; fatta: number; prevista: number; kg: number | null; voto: number | null }

/** I log di un esercizio raggruppati per seduta, dalla più vecchia. Le serie con numeri impossibili (61 al posto di 6) sono scartate. */
/**
 * Nella seduta di forza a giri lo stesso esercizio ha massimali, serie leggere e volume (29/12): la media direbbe poco. Con dosi
 * diverse nella stessa seduta contano solo le più pesanti: più chili, o a corpo libero meno ripetizioni chieste.
 */
function serieChePesano(rr: SetLogRow[]): SetLogRow[] {
  const kg = (l: SetLogRow) => l.carico_previsto_kg ?? l.carico_fatto_kg ?? 0;
  if (new Set(rr.map((l) => `${l.quantita_prevista}|${l.carico_previsto_kg ?? ''}`)).size < 2) return rr;
  const max = Math.max(...rr.map(kg));
  if (max > 0) return rr.filter((l) => kg(l) >= max * 0.97);
  const min = Math.min(...rr.map((l) => l.quantita_prevista));
  return rr.filter((l) => l.quantita_prevista <= min);
}
function volte(logs: readonly SetLogRow[], esercizioId: string): UnaVolta[] {
  const per = new Map<string, SetLogRow[]>();
  for (const l of logs) {
    if (l.esercizio_id !== esercizioId) continue;
    const fatta = l.quantita_fatta ?? l.quantita_prevista;
    if (l.quantita_prevista > 0 && fatta > l.quantita_prevista * 3) continue;
    per.set(l.session_key, [...(per.get(l.session_key) ?? []), l]);
  }
  return [...per.entries()].map(([sessionKey, tutte]) => {
    const rr = serieChePesano(tutte);
    const kg = rr.map((l) => l.carico_fatto_kg ?? l.carico_previsto_kg).filter((x): x is number => x != null);
    const voti = rr.map((l) => l.rpe).filter((x): x is number => x != null);
    return {
      sessionKey, data: rr[0].created_at.slice(0, 10), unita: rr[0].unita,
      fatta: media(rr.map((l) => l.quantita_fatta ?? l.quantita_prevista)), prevista: media(rr.map((l) => l.quantita_prevista)),
      kg: kg.length ? media(kg) : null, voto: voti.length ? media(voti) : null,
    };
  }).sort((a, b) => a.data.localeCompare(b.data) || a.sessionKey.localeCompare(b.sessionKey));
}

const dentro = (x: number, [a, b]: readonly [number, number]) => x >= a && x <= b;
function simili(a: UnaVolta, b: UnaVolta): boolean {
  if (a.unita !== b.unita || b.fatta <= 0 || !dentro(a.prevista / b.fatta, DOSE_SIMILE)) return false;
  if ((a.kg == null) !== (b.kg == null)) return false;
  return a.kg == null || b.kg == null || dentro(a.kg / b.kg, KG_SIMILI);
}

export type EsitoCore = 'peggio' | 'solito' | 'meglio';
export interface ConfrontoCore { esercizioId: string; esito: EsitoCore; punti: number }

/**
 * Un esercizio di questa volta contro le ultime volte simili. Un punto = una ripetizione (o il 10 % sulle serie lunghe e sulle tenute)
 * o un voto. Lo stesso lavoro con un voto più alto di 1 = −1 = peggio. Più ripetizioni con lo stesso voto = meglio.
 */
function confrontaVolta(ora: UnaVolta, prima: readonly UnaVolta[], esercizioId: string): ConfrontoCore | null {
  const rif = prima.filter((p) => p.data < ora.data && giorniTra(p.data, ora.data) <= CONFRONTO_GIORNI && simili(ora, p)).slice(-CONFRONTO_SEDUTE);
  if (!rif.length) return null;
  const qRif = media(rif.map((p) => p.fatta));
  const unPunto = Math.max(1, qRif * 0.1);
  let dose = (ora.fatta - qRif) / unPunto;
  if (ora.kg != null) dose += (ora.kg / media(rif.map((p) => p.kg as number)) - 1) / KG_PER_RIPETIZIONE;
  // Se il programma gli chiedeva di meno e ha fatto tutto, il meno non è un calo: conta solo il voto
  if (dose < 0 && ora.fatta >= ora.prevista) dose = 0;
  const votiRif = rif.map((p) => p.voto).filter((x): x is number => x != null);
  const voto = ora.voto != null && votiRif.length ? ora.voto - media(votiRif) : null;
  if (voto == null && dose === 0) return null; // senza voto e con la stessa dose non dice niente
  const punti = r1(dose - (voto ?? 0));
  return { esercizioId, punti, esito: punti <= -1 ? 'peggio' : punti >= 1 ? 'meglio' : 'solito' };
}

export type EsitoSeduta = 'sensazione' | 'vera' | 'da_rivedere' | 'non_si_vede';
export interface ProvaSeduta { esito: EsitoSeduta; core: ConfrontoCore[]; testo: string }

/** I core di una seduta contro le ultime volte. `vera` con almeno 2 core peggiorati, `da_rivedere` con uno solo. Senza storico vale il voto della seduta. */
export function provaSeduta(o: { logs: readonly SetLogRow[]; sessionKey: string; votoSeduta?: number | null; votiPrima?: readonly number[] }): ProvaSeduta {
  const ids = [...new Set(o.logs.filter((l) => l.session_key === o.sessionKey && parteCore(l.esercizio_id)).map((l) => l.esercizio_id))];
  const core = ids.map((id) => {
    const v = volte(o.logs, id);
    const ora = v.find((x) => x.sessionKey === o.sessionKey);
    return ora ? confrontaVolta(ora, v, id) : null;
  }).filter((x): x is ConfrontoCore => x !== null);
  const peggio = core.filter((c) => c.esito === 'peggio').length;
  if (core.length) {
    if (peggio >= 2) return { esito: 'vera', core, testo: 'Oggi gli esercizi importanti ti sono costati più del solito. Alleggerisco le sedute pesanti che restano questa settimana.' };
    if (peggio === 1) return { esito: 'da_rivedere', core, testo: 'Un esercizio è andato peggio del solito, da solo non dice molto. Guardiamo la prossima seduta.' };
    return { esito: 'sensazione', core, testo: 'Sentivi stanchezza, ma hai spinto come sempre. Andiamo avanti così.' };
  }
  const prima = (o.votiPrima ?? []).slice(-6);
  if (o.votoSeduta != null && prima.length >= 3) {
    const piu = o.votoSeduta - media(prima);
    if (piu >= 1.5) return { esito: 'da_rivedere', core, testo: 'La seduta ti è costata più del solito. Guardiamo la prossima.' };
    return { esito: 'sensazione', core, testo: 'La seduta ti è costata come sempre. Andiamo avanti così.' };
  }
  return { esito: 'non_si_vede', core, testo: 'Sono esercizi nuovi, non ho ancora con cosa confrontarli.' };
}

/** Durante la seduta, dopo il primo core: se va peggio del solito si propone lì la versione leggera. */
export function dopoIlPrimoCore(logs: readonly SetLogRow[], sessionKey: string, esercizioId: string): 'continua' | 'proponi_leggera' {
  if (!parteCore(esercizioId)) return 'continua';
  const v = volte(logs, esercizioId);
  const ora = v.find((x) => x.sessionKey === sessionKey);
  return ora && confrontaVolta(ora, v, esercizioId)?.esito === 'peggio' ? 'proponi_leggera' : 'continua';
}

/** Quante volte di fila, dalla più recente, si era detto spossato e poi ha spinto come al solito. */
export function sensazioniDiFila(esiti: readonly EsitoSeduta[]): number {
  let n = 0;
  for (let i = esiti.length - 1; i >= 0; i--) { if (esiti[i] === 'sensazione') n++; else if (esiti[i] === 'vera') break; }
  return n;
}

// ─── L'andamento: ogni lunedì ───────────────────────────────────────────────────

export type AndamentoCore = 'salgono' | 'fermi' | 'scendono' | 'non_si_vede';

/** Le ultime 2 volte di ogni core, dentro le ultime 3 settimane. Scendono = almeno 2 core peggiorati tutte e due le volte. */
export function andamentoCore(logs: readonly SetLogRow[], oggi: string): { stato: AndamentoCore; giu: string[]; su: string[] } {
  const ids = [...new Set(logs.filter((l) => parteCore(l.esercizio_id)).map((l) => l.esercizio_id))];
  const giu: string[] = []; const su: string[] = []; let visti = 0;
  for (const id of ids) {
    const v = volte(logs, id).filter((x) => x.data <= oggi);
    const ultime = v.slice(-2).filter((x) => giorniTra(x.data, oggi) <= 21);
    if (ultime.length < 2) continue;
    const prima = v.slice(0, -2);
    const c = ultime.map((x) => confrontaVolta(x, prima, id));
    if (c.some((x) => x === null)) continue;
    visti++;
    if (c.every((x) => x!.esito === 'peggio')) giu.push(id);
    else if (c[1]!.esito === 'meglio') su.push(id);
  }
  const stato: AndamentoCore = !visti ? 'non_si_vede' : giu.length >= 2 ? 'scendono' : su.length > giu.length ? 'salgono' : 'fermi';
  return { stato, giu, su };
}

export type AndamentoStanchezza = 'meno' | 'uguale' | 'un_po' | 'molto' | 'non_si_vede';

/** La media degli ultimi 7 giorni contro il suo solito di prima. «Un po'» è normale nelle settimane di spinta. */
export function andamentoStanchezza(storico: readonly CheckinGiorno[], oggi: string): AndamentoStanchezza {
  const da = addDays(oggi, -6);
  const v = storico.filter((c) => c.date >= da && c.date <= oggi).map(energia).filter((x): x is number => x != null);
  const s = solitoPrima(storico, da);
  if (!s || v.length < 4) return 'non_si_vede';
  const giu = s.media - media(v);
  if (giu >= Math.max(1, 1.5 * s.sd)) return 'molto';
  if (giu >= Math.max(0.5, 0.5 * s.sd)) return 'un_po';
  return giu <= -Math.max(0.5, 0.5 * s.sd) ? 'meno' : 'uguale';
}

export type Causa = 'sonno' | 'squadra' | 'programma' | 'testa';
export const SONNO_BASSO_ORE = 7;

/** La causa, nell'ordine deciso: sonno, squadra, il nostro programma, la testa. */
export function cercaCausa(o: { storico: readonly CheckinGiorno[]; oggi: string; squadraPiuDura?: boolean; caricoAppSalito?: boolean; cambiato?: Cambiato | null }): Causa[] {
  const da = addDays(o.oggi, -6);
  const settimana = o.storico.filter((c) => c.date >= da && c.date <= o.oggi);
  const num = (f: (c: CheckinGiorno) => number | null | undefined) => settimana.map(f).filter((x): x is number => x != null);
  const out: Causa[] = [];
  const sonno = num((c) => c.sonno); const sonnoSolito = solitoPrima(o.storico, da, (c) => c.sonno ?? null);
  if (o.cambiato === 'sonno' || (sonno.length >= 3 && (media(sonno) < SONNO_BASSO_ORE || (sonnoSolito && sonnoSolito.media - media(sonno) >= 1)))) out.push('sonno');
  if (o.cambiato === 'squadra' || o.squadraPiuDura) out.push('squadra');
  if (o.caricoAppSalito) out.push('programma');
  const testa = num((c) => c.mentale); const testaSolito = solitoPrima(o.storico, da, (c) => c.mentale ?? null);
  if (o.cambiato === 'pensieri' || (testa.length >= 3 && testaSolito && testaSolito.media - media(testa) >= Math.max(1, testaSolito.sd))) out.push('testa');
  return out;
}

export type DecisioneSettimana = 'aumenta' | 'tieni' | 'cambia_stimolo' | 'passo_indietro' | 'chiedi' | 'scarica' | 'torna_al_retto';
/** Il lavoro della settimana dopo: sale solo se sta salendo e dorme abbastanza. I kg e le ripetizioni seguono la loro strada (lib/trainingDose). */
export type VolumeSettimana = 'su' | 'fermo' | 'giu';
export interface LetturaSettimana { decisione: DecisioneSettimana; volume: VolumeSettimana; core: AndamentoCore; stanchezza: AndamentoStanchezza; cause: Causa[]; testo: string }

/**
 * Le due domande insieme: come vanno i core, come va la stanchezza. `confermata` = in settimana la prova della seduta ha detto «vera».
 * `dopoScarico` = la settimana appena finita era di scarico: se non è tornato al suo solito, o i core scendono, non si riparte a spingere.
 * `lavoroSalito` = nelle ultime 3 settimane il lavoro è già aumentato: se i core sono fermi non manca volume, non se ne aggiunge.
 */
export function letturaSettimana(o: { logs: readonly SetLogRow[]; storico: readonly CheckinGiorno[]; oggi: string; dopoScarico?: boolean; confermata?: boolean; squadraPiuDura?: boolean; caricoAppSalito?: boolean; lavoroSalito?: boolean; cambiato?: Cambiato | null }): LetturaSettimana {
  const core = andamentoCore(o.logs, o.oggi).stato;
  const stanchezza = andamentoStanchezza(o.storico, o.oggi);
  const cause = cercaCausa(o);
  const esito = (decisione: DecisioneSettimana, volume: VolumeSettimana, testo: string): LetturaSettimana => ({ decisione, volume, core, stanchezza, cause, testo });
  const sale = stanchezza === 'un_po' || stanchezza === 'molto';
  if (o.dopoScarico && (stanchezza === 'molto' || o.confermata || core === 'scendono')) return esito('torna_al_retto', 'giu', 'Dopo la settimana leggera la stanchezza è ancora lì. Ripartiamo dall\'ultimo carico che reggevi bene.');
  if (o.confermata || (core === 'scendono' && stanchezza === 'molto')) return esito('scarica', 'giu', 'Gli esercizi importanti calano e la stanchezza sale. Anticipiamo la settimana leggera.');
  if (core === 'scendono' && sale) return esito('chiedi', 'fermo', 'Gli esercizi importanti calano. Prima di cambiare ti chiedo come stai.');
  if (core === 'scendono') return esito(stanchezza === 'non_si_vede' ? 'chiedi' : 'passo_indietro', 'fermo', 'Un passo indietro sugli esercizi che non vengono, il resto resta com\'è.');
  if (stanchezza === 'molto') return esito('chiedi', 'fermo', 'La stanchezza è molto sopra il tuo solito, ma gli esercizi reggono. Prima di cambiare ti chiedo come stai.');
  if (core === 'salgono' && cause.includes('sonno')) return esito('aumenta', 'fermo', 'Stai salendo, ma stai dormendo poco. Il lavoro resta questo: prova ad andare a letto un po\' prima.');
  if (core === 'salgono') return esito('aumenta', 'su', sale ? 'Stai salendo. Un po\' di stanchezza in più è normale: stai lavorando.' : 'Stai salendo e stai bene. Si aumenta.');
  if (core === 'fermi') {
    return o.lavoroSalito || cause.includes('sonno')
      ? esito('cambia_stimolo', 'fermo', 'Gli esercizi importanti sono fermi anche se stai già lavorando di più. Il lavoro resta questo, cambiamo gli esercizi.')
      : esito('cambia_stimolo', 'su', 'Gli esercizi importanti sono fermi e non è stanchezza. Cambiamo esercizi e aggiungiamo un po\' di lavoro.');
  }
  return esito('tieni', 'fermo', 'Non ho ancora abbastanza dati: si va avanti con il programma.');
}

// ─── Quanto regge ───────────────────────────────────────────────────────────────

export const SETTIMANE_PER_SALIRE = 2;     // (*) allo stesso lavoro, prima di aggiungerne
export const PASSO_VOLUME = 0.1;           // (*) +10 % sulla settimana più piena retta bene
export const PASSO_VOLUME_PIANO = 0.05;    // (*) dopo un campanello si risale più piano
export const CAMPANELLO_SETTIMANE = 8;     // (*)
export const SOFFITTO_SETTIMANE = 16;      // (*) per quanto l'app ricorda dove si è fermato
export const SOTTO_IL_SOFFITTO = 0.95;     // (*)
export const FERMATE_PER_QUALITA = 2;      // (*) giri di spinta in cui si è fermato, prima di passare a «meno ma più pesante»
export const LAVORO_QUALITA = 0.85;        // (*) il 15 % in meno: via prima il contorno, poi il giro leggero; i core restano
export const SETTIMANE_QUALITA = 6;        // (*) settimane di spinta rette bene prima di riprovare ad aggiungere
export const DOPO_CAMPANELLO = 0.85;       // (*) se non c'è un carico retto prima, si riparte dall'85 %

/** Una settimana passata, per una parte del corpo. `lavoro` = serie dure o carico: basta che sia sempre la stessa misura. */
export interface SettimanaRetta { lunedi: string; lavoro: number; scarico: boolean; coreScesi: boolean; frescoAllaPartita: boolean | null; campanello: boolean; /** lavora già di più ma i core sono fermi: quel lavoro in più non gli serve */ senzaFrutti?: boolean; /** quella settimana la stanchezza era sopra il suo solito */ piuStanco?: boolean }
/**
 * `volume` = si cresce anche aggiungendo lavoro. `qualita` = chi si affatica presto (Ste, 27/12: «meno volume, quindi meno serie, meno
 * esercizi e più focus su aumento di peso o progressioni»): il lavoro scende e crescono solo chili, ripetizioni e gradini.
 */
export type ModoCrescita = 'volume' | 'qualita';
export interface QuantoRegge { retta: number | null; tetto: number | null; modo: ModoCrescita; motivo: string }

/** Retta bene = i core non sono scesi, il lavoro in più ha dato frutti, è arrivato fresco alla partita (se c'era) e non è suonato il campanello. */
const rettaBene = (s: SettimanaRetta) => !s.scarico && !s.coreScesi && !s.campanello && !s.senzaFrutti && s.frescoAllaPartita !== false && s.lavoro > 0;

/**
 * Il tetto di lavoro della prossima settimana per questo ragazzo. Si parte da quello che fa davvero, non da un numero uguale per tutti.
 * La fatica arriva in ritardo: dopo un campanello non valgono le settimane dello stesso giro di spinta, anche se sembravano andate bene.
 */
export function quantoRegge(settimane: readonly SettimanaRetta[]): QuantoRegge {
  const s = [...settimane].sort((a, b) => a.lunedi.localeCompare(b.lunedi));
  const k = s.map((x) => x.campanello).lastIndexOf(true);
  const recente = k >= 0 && s.length - k <= CAMPANELLO_SETTIMANE;
  let utili = s; let riferimento = 0;
  if (recente) {
    let inizio = k; // l'inizio del giro di spinta che ha fatto suonare il campanello
    if (s[inizio].scarico) inizio--;
    while (inizio > 0 && !s[inizio - 1].scarico) inizio--;
    inizio = Math.max(0, inizio);
    const giro = s.slice(inizio, k + 1);
    riferimento = Math.max(...giro.map((x) => x.lavoro));
    utili = s.filter((x, i) => i > k || (i < inizio && x.lavoro < riferimento));
  }
  const buone = utili.filter(rettaBene);
  if (!buone.length) return recente ? { retta: null, tetto: r2(riferimento * DOPO_CAMPANELLO), modo: 'qualita', motivo: 'facciamo un passo indietro' } : { retta: null, tetto: null, modo: 'volume', motivo: 'lo sto ancora conoscendo' };
  const retta = Math.max(...buone.map((x) => x.lavoro));
  // Dove si è già fermato (campanello, o più lavoro senza frutti): per 4 mesi non ci si torna sopra
  const finestra = s.slice(-SOFFITTO_SETTIMANE);
  const fermata = (x: SettimanaRetta) => !x.scarico && !!(x.senzaFrutti || x.campanello || x.coreScesi);
  const fermate = finestra.filter(fermata).map((x) => x.lavoro);
  const soffitto = fermate.length ? Math.min(...fermate) * SOTTO_IL_SOFFITTO : Infinity;
  // In quanti giri di spinta si è fermato PER FATICA: con due non è un caso, è fatto così. Fermo ma fresco è un'altra cosa: lì si cambia esercizio
  const perFatica = (x: SettimanaRetta) => !x.scarico && !!(x.campanello || x.coreScesi || (x.senzaFrutti && x.piuStanco));
  let giri = 0; let nelGiro = false;
  for (const x of finestra) { if (x.scarico) nelGiro = false; else if (perFatica(x) && !nelGiro) { giri++; nelGiro = true; } }
  const spinta = s.filter((x) => !x.scarico && x.lavoro > 0);
  if (giri >= FERMATE_PER_QUALITA) {
    const base = Math.min(retta, ...fermate) * LAVORO_QUALITA;
    const u = spinta.slice(-SETTIMANE_QUALITA);
    const attuale = u.length ? u[u.length - 1].lavoro : base;
    const regge = u.length === SETTIMANE_QUALITA && u.every((x) => rettaBene(x) && x.lavoro <= base * 1.1);
    return { retta, tetto: r2(Math.min(soffitto, regge ? attuale * (1 + PASSO_VOLUME_PIANO) : attuale <= base * 1.1 ? Math.max(attuale, base) : base)), modo: 'qualita', motivo: 'meno serie e meno esercizi, ma più pesanti: con te funziona meglio' };
  }
  const ultime = spinta.slice(-SETTIMANE_PER_SALIRE);
  const pronto = ultime.length === SETTIMANE_PER_SALIRE && ultime.every((x) => rettaBene(x) && x.lavoro >= retta * 0.95) && !(recente && k === s.length - 1);
  const esito = (tetto: number, motivo: string): QuantoRegge => ({ retta, tetto: r2(tetto), modo: 'volume', motivo });
  if (!pronto) return esito(retta, recente && s.length - k <= 2 ? 'torniamo all\'ultimo carico retto bene' : 'si resta sulla settimana più piena retta bene');
  const passo = retta * (1 + (recente ? PASSO_VOLUME_PIANO : PASSO_VOLUME));
  if (passo > Math.max(retta, soffitto)) return esito(Math.max(retta, soffitto), 'più lavoro di così non ti dà di più: si cresce con i chili e le ripetizioni');
  return esito(passo, recente ? 'due settimane rette bene: si risale piano' : 'due settimane rette bene: si aggiunge un po\'');
}

/** Negli ultimi 3 mesi di spinta il lavoro è già aumentato? (per `letturaSettimana`: se i core sono fermi non manca volume) */
export function lavoroSalito(settimane: readonly SettimanaRetta[]): boolean {
  const v = [...settimane].sort((a, b) => a.lunedi.localeCompare(b.lunedi)).filter((x) => !x.scarico && x.lavoro > 0).slice(-9).map((x) => x.lavoro);
  return v.length >= 2 && v[v.length - 1] > Math.min(...v) * 1.05;
}

// ─── Il battito del mattino ─────────────────────────────────────────────────────

/** La media della settimana fuori dal suo solito, in su o in giù. Da sola non decide niente: rafforza una stanchezza che c'è già. */
export function battitoFuoriDalSolito(mattini: readonly { date: string; rmssd: number }[], oggi: string): 'su' | 'giu' | null {
  const da = addDays(oggi, -6);
  const ln = (f: (d: string) => boolean) => mattini.filter((m) => f(m.date) && m.rmssd > 0).map((m) => Math.log(m.rmssd));
  const sett = ln((d) => d >= da && d <= oggi); const prima = ln((d) => d < da && d >= addDays(da, -SOLITO_GIORNI));
  if (sett.length < 3 || prima.length < 7) return null;
  const banda = Math.max(0.05, 0.5 * devst(prima)); const diff = media(sett) - media(prima);
  return diff > banda ? 'su' : diff < -banda ? 'giu' : null;
}
