/**
 * L'equilibrio su una gamba a occhi chiusi, dal video (14/12, Ste: «ripresa di 60 secondi in equilibrio a occhi chiusi
 * e vedere quanto movimento di compensazione viene fatto»).
 *
 * È lo stesso test che il Campo ha già («Fascia — Equilibrio occhi chiusi», contato a mano con il cronometro): il video
 * dà i secondi senza cronometro e in più le compensazioni. Telefono fermo, di fronte, tutto il corpo dentro.
 *
 * Cosa si misura, sui punti della posa (MediaPipe), in lunghezze della gamba (anca-caviglia, così non dipende da
 * quanto è lontano il telefono):
 * - **secondi**: da quando il piede libero si stacca a quando torna giù la prima volta (al massimo 60);
 * - **appoggi**: quante volte il piede libero tocca terra nei 60 secondi;
 * - **braccia**: quante volte un polso si allontana dalla sua posizione di partenza (le braccia che cercano l'equilibrio);
 * - **busto**: quante volte il busto si piega rispetto all'inizio, e di quanto al massimo;
 * - **oscillazione** del bacino: deviazione standard, in % della gamba (come nell'atterraggio su una gamba).
 *
 * Modulo puro. Le soglie sono mie (14/12), da tarare sui video di Ste: per ora solo numeri e confronto con sé stessi.
 */
import { mediana, type Fotogramma, type Punto } from './analisiSalti';

const SPALLA_SX = 11, SPALLA_DX = 12, POLSO_SX = 15, POLSO_DX = 16, ANCA_SX = 23, ANCA_DX = 24, CAV_SX = 27, CAV_DX = 28;

/** La durata del test */
export const EQ_DURATA_S = 60;
/** Il piede libero è sollevato quando la sua caviglia sta più in alto dell'altra di così (gambe)… */
export const EQ_SU = 0.12;
/** …per almeno così (secondi): l'inizio del test */
export const EQ_SU_S = 0.3;
/** È tornato giù quando la differenza scende sotto così (gambe)… */
export const EQ_GIU = 0.05;
/** …per almeno così (secondi): un appoggio */
export const EQ_GIU_S = 0.25;
/** Un polso che si sposta dalla posizione di partenza più di così (gambe) è un braccio che compensa; torna sotto `EQ_BRACCIO_FINE` */
export const EQ_BRACCIO = 0.25;
export const EQ_BRACCIO_FINE = 0.15;
/** Il busto che si piega più di così (gradi) rispetto all'inizio; torna sotto `EQ_BUSTO_FINE` */
export const EQ_BUSTO = 8;
export const EQ_BUSTO_FINE = 5;
/** Una compensazione conta se dura almeno così (secondi) */
export const EQ_EVENTO_MIN_S = 0.2;
/** La posizione di partenza di braccia e busto: la media di questi secondi dopo lo stacco del piede */
export const EQ_PARTENZA_S = 1;

export interface RisultatoEquilibrio {
  /** la gamba d'appoggio */
  gamba: 'dx' | 'sx' | null;
  /** quando il piede libero si stacca (secondi del video) */
  inizio: number | null;
  /** secondi in equilibrio prima del primo appoggio (al massimo 60) */
  secondi: number;
  /** arrivato a 60 secondi senza appoggiare */
  completo: boolean;
  /** il video finisce prima dei 60 secondi senza un appoggio */
  videoCorto: boolean;
  /** appoggi del piede libero nei 60 secondi */
  appoggi: number;
  /** compensazioni con le braccia */
  braccia: number;
  /** il busto che si piega: quante volte e di quanto al massimo (gradi rispetto all'inizio) */
  busto: { volte: number; massimo: number };
  /** deviazione standard del bacino nel tempo in equilibrio, % della gamba (destra-sinistra e su-giù insieme) */
  oscillazione: number;
  /** quanto si sposta al massimo il bacino dalla sua media, % della gamba */
  spostamentoMax: number;
  avvisi: string[];
}

const medio = (a: Punto, b: Punto) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const ok = (p: Punto | undefined) => !!p && p.v >= 0.3;

/** Mediana su tre: un fotogramma sbagliato non fa un evento */
function liscia(v: (number | null)[]): (number | null)[] {
  return v.map((x, i) => {
    if (x == null) return null;
    const w = [v[i - 1], x, v[i + 1]].filter((y): y is number => y != null);
    return w.length === 3 ? mediana(w) : x;
  });
}

/** Quante volte un segnale supera `su` (e torna sotto `giu` prima di contarne un altro), per almeno `minS` secondi */
function eventi(t: number[], v: (number | null)[], su: number, giu: number, minS: number): number {
  let n = 0, dentro = false, da = 0, contato = false;
  for (let i = 0; i < v.length; i++) {
    const x = v[i];
    if (x == null) continue;
    if (!dentro && x > su) { dentro = true; da = t[i]; contato = false; }
    else if (dentro && x < giu) dentro = false;
    if (dentro && !contato && t[i] - da >= minS) { n++; contato = true; }
  }
  return n;
}

/** L'analisi di un video di equilibrio su una gamba. */
export function analizzaEquilibrio(fotogrammi: Fotogramma[]): RisultatoEquilibrio {
  const avvisi: string[] = [];
  const F = fotogrammi.filter((f) => f.punti && ok(f.punti[CAV_SX]) && ok(f.punti[CAV_DX]) && ok(f.punti[ANCA_SX]) && ok(f.punti[ANCA_DX]));
  const vuoto: RisultatoEquilibrio = { gamba: null, inizio: null, secondi: 0, completo: false, videoCorto: false, appoggi: 0, braccia: 0, busto: { volte: 0, massimo: 0 }, oscillazione: 0, spostamentoMax: 0, avvisi };
  if (F.length < 10) { avvisi.push('Non trovo la persona intera: tutto il corpo e i piedi dentro l\'inquadratura.'); return vuoto; }
  if (F.length / Math.max(1, fotogrammi.length) < 0.6) avvisi.push('Per buona parte del video non trovo la persona intera: corpo tutto dentro l\'inquadratura.');

  const t = F.map((f) => f.t);
  const P = F.map((f) => f.punti as Punto[]);
  // la lunghezza della gamba: anca-caviglia, la mediana delle due
  const L = mediana(P.flatMap((p) => [Math.hypot(p[ANCA_DX].x - p[CAV_DX].x, p[ANCA_DX].y - p[CAV_DX].y), Math.hypot(p[ANCA_SX].x - p[CAV_SX].x, p[ANCA_SX].y - p[CAV_SX].y)]));
  if (!(L > 0)) { avvisi.push('Non riesco a misurare la gamba.'); return vuoto; }

  // + = la caviglia destra più in basso (y cresce verso il basso): appoggio sulla destra
  const disl = liscia(P.map((p) => (p[CAV_DX].y - p[CAV_SX].y) / L));
  const alzato = disl.map((d) => (d == null ? null : Math.abs(d)));

  // l'inizio: il piede libero su per almeno EQ_SU_S
  let inizio: number | null = null, iInizio = -1;
  for (let i = 0, da = -1; i < alzato.length; i++) {
    const a = alzato[i];
    if (a != null && a > EQ_SU) { if (da < 0) da = i; if (t[i] - t[da] >= EQ_SU_S) { inizio = t[da]; iInizio = da; break; } }
    else if (a != null) da = -1;
  }
  if (inizio == null) { avvisi.push('Non vedo il piede che si stacca da terra: il piede libero deve salire bene, e tutti e due i piedi dentro l\'inquadratura.'); return vuoto; }

  const fineTest = inizio + EQ_DURATA_S;
  const nel = (i: number) => t[i] >= inizio && t[i] <= fineTest;
  const segni = disl.filter((d, i): d is number => d != null && nel(i) && Math.abs(d) > EQ_SU);
  const gamba: 'dx' | 'sx' = mediana(segni) > 0 ? 'dx' : 'sx';

  // gli appoggi: il piede libero giù per almeno EQ_GIU_S; il primo chiude i secondi
  let appoggi = 0, primo: number | null = null;
  for (let i = iInizio, da = -1, contato = false; i < alzato.length && t[i] <= fineTest; i++) {
    const a = alzato[i];
    if (a == null) continue;
    if (a < EQ_GIU) {
      if (da < 0) { da = i; contato = false; }
      if (!contato && t[i] - t[da] >= EQ_GIU_S) { appoggi++; contato = true; if (primo == null) primo = t[da]; }
    } else if (a > EQ_SU) da = -1;
  }
  const ultimo = t[t.length - 1];
  const secondi = Math.min(EQ_DURATA_S, (primo ?? Math.min(ultimo, fineTest)) - inizio);
  const completo = primo == null && ultimo >= fineTest - 0.2;
  const videoCorto = primo == null && !completo;
  if (videoCorto) avvisi.push(`Il video finisce dopo ${Math.round(secondi)} secondi in equilibrio: per il test intero servono ${EQ_DURATA_S} secondi.`);

  // il tempo in equilibrio (fino al primo appoggio), dove si guardano braccia, busto e bacino
  const fineEq = inizio + secondi;
  const idx = t.map((_, i) => i).filter((i) => t[i] >= inizio && t[i] <= fineEq);
  const tt = idx.map((i) => t[i]);
  const partenza = idx.filter((i) => t[i] <= inizio + EQ_PARTENZA_S);

  // braccia: lo spostamento di ciascun polso dalla sua posizione di partenza, rispetto al bacino
  const bacino = (p: Punto[]) => medio(p[ANCA_SX], p[ANCA_DX]);
  let braccia = 0;
  for (const polso of [POLSO_DX, POLSO_SX]) {
    const rel = idx.map((i) => (ok(P[i][polso]) ? { x: P[i][polso].x - bacino(P[i]).x, y: P[i][polso].y - bacino(P[i]).y } : null));
    const base = partenza.map((i) => (ok(P[i][polso]) ? { x: P[i][polso].x - bacino(P[i]).x, y: P[i][polso].y - bacino(P[i]).y } : null)).filter((x): x is { x: number; y: number } => !!x);
    if (base.length < 3) continue;
    const bx = mediana(base.map((b) => b.x)), by = mediana(base.map((b) => b.y));
    braccia += eventi(tt, liscia(rel.map((r) => (r ? Math.hypot(r.x - bx, r.y - by) / L : null))), EQ_BRACCIO, EQ_BRACCIO_FINE, EQ_EVENTO_MIN_S);
  }

  // busto: l'angolo spalle-bacino rispetto alla verticale, contro quello di partenza
  const angBusto = (p: Punto[]) => {
    if (!ok(p[SPALLA_SX]) || !ok(p[SPALLA_DX])) return null;
    const s = medio(p[SPALLA_SX], p[SPALLA_DX]), b = bacino(p);
    return (Math.atan2(s.x - b.x, b.y - s.y) * 180) / Math.PI;
  };
  const baseBusto = mediana(partenza.map((i) => angBusto(P[i])).filter((x): x is number => x != null));
  const diffBusto = liscia(idx.map((i) => { const a = angBusto(P[i]); return a == null || !Number.isFinite(baseBusto) ? null : Math.abs(a - baseBusto); }));
  const busto = {
    volte: eventi(tt, diffBusto, EQ_BUSTO, EQ_BUSTO_FINE, EQ_EVENTO_MIN_S),
    massimo: Math.round(Math.max(0, ...diffBusto.filter((x): x is number => x != null))),
  };

  // bacino: deviazione standard e spostamento massimo dalla media, in % della gamba
  const bs = idx.map((i) => bacino(P[i]));
  const mx = bs.reduce((a, b) => a + b.x, 0) / Math.max(1, bs.length), my = bs.reduce((a, b) => a + b.y, 0) / Math.max(1, bs.length);
  const dist = bs.map((b) => Math.hypot(b.x - mx, b.y - my));
  const sd = Math.sqrt(dist.reduce((a, d) => a + d * d, 0) / Math.max(1, dist.length));
  const r1 = (x: number) => Math.round(x * 10) / 10;

  return {
    gamba, inizio, secondi: r1(secondi), completo, videoCorto, appoggi, braccia, busto,
    oscillazione: r1((sd / L) * 100), spostamentoMax: r1((Math.max(0, ...dist) / L) * 100), avvisi,
  };
}

/** Le righe per l'atleta (solo numeri, niente giudizi: le soglie arrivano con Ste) */
export function righeEquilibrio(r: RisultatoEquilibrio): string[] {
  if (r.inizio == null) return [];
  return [
    r.completo ? `${EQ_DURATA_S} secondi senza appoggiare il piede` : r.videoCorto ? `${Math.round(r.secondi)} secondi (il video finisce prima)` : `${Math.round(r.secondi)} secondi prima di appoggiare il piede`,
    `Appoggi del piede in ${EQ_DURATA_S} secondi: ${r.appoggi}`,
    `Braccia che compensano: ${r.braccia} ${r.braccia === 1 ? 'volta' : 'volte'}`,
    `Busto che si piega: ${r.busto.volte} ${r.busto.volte === 1 ? 'volta' : 'volte'}${r.busto.volte ? `, al massimo ${r.busto.massimo}°` : ''}`,
    `Oscillazione del bacino: ${r.oscillazione.toFixed(1)} % della gamba (al massimo ${r.spostamentoMax.toFixed(1)} %)`,
  ];
}
