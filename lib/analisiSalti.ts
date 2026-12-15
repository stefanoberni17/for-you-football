/**
 * Analisi dei test di salto dal video (13/12, Ste: «dobbiamo fare in modo di usarli anche a 30 fps e dal basso a terra»).
 *
 * Entra la posa (33 punti di MediaPipe) fotogramma per fotogramma, escono i tempi: stacco, atterraggio, contatto, volo,
 * altezza dal tempo di volo, indice di forza reattiva. Modulo puro: niente browser, niente rete. Lo usa la pagina di
 * prova `/prova/test-video`, che fa il tracciamento sul telefono.
 *
 * Le scelte che lo rendono robusto con le riprese vere (provate sui video di Ste dell'11-13/12):
 * - **Niente destra e sinistra per i tempi.** Di fronte, la gamba libera passa davanti a quella d'appoggio e il
 *   tracciamento scambia i piedi. Si segue il punto più basso tra i due piedi (punta o tallone): in volo è quello che
 *   decide, e non ha etichetta. Nei test su una gamba il lato lo dice chi fa il test.
 * - **Il pavimento è quello di prima** (il più basso dei piedi nell'ultimo secondo), e lo stacco e l'atterraggio sono
 *   dove il piede è fermo: con il telefono a terra chi si avvicina «scende» nell'immagine, e chi atterra più avanti
 *   atterra «più in basso» di dove è partito. Un salto vero fa salire anche il bacino.
 * - **Un fotogramma sbagliato non conta:** mediana su tre fotogrammi, buchi brevi riempiti.
 * - **A 30 fps lo stacco cade tra due fotogrammi.** Si stima dentro l'intervallo con la velocità del piede
 *   (`STACCO_SUBFRAME`); il test con i video a 60 e 120 fps sfoltiti a 30 dice quanto si sbaglia.
 * - Tutte le soglie sono in frazioni della lunghezza della gamba (anca-caviglia), così non dipendono dalla distanza.
 */

export interface Punto { x: number; y: number; v: number }
/** Un fotogramma: il tempo in secondi e i 33 punti in pixel (null se nessuna persona) */
export interface Fotogramma { t: number; punti: Punto[] | null }

export type TestSalto = 'drop_jump' | 'salto_fermo' | 'pogo' | 'salto_una_gamba' | 'atterraggio_una_gamba';

export const G = 9.81;
/** Il piede è in aria se sta sopra il pavimento di più di così (frazione della gamba) */
export const SOGLIA_ARIA = 0.06;
/** Un volo vero: tra 0,12 e 1 secondo, con il piede che sale almeno di così */
export const VOLO_MIN_S = 0.12;
export const VOLO_MAX_S = 1.0;
/** Il volo più corto per i test che non sono il pogo (secondi; 0,25" = 8 cm) */
export const VOLO_MIN_SALTO_S = 0.25;
export const VOLO_ALTEZZA_MIN = 0.08;
/** Il pavimento: il piede più basso nell'ultimo secondo (i voli durano meno) */
export const FINESTRA_PAVIMENTO_S = 1.0;
/** Il piede è fermo sotto questa velocità (gambe al secondo): lì sono lo stacco e l'atterraggio */
export const FERMO_L_S = 0.8;
/** In un salto vero sale anche il bacino, almeno di così (frazione della gamba) */
export const BACINO_MIN = 0.1;
/** Una discesa dal box: il pavimento dopo è più basso di quello prima di almeno così */
export const DISCESA_MIN = 0.2;
/** Scendendo dal box ci si avvicina un po' al telefono a terra (nei drop jump di Ste la gamba cresce fino al 27 %):
 *  oltre così è camminare verso il telefono */
export const DISCESA_SCALA_MAX = 1.4;
/** Dopo un atterraggio vero il bacino resta lì: se oscilla più del 20 % della gamba si sta camminando */
export const TENUTA_OSCILLAZIONE_MAX = 20;
/** Dopo l'atterraggio dal box, il rimbalzo deve partire entro così */
export const RIMBALZO_MAX_S = 0.8;

// Indici di MediaPipe
const ANCA_SX = 23, ANCA_DX = 24, CAV_SX = 27, CAV_DX = 28, TALL_SX = 29, TALL_DX = 30, PUNTA_SX = 31, PUNTA_DX = 32;

export const mediana = (x: number[]) => {
  if (!x.length) return NaN;
  const s = [...x].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export interface Segnali {
  t: number[];
  dt: number;
  /** y del punto più basso dei due piedi (pixel, cresce verso il basso), null dove manca */
  basso: (number | null)[];
  /** il pavimento stimato da quello che c'era prima di ogni fotogramma */
  pavimento: (number | null)[];
  /** altezza del piede più basso sopra il pavimento, in frazioni della gamba */
  h: (number | null)[];
  /** il centro delle anche (x, y) */
  anca: ({ x: number; y: number } | null)[];
  /** lunghezza della gamba (anca-caviglia) in pixel */
  L: number;
  /** la gamba in ogni fotogramma (pixel), mediana su mezzo secondo */
  gamba: (number | null)[];
}

/** Dai fotogrammi ai segnali puliti. */
export function segnali(fotogrammi: Fotogramma[]): Segnali {
  const n = fotogrammi.length;
  const t = fotogrammi.map((f) => f.t);
  const dt = n > 1 ? mediana(t.slice(1).map((x, i) => x - t[i])) : 1 / 30;
  const piede = (p: Punto[], a: number, b: number) => Math.max(p[a].y, p[b].y);
  const grezzo: (number | null)[] = fotogrammi.map((f) => (f.punti ? Math.max(piede(f.punti, TALL_SX, PUNTA_SX), piede(f.punti, TALL_DX, PUNTA_DX)) : null));
  const ancaGrezza = fotogrammi.map((f) => (f.punti ? { x: (f.punti[ANCA_SX].x + f.punti[ANCA_DX].x) / 2, y: (f.punti[ANCA_SX].y + f.punti[ANCA_DX].y) / 2 } : null));
  const L = mediana(fotogrammi.filter((f) => f.punti).map((f) => {
    const p = f.punti as Punto[];
    return Math.abs((p[ANCA_SX].y + p[ANCA_DX].y) / 2 - (p[CAV_SX].y + p[CAV_DX].y) / 2);
  })) || 100;

  // buchi fino a 3 fotogrammi: si riempiono in linea retta
  const riempi = (s: (number | null)[]) => {
    const o = [...s];
    for (let i = 0; i < n; i++) {
      if (o[i] != null) continue;
      let j = i; while (j < n && o[j] == null) j++;
      if (i > 0 && j < n && j - i <= 3 && o[i - 1] != null) {
        const a = o[i - 1] as number, b = o[j] as number;
        for (let k = i; k < j; k++) o[k] = a + ((k - i + 1) / (j - i + 1)) * (b - a);
      }
      i = j;
    }
    return o;
  };
  // mediana su tre fotogrammi: un piede sbagliato per un fotogramma non fa un volo
  const med3 = (s: (number | null)[]) => s.map((v, i) => {
    const w = [s[i - 1], v, s[i + 1]].filter((x): x is number => x != null);
    return v == null ? null : w.length === 3 ? mediana(w) : v;
  });
  const basso = med3(riempi(grezzo));

  // Il pavimento è quello DI PRIMA (il piede più basso nell'ultimo secondo): chi si avvicina al telefono a terra
  // «scende» nell'immagine, e con il pavimento di dopo sembrerebbe in aria (Ste che va verso il telefono a fine video)
  const w = Math.max(1, Math.round(FINESTRA_PAVIMENTO_S / dt));
  const pavimento = basso.map((v, i) => {
    let m: number | null = null;
    for (let k = Math.max(0, i - w); k < i; k++) { const x = basso[k]; if (x != null && (m == null || x > m)) m = x; }
    return m ?? v;
  });
  const h = basso.map((b, i) => (b == null || pavimento[i] == null ? null : ((pavimento[i] as number) - b) / L));
  const gGrezza = fotogrammi.map((f) => {
    if (!f.punti) return null;
    const p = f.punti;
    return Math.hypot((p[ANCA_SX].x + p[ANCA_DX].x - p[CAV_SX].x - p[CAV_DX].x) / 2, (p[ANCA_SX].y + p[ANCA_DX].y - p[CAV_SX].y - p[CAV_DX].y) / 2);
  });
  const mezzo = Math.max(1, Math.round(0.25 / dt));
  const gamba = gGrezza.map((_, i) => {
    const w2 = gGrezza.slice(Math.max(0, i - mezzo), i + mezzo + 1).filter((x): x is number => x != null);
    return w2.length ? mediana(w2) : null;
  });
  return { t, dt, basso, pavimento, h, anca: ancaGrezza, L, gamba };
}

/** Un tratto in aria (o sopra il pavimento) con i tempi stimati dentro i fotogrammi */
export interface Tratto {
  /** primo e ultimo fotogramma in aria */
  da: number; a: number;
  stacco: number;      // secondi
  atterraggio: number; // secondi
  durata: number;
  /** quanto sale il piede più basso, in frazioni della gamba */
  picco: number;
  /** dove atterra rispetto a dove è partito (frazioni della gamba, + = più in basso nell'immagine) */
  dislivello: number;
  /** quanto sale il bacino sopra la posizione dello stacco (frazioni della gamba) */
  bacino: number;
  /** lunghezza della gamba nell'immagine all'atterraggio / allo stacco: molto più di 1 = si è avvicinato al telefono */
  scala: number;
}

/**
 * Lo stacco cade tra l'ultimo fotogramma con il piede fermo e il primo con il piede che sale: con la velocità del piede
 * nel primo tratto si stima quando è partito (dentro l'intervallo). Lo stesso per l'atterraggio. Senza velocità
 * leggibile, il punto di mezzo (errore medio un quarto di fotogramma).
 */
export const STACCO_SUBFRAME = true;
/** Sopra così (in gambe) un fotogramma è già in aria rispetto a quello prima (provato sul rallentatore a 120 fps sfoltito a 30: 0,015 tornava a sbagliare di un fotogramma) */
export const SOPRA_RUMORE = 0.005;

const vel = (s: Segnali, a: number, b: number) => {
  const ya = s.basso[a], yb = s.basso[b];
  return ya == null || yb == null ? null : (yb - ya) / s.L / (s.t[b] - s.t[a]); // gambe al secondo, + = scende
};
/** Quanti fotogrammi fanno circa 33 ms: le velocità per dire «fermo» si misurano su quel tratto a ogni frequenza
 *  (a 120 fps un pixel di rumore tra due fotogrammi vicini sembrerebbe una velocità alta) */
const passo33 = (s: Segnali) => Math.max(1, Math.round(1 / 30 / s.dt));
/** velocità tra il fotogramma i e quello ~33 ms dopo (o prima, con verso −1) */
const velP = (s: Segnali, i: number, verso: 1 | -1 = 1) => {
  const j = i + verso * passo33(s);
  if (j < 0 || j >= s.basso.length) return null;
  return verso === 1 ? vel(s, i, j) : vel(s, j, i);
};

/**
 * Il momento in cui il piede ha lasciato (o ritoccato) il pavimento, tra il fotogramma `fermo` e quello `mosso` vicino.
 * Il fotogramma «fermo» trovato con la velocità può essere già un filo in aria (a un saltello basso la velocità vicino
 * al pavimento è piccola): allora il passaggio è tra lui e quello ancora prima. La velocità si legge tra `mosso` e
 * `oltre` e dice da quanto il piede è in aria.
 */
function istante(s: Segnali, fermo: number, mosso: number, oltre: number): number {
  const verso = mosso > fermo ? 1 : -1;
  // se «fermo» è già un filo sopra il fotogramma prima, il passaggio dal pavimento è tra quello prima e «fermo»
  let f = fermo, m = mosso;
  const prima = fermo - verso;
  const yP = prima >= 0 && prima < s.basso.length ? s.basso[prima] : null;
  if (yP != null && s.basso[fermo] != null && yP - (s.basso[fermo] as number) > SOPRA_RUMORE * s.L) { m = fermo; f = prima; }
  const tF = s.t[f], tM = s.t[m];
  const mezzo = (tF + tM) / 2;
  if (!STACCO_SUBFRAME || oltre === m) return mezzo;
  const v = vel(s, Math.min(m, oltre), Math.max(m, oltre)), yF = s.basso[f], yM = s.basso[m];
  if (v == null || !Number.isFinite(v) || yF == null || yM == null || Math.abs(v) < FERMO_L_S) return mezzo;
  const dentro = Math.abs(yM - yF) / s.L / Math.abs(v); // da quanto tempo è in aria al fotogramma «mosso»
  const stima = tM - verso * dentro;
  return Math.min(Math.max(tF, tM), Math.max(Math.min(tF, tM), stima));
}

/** Tutti i voli (o quasi-voli) trovati: il piede più basso sopra il pavimento di prima. */
export function tratti(s: Segnali): Tratto[] {
  const out: Tratto[] = [];
  const n = s.h.length;
  let i = 0;
  while (i < n) {
    const hi = s.h[i];
    if (hi == null || hi <= SOGLIA_ARIA) { i++; continue; }
    let j = i;
    while (j + 1 < n && (s.h[j + 1] ?? -1) > SOGLIA_ARIA) j++;
    // l'apice: il punto più alto del piede
    let k = i;
    for (let q = i; q <= j; q++) if ((s.basso[q] ?? Infinity) < (s.basso[k] ?? Infinity)) k = q;
    // Si parte da metà salita, non dalla soglia: un piede appoggiato che il tracciamento mette qualche pixel sopra il
    // pavimento (il piede dietro che si stacca in un affondo, 1813 di Ste) supera la soglia ma resta fermo
    const hK = s.h[k] ?? 0, meta = Math.max(SOGLIA_ARIA, hK / 2);
    let i2 = i, j2 = j;
    while (i2 < k && (s.h[i2] ?? 0) <= meta) i2++;
    while (j2 > k && (s.h[j2] ?? 0) <= meta) j2--;
    // stacco: da metà salita, indietro finché il piede sale veloce; poi il fotogramma fermo
    let a = i2;
    while (a - 1 >= 0 && (velP(s, a, -1) ?? 0) < -FERMO_L_S) a--;
    // atterraggio: dall'ultimo sopra la soglia, avanti finché il piede scende veloce (anche oltre: atterra più avanti)
    let b = j2;
    while (b + 1 < n && (velP(s, b, 1) ?? 0) > FERMO_L_S) b++;
    if (a > 0 && b < n - 1 && a < k && b > k) {
      const p = passo33(s);
      const stacco = istante(s, a, a + 1, Math.min(k, a + 1 + p));
      const atterraggio = istante(s, b, b - 1, Math.max(k, b - 1 - p));
      const picco = ((s.basso[a] as number) - (s.basso[k] as number)) / s.L;
      const dislivello = ((s.basso[b] as number) - (s.basso[a] as number)) / s.L;
      // chi si avvicina al telefono si «allunga» nell'immagine: non è un salto (Ste che va verso il telefono a fine video)
      const scala = (s.gamba[b] ?? s.L) / (s.gamba[a] ?? s.L);
      let bacino = 0;
      const y0 = s.anca[a]?.y;
      for (let q = a; q <= b; q++) { const y = s.anca[q]?.y; if (y != null && y0 != null) bacino = Math.max(bacino, (y0 - y) / s.L); }
      out.push({ da: a, a: b, stacco, atterraggio, durata: atterraggio - stacco, picco, dislivello, bacino, scala });
    }
    i = Math.max(j, b) + 1;
  }
  return out;
}

/** Le discese dal box: il piede scende di più di DISCESA_MIN in poco tempo dopo essere stato fermo, e si ferma. */
export function discese(s: Segnali): { atterraggio: number; dislivello: number; indice: number; scala: number }[] {
  const out: { atterraggio: number; dislivello: number; indice: number; scala: number }[] = [];
  const n = s.basso.length;
  const fermoPrima = Math.max(1, Math.round(0.3 / s.dt));
  for (let i = 1; i < n; i++) {
    if ((velP(s, i, -1) ?? 0) <= FERMO_L_S * 2) continue;
    // inizio della discesa: indietro finché il piede si muove
    let a = i - 1;
    while (a - 1 >= 0 && (velP(s, a, -1) ?? 0) > FERMO_L_S) a--;
    let b = i;
    while (b + 1 < n && (velP(s, b, 1) ?? 0) > FERMO_L_S) b++;
    const ya = s.basso[a], yb = s.basso[b];
    if (ya == null || yb == null) { i = b; continue; }
    const dis = (yb - ya) / s.L;
    // prima fermo sul box (o il video parte lì): nei 0,3 s prima i piedi restano entro il 15 % della gamba
    // (prima di scendere ci si sistema sul bordo: qualche pixel di movimento non conta)
    const prima = s.basso.slice(Math.max(0, a - fermoPrima), a + 1).filter((x): x is number => x != null);
    const fermo = !prima.length || (Math.max(...prima) - Math.min(...prima)) / s.L < 0.15;
    if (dis >= DISCESA_MIN && b - a <= Math.round(0.8 / s.dt) && fermo) {
      // chi cammina verso il telefono «scende» nell'immagine ma si allunga: `scala` lo dice
      out.push({ atterraggio: istante(s, b, b - 1, Math.max(a, b - 1 - passo33(s))), dislivello: dis, indice: b, scala: (s.gamba[b] ?? s.L) / (s.gamba[a] ?? s.L) });
    }
    i = b;
  }
  return out;
}

/** Oltre così (la gamba nell'immagine cresce di più del 30 %) ci si è avvicinati al telefono: il salto resta, ma dubbio */
export const SCALA_MAX = 1.3;
/** Il piede o il bacino non salgono più di una gamba e mezza: oltre è il telefono in mano o un errore del tracciamento */
export const PICCO_MAX = 1.5;
/** All'inizio e alla fine il telefono si tocca (si avvia, si va a prenderlo): lì non si cercano salti
 *  (nei video corti, come i rallentatori, solo l'8 % della durata) */
export const MARGINE_S = 0.7;
/** Un volo atterra vicino a dove è partito: oltre così (in gambe) è camminare verso il telefono */
export const DISLIVELLO_MAX = 0.6;
/** La gamba (anca-caviglia) di un ragazzo, in metri: serve solo a dire se un volo è possibile, non a misurare */
export const GAMBA_M = 0.8;
/** Il bacino sale circa quanto dice il tempo di volo: fuori da questo rapporto il «volo» non è un salto
 *  (nei saltelli di Ste del 13/12 un fotogramma sbagliato dava 0,86" di volo, 90 cm, con il bacino salito di 12 cm) */
export const COERENZA_MIN = 0.4;
export const COERENZA_MAX = 2.5;
export const coerente = (x: Tratto) => {
  const h = altezzaDaVolo(x.durata);
  if (h < 0.05) return true; // saltelli piccoli: il rumore del bacino conta troppo
  const r = (x.bacino * GAMBA_M) / h;
  return r >= COERENZA_MIN && r <= COERENZA_MAX;
};
export const voloValido = (x: Tratto) => Number.isFinite(x.durata) && x.durata >= VOLO_MIN_S && x.durata <= VOLO_MAX_S
  && x.picco >= VOLO_ALTEZZA_MIN && x.picco <= PICCO_MAX && x.bacino >= BACINO_MIN && x.bacino <= PICCO_MAX
  && Math.abs(x.dislivello) <= DISLIVELLO_MAX && coerente(x);
/** Perché un salto valido è comunque da controllare a occhio (null = niente) */
export const dubbio = (x: Tratto): string | null => (x.scala > SCALA_MAX ? 'ti sei avvicinato al telefono: salta sul posto' : null);
/** Altezza del salto dal tempo di volo (metri) */
export function altezzaDaVolo(volo: number) { return (G * volo * volo) / 8; }

export interface Salto {
  /** atterraggio prima del salto (drop jump, pogo): da qui parte il contatto */
  arrivo: number | null;
  stacco: number;
  atterraggio: number;
  volo: number;
  contatto: number | null;
  altezza: number;        // metri
  rsi: number | null;     // altezza / contatto
  /** da controllare a occhio, con il motivo */
  dubbio: string | null;
}

const salto = (v: Tratto, arrivo: number | null): Salto => {
  const contatto = arrivo == null ? null : v.stacco - arrivo;
  const altezza = altezzaDaVolo(v.durata);
  return { arrivo, stacco: v.stacco, atterraggio: v.atterraggio, volo: v.durata, contatto, altezza, rsi: contatto && contatto > 0 ? altezza / contatto : null, dubbio: dubbio(v) };
};

export interface Stabilita { atterraggio: number; oscillazione: number; tempoStabile: number | null }

export interface RisultatoTest {
  test: TestSalto;
  salti: Salto[];
  /** atterraggio su una gamba: quanto oscilla il bacino dopo l'atterraggio */
  stabilita: Stabilita[];
  avvisi: string[];
  L: number;
  fps: number;
}

/** Quanto oscilla il bacino tra 0,3 e 2 secondi dopo un atterraggio (deviazione standard di x, in % della gamba) */
function stabilitaDopo(s: Segnali, tAtt: number): Stabilita {
  const idx = s.t.map((t, i) => ({ t, i })).filter((x) => x.t >= tAtt + 0.3 && x.t <= tAtt + 2).map((x) => x.i);
  const xs = idx.map((i) => s.anca[i]?.x).filter((x): x is number => x != null);
  const m = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length));
  // tempo per stabilizzarsi: da quando il bacino si muove meno del 2 % della gamba in 0,2 s
  let tempoStabile: number | null = null;
  const passo = Math.max(1, Math.round(0.2 / s.dt));
  for (let k = s.t.findIndex((t) => t >= tAtt); k >= 0 && k + passo < s.t.length && s.t[k] <= tAtt + 2; k++) {
    const a = s.anca[k], b = s.anca[k + passo];
    if (a && b && Math.hypot(b.x - a.x, b.y - a.y) / s.L < 0.02) { tempoStabile = s.t[k] - tAtt; break; }
  }
  return { atterraggio: tAtt, oscillazione: (sd / s.L) * 100, tempoStabile };
}

/** L'analisi di un test. */
export function analizzaTest(test: TestSalto, fotogrammi: Fotogramma[], opzioni: { altezzaImmagine?: number } = {}): RisultatoTest {
  const s = segnali(fotogrammi);
  const tr = tratti(s);
  const avvisi: string[] = [];
  const fps = 1 / s.dt;
  if (fps < 25) avvisi.push(`Il video ha ${Math.round(fps)} fotogrammi al secondo: i tempi sono poco precisi.`);
  const conPersona = fotogrammi.filter((f) => f.punti).length / Math.max(1, fotogrammi.length);
  if (conPersona < 0.6) avvisi.push('Per buona parte del video non trovo la persona intera: corpo tutto dentro l\'inquadratura.');
  const t0 = s.t[0] ?? 0, t1 = s.t[s.t.length - 1] ?? 0;
  const margine = Math.min(MARGINE_S, 0.08 * (t1 - t0));
  const dentro = (t: number) => t >= t0 + margine && t <= t1 - margine;
  // una discesa dal box: dentro il video, non più alta di una gamba e mezza, senza avvicinarsi al telefono
  const discesaVera = (d: { atterraggio: number; dislivello: number; scala: number }) => dentro(d.atterraggio) && d.dislivello <= PICCO_MAX && d.scala <= DISCESA_SCALA_MAX;
  // fuori dal pogo un salto vero vola almeno un quarto di secondo (8 cm): sotto è un passo verso il telefono
  const voloMin = test === 'pogo' ? VOLO_MIN_S : VOLO_MIN_SALTO_S;
  const voli = tr.filter((x) => voloValido(x) && x.durata >= voloMin && dentro(x.stacco) && dentro(x.atterraggio));
  // il bacino che esce in alto o i piedi che escono in basso per più di 3 fotogrammi di fila, intorno ai salti
  // (o in tutto il video se non ne trovo): andare e tornare dal telefono non conta
  const H = opzioni.altezzaImmagine;
  if (H) {
    const vicino = (t: number) => (voli.length ? voli.some((v) => t >= v.stacco - 0.6 && t <= v.atterraggio + 0.6) : dentro(t));
    let fila = 0, fuori = false;
    for (const f of fotogrammi) {
      const p = f.punti;
      const esce = !!p && vicino(f.t) && ((p[ANCA_SX].y + p[ANCA_DX].y) / 2 < 0 || Math.max(p[TALL_SX].y, p[TALL_DX].y, p[PUNTA_SX].y, p[PUNTA_DX].y) > H * 1.02);
      fila = esce ? fila + 1 : 0;
      if (fila > 3) fuori = true;
    }
    if (fuori) avvisi.push('A un certo punto esci dall\'inquadratura (testa e bacino in alto o piedi in basso): allontana il telefono.');
  }
  let salti: Salto[] = [];
  const stabilita: Stabilita[] = [];

  if (test === 'drop_jump') {
    // la discesa dal box (dislivello) e il rimbalzo subito dopo
    const ds = discese(s).filter(discesaVera);
    // per ogni rimbalzo, l'ultima discesa che finisce prima (a 120 fps una discesa può spezzarsi in più pezzi)
    voli.forEach((v) => {
      const d = ds.filter((x) => x.atterraggio < v.stacco && v.stacco - x.atterraggio <= RIMBALZO_MAX_S).pop();
      if (d) salti.push(salto(v, d.atterraggio));
    });
    if (!salti.length) avvisi.push(ds.length
      ? 'Vedo la discesa dal box ma non il rimbalzo subito dopo.'
      : 'Non vedo la discesa dal box: il box e i piedi devono stare nell\'inquadratura.');
  } else if (test === 'pogo' || test === 'salto_una_gamba') {
    // voli in fila: il contatto è tra un atterraggio e lo stacco dopo (se vicini)
    voli.forEach((v, k) => {
      const prima = k > 0 ? voli[k - 1] : null;
      const arrivo = prima && v.stacco - prima.atterraggio <= RIMBALZO_MAX_S ? prima.atterraggio : null;
      salti.push(salto(v, arrivo));
    });
  } else if (test === 'salto_fermo') {
    salti = voli.map((v) => salto(v, null));
  } else {
    // atterraggio su una gamba: la discesa (dal box o da un salto) e poi la tenuta
    // le discese vere (dentro il video, non il telefono preso in mano) e gli atterraggi dei salti
    [...discese(s).filter(discesaVera).map((d) => d.atterraggio), ...voli.map((v) => v.atterraggio)].sort((x, y) => x - y)
      .map((t) => stabilitaDopo(s, t)).filter((x) => x.oscillazione <= TENUTA_OSCILLAZIONE_MAX)
      .forEach((x) => stabilita.push(x));
    if (!stabilita.length) avvisi.push('Non trovo l\'atterraggio.');
  }
  if (test !== 'atterraggio_una_gamba' && !salti.length && !avvisi.length) avvisi.push('Non trovo salti: piedi e pavimento devono vedersi bene.');
  return { test, salti, stabilita, avvisi, L: s.L, fps };
}

/** Media e differenza destra/sinistra per i test su una gamba (in % sul lato migliore, come `COPPIE_LATO`) */
export function differenzaLati(dx: number, sx: number): number {
  const top = Math.max(dx, sx);
  return top > 0 ? Math.round((Math.abs(dx - sx) / top) * 100) : 0;
}

/**
 * Spinta e controllo insieme, per lato (13/12, Ste: «va visto tutto insieme, non solo singolo»).
 * Spinta = il salto su una gamba (cm, più è meglio); controllo = l'oscillazione del bacino dopo l'atterraggio su una
 * gamba (% della gamba, meno è meglio). Le soglie sono una prima prova, da definire con Ste.
 */
export const SPINTA_DIFF_MIN = 10;      // % sul lato migliore: sotto è normale (come le coppie per lato del Campo)
export const CONTROLLO_DIFF_MIN = 1;    // punti di oscillazione
export const CONTROLLO_RAPPORTO_MIN = 1.5;

export type CasoLato = 'ok' | 'spinta' | 'controllo' | 'tutti_e_due';
export interface LetturaLati {
  /** per lato: cosa gli manca rispetto all'altro (null = non si sa, manca un test) */
  dx: CasoLato | null;
  sx: CasoLato | null;
  frase: string;
}

export function letturaLati(spinta: { dx?: number; sx?: number }, controllo: { dx?: number; sx?: number }): LetturaLati {
  const haSpinta = spinta.dx != null && spinta.sx != null;
  const haControllo = controllo.dx != null && controllo.sx != null;
  const spintaBassa = (l: 'dx' | 'sx') => {
    if (!haSpinta) return false;
    const a = spinta[l] as number, b = spinta[l === 'dx' ? 'sx' : 'dx'] as number;
    return a < b && differenzaLati(a, b) >= SPINTA_DIFF_MIN;
  };
  const controlloPeggiore = (l: 'dx' | 'sx') => {
    if (!haControllo) return false;
    const a = controllo[l] as number, b = controllo[l === 'dx' ? 'sx' : 'dx'] as number;
    return a - b >= CONTROLLO_DIFF_MIN && a >= b * CONTROLLO_RAPPORTO_MIN;
  };
  const caso = (l: 'dx' | 'sx'): CasoLato | null => {
    if (!haSpinta && !haControllo) return null;
    const s = spintaBassa(l), c = controlloPeggiore(l);
    return s && c ? 'tutti_e_due' : s ? 'spinta' : c ? 'controllo' : 'ok';
  };
  const dx = caso('dx'), sx = caso('sx');
  const nome = { dx: 'destra', sx: 'sinistra' } as const;
  const parti: string[] = [];
  for (const l of ['dx', 'sx'] as const) {
    const c = l === 'dx' ? dx : sx;
    if (c === 'spinta') parti.push(`La ${nome[l]} spinge meno: forza e salti su quella gamba.`);
    if (c === 'controllo') parti.push(`La ${nome[l]} spinge ma tiene peggio: stabilità di caviglia e anca, atterraggi.`);
    if (c === 'tutti_e_due') parti.push(`La ${nome[l]} spinge meno e tiene peggio: prima la stabilità, poi la forza.`);
  }
  const manca = !haSpinta ? ' Manca il salto su una gamba per tutti e due i lati.' : !haControllo ? ' Manca l\'atterraggio su una gamba per tutti e due i lati.' : '';
  const frase = (parti.length ? parti.join(' ') : (haSpinta || haControllo) ? 'Nessuna differenza netta tra destra e sinistra.' : '') + manca;
  return { dx, sx, frase: frase.trim() };
}

// ─── Il rallentatore (13/12, Ste: «riusciamo a farlo ad alto frame rate?») ──────────────────────────────────────
// Dal browser la fotocamera dà 30 o 60 fotogrammi al secondo; i 120 e i 240 li ha solo il Rallentatore del
// telefono. Un video al rallentatore scelto dalla galleria può arrivare in due modi: com'è stato girato (240
// fotogrammi in un secondo vero: il tempo è già giusto) o «stirato» (ogni fotogramma mostrato a 30 al secondo:
// il tempo del video è 8 volte quello vero). La pagina chiede come è stato girato e il fattore è
// rallentatore / fotogrammi letti; la fisica del volo lo controlla.

/** Il fattore tra il tempo del video e il tempo vero: 1 se il file ha già i fotogrammi veri al secondo. */
export function fattoreRallentatore(rallentatore: number | null, fpsLetti: number): number {
  if (!rallentatore || !(fpsLetti > 0)) return 1;
  const k = rallentatore / fpsLetti;
  return k < 1.2 ? 1 : k;
}

/** Fotogrammi rimessi al tempo vero. */
export function alTempoVero(fotogrammi: Fotogramma[], fattore: number): Fotogramma[] {
  return fattore === 1 ? fotogrammi : fotogrammi.map((f) => ({ t: f.t / fattore, punti: f.punti }));
}

export const STIMA_ARIA = 0.1;        // gambe: il piede più basso sopra il pavimento per dire «in aria»
export const STIMA_FOTOGRAMMI_MIN = 6; // fotogrammi in aria (dopo aver tolto i bordi) per una parabola
export const STIMA_R2_MIN = 0.9;
export const STIMA_SALITA_MIN = 0.05; // gambe: quanto il bacino sale dai bordi del tratto alla cima

/**
 * Di quanto è rallentato il video, dalla caduta libera: in volo il bacino fa una parabola con l'accelerazione di
 * gravità. Nel tempo del video l'accelerazione è g / k²: k = √(g / a). La gamba vale `GAMBA_M`, quindi la stima
 * sbaglia del 10 % circa: basta per dire se è 1, 2, 4 o 8. Il pavimento è il piede più basso nei 3 secondi intorno
 * (un volo rallentato 8 volte dura 4 secondi di video). Null se non c'è un volo leggibile.
 */
export function stimaRallentamento(fotogrammi: Fotogramma[]): { fattore: number; voli: number } | null {
  const s = segnali(fotogrammi);
  const n = s.t.length;
  const w = Math.max(1, Math.round(3 / s.dt));
  const aria = s.basso.map((b, i) => {
    if (b == null) return false;
    let pav: number | null = null;
    for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k++) { const x = s.basso[k]; if (x != null && (pav == null || x > pav)) pav = x; }
    return pav != null && (pav - b) / s.L > STIMA_ARIA;
  });
  const stime: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!aria[i]) continue;
    let j = i; while (j < n && aria[j]) j++;
    const bordo = Math.floor((j - i) * 0.15);
    const idx: number[] = [];
    for (let k = i + bordo; k < j - bordo; k++) if (s.anca[k]) idx.push(k);
    if (idx.length >= STIMA_FOTOGRAMMI_MIN) {
      // parabola y = a·u² + b·u + c sul bacino (u = tempo dal centro, per i conti stabili)
      const t0 = s.t[idx[Math.floor(idx.length / 2)]];
      const u = idx.map((k) => s.t[k] - t0), y = idx.map((k) => (s.anca[k] as { y: number }).y);
      const S = (f: (q: number) => number) => idx.reduce((acc, _, q) => acc + f(q), 0);
      const s0 = idx.length, s1 = S((q) => u[q]), s2 = S((q) => u[q] ** 2), s3 = S((q) => u[q] ** 3), s4 = S((q) => u[q] ** 4);
      const y0 = S((q) => y[q]), y1 = S((q) => u[q] * y[q]), y2 = S((q) => u[q] ** 2 * y[q]);
      const det3 = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
      const M = [[s4, s3, s2], [s3, s2, s1], [s2, s1, s0]];
      const D = det3(M);
      if (Math.abs(D) > 1e-12) {
        const a = det3([[y2, s3, s2], [y1, s2, s1], [y0, s1, s0]]) / D;
        const b = det3([[s4, y2, s2], [s3, y1, s1], [s2, y0, s0]]) / D;
        const c = det3([[s4, s3, y2], [s3, s2, y1], [s2, s1, y0]]) / D;
        const media = y0 / s0;
        const ssTot = S((q) => (y[q] - media) ** 2), ssRes = S((q) => (y[q] - (a * u[q] ** 2 + b * u[q] + c)) ** 2);
        const acc = ((2 * a) / s.L) * GAMBA_M; // m/s² nel tempo del video, verso il basso (y cresce in basso)
        // un volo vero: il bacino sale e riscende, con la cima dentro il tratto (non la discesa dal box, non il
        // tempo fermo sul box) e un dislivello che si vede
        const uMin = u[0], uMax = u[u.length - 1], uCima = a > 0 ? -b / (2 * a) : NaN;
        const yCima = a * uCima ** 2 + b * uCima + c;
        const sale = (Math.min(y[0], y[y.length - 1]) - yCima) / s.L;
        const dentro = uCima > uMin + 0.25 * (uMax - uMin) && uCima < uMax - 0.25 * (uMax - uMin);
        const k = acc > 0 ? Math.sqrt(G / acc) : NaN;
        // sotto 0,5 il video andrebbe più veloce del vero: è il tracciamento che sbaglia, non un volo da contare
        if (k >= 0.5 && k <= 16 && dentro && sale >= STIMA_SALITA_MIN && ssTot > 0 && 1 - ssRes / ssTot >= STIMA_R2_MIN) stime.push(k);
      }
    }
    i = j;
  }
  if (!stime.length) return null;
  return { fattore: mediana(stime), voli: stime.length };
}

/** Avviso se la scelta (normale o rallentatore) non torna con la fisica del volo. La stima sbaglia anche del 30 %
 *  con le riprese vere (gamba misurata in prospettiva): si avvisa solo quando la differenza è grande. */
export function avvisoRallentatore(fattoreScelto: number, stima: { fattore: number } | null): string | null {
  if (!stima) return null;
  const k = stima.fattore;
  if (fattoreScelto === 1) {
    return k >= 2 ? `Il video sembra al rallentatore (circa ${Math.round(k)} volte più lento del vero): scegli «Rallentatore» e rifai l'analisi.` : null;
  }
  const r = k / fattoreScelto;
  if (r > 0.6 && r < 1.7) return null;
  if (k < 1.5) return 'Il video sembra a velocità normale: scegli «Velocità normale» e rifai l\'analisi.';
  return `Dal volo il video sembra rallentato circa ${Math.round(k)} volte, non ${Math.round(fattoreScelto)}: controlla 120 o 240.`;
}

// ─── La lettura precisa solo dove serve (13/12, Ste: «è troppo lento») ─────────────────────────────────────────────
// Un video a 120 dell'iPhone si riproduce a 30-60 fotogrammi; quelli in più si leggono solo saltando a uno alla volta,
// e ogni salto costa all'iPhone circa 2 secondi. Si rileggono solo i fotogrammi attorno ai momenti che decidono i
// tempi: l'arrivo a terra (dal box), lo stacco e l'atterraggio di ogni salto.

/** Quanto prima dell'arrivo (o dello stacco) e quanto dopo l'atterraggio si rilegge, in secondi (dopo: 0,45 dal 14/12,
 *  perché il movimento guarda anche i 0,4 s dell'atterraggio, `ATTERRAGGIO_S` in lib/movimentoSalti.ts) */
export const RILETTURA_PRIMA_S = 0.15;
export const RILETTURA_DOPO_S = 0.45;
/** Due tratti più vicini di così si rileggono insieme */
const RILETTURA_UNISCI_S = 0.3;

/**
 * I tratti del video da rileggere lentamente, uno per salto (dall'arrivo a terra, o dallo stacco, fino
 * all'atterraggio), con un margine prima perché la posa si assesti; i tratti vicini si uniscono.
 */
export function trattiDaRileggere(r: RisultatoTest): [number, number][] {
  const grezzi = r.salti
    .map((s) => [(s.arrivo ?? s.stacco) - RILETTURA_PRIMA_S, s.atterraggio + RILETTURA_DOPO_S] as [number, number])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a)
    .sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const [a, b] of grezzi) {
    const ultimo = out[out.length - 1];
    if (ultimo && a - ultimo[1] < RILETTURA_UNISCI_S) ultimo[1] = Math.max(ultimo[1], b);
    else out.push([Math.max(0, a), b]);
  }
  return out;
}

/** Buco massimo tra due fotogrammi veri entro cui si stima la posizione in mezzo */
export const BUCO_INTERPOLABILE_S = 0.1;

/**
 * I fotogrammi letti veloci e quelli riletti su una griglia regolare a `fps` (l'analisi conta i passi in fotogrammi e
 * vuole la distanza regolare: mescolati e basta, i tempi attorno al salto si sfasavano di 20 ms). Dove c'è un
 * fotogramma vero si usa quello (vince il riletto), altrimenti la posa in mezzo ai due vicini, se sono a meno di
 * `BUCO_INTERPOLABILE_S`.
 */
export function unisciFotogrammi(veloci: Fotogramma[], precisi: Fotogramma[], fps: number): Fotogramma[] {
  const precisiIdx = new Set(precisi.map((f) => Math.round(f.t * fps)));
  const veri = [...veloci.filter((f) => !precisiIdx.has(Math.round(f.t * fps))), ...precisi].sort((a, b) => a.t - b.t);
  if (veri.length < 2) return veri;
  const out: Fotogramma[] = [];
  const primo = Math.round(veri[0].t * fps), ultimo = Math.round(veri[veri.length - 1].t * fps);
  let j = 0;
  for (let i = primo; i <= ultimo; i++) {
    const t = i / fps;
    while (j + 1 < veri.length && veri[j + 1].t <= t + 0.3 / fps) j++;
    const a = veri[j], b = veri[j + 1];
    if (Math.abs(a.t - t) <= 0.3 / fps) { out.push({ t, punti: a.punti }); continue; }
    if (!b || !a.punti || !b.punti || b.t - a.t > BUCO_INTERPOLABILE_S || t < a.t) { out.push({ t, punti: null }); continue; }
    const w = (t - a.t) / (b.t - a.t);
    out.push({ t, punti: a.punti.map((p, k) => ({ x: p.x + w * ((b.punti as Punto[])[k].x - p.x), y: p.y + w * ((b.punti as Punto[])[k].y - p.y), v: Math.min(p.v, (b.punti as Punto[])[k].v) })) });
  }
  return out;
}
