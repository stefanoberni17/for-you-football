/**
 * Il movimento nei test di salto (14/12, Ste: «analizzare il movimento del ginocchio, oscillazione delle braccia per
 * spingere su, ecc. per dare consigli e utilizzare poi i dati»).
 *
 * Parte dai salti che `analizzaTest` ha già trovato (arrivo, stacco, atterraggio) e misura sulla posa quello che il
 * telefono vede. Modulo puro: niente browser, niente rete. Per ora solo NUMERI, niente consigli: le soglie le decide
 * Ste dagli studi (docs/analisi-video-proposta.md).
 *
 * Due inquadrature, due cose diverse (la misura è piatta, 2D):
 * - **Di lato**: quanto piega il ginocchio e l'anca nel contatto, quanto si inclina il busto, le braccia (quanto in
 *   alto arrivano allo stacco e quando arrivano in cima), quanto piega il ginocchio all'atterraggio dopo il salto.
 * - **Di fronte**: il ginocchio destro e sinistro verso l'interno (angolo del ginocchio visto di fronte) nel punto più
 *   basso del contatto e dell'atterraggio.
 * L'inquadratura si riconosce dalla larghezza delle spalle rispetto al busto. Con il telefono di tre quarti gli angoli
 * sbagliano: si dice e non si misura.
 *
 * Angoli: 180° = gamba distesa; «piega» = 180 − angolo (0° distesa, 90° ad angolo retto).
 */

import { mediana, type Fotogramma, type Punto, type RisultatoTest } from './analisiSalti';
import { filtraPunti } from './filtroPose';

// Indici di MediaPipe (sx/dx = della persona)
const NASO = 0, ORECCHIO_SX = 7, ORECCHIO_DX = 8, SPALLA_SX = 11, SPALLA_DX = 12, POLSO_SX = 15, POLSO_DX = 16, ANCA_SX = 23, ANCA_DX = 24;
const GIN_SX = 25, GIN_DX = 26, CAV_SX = 27, CAV_DX = 28;

/** Spalle larghe meno di così rispetto al busto: di lato. Più di `VISTA_FRONTE_MIN`: di fronte. In mezzo: tre quarti. */
export const VISTA_LATO_MAX = 0.3;
export const VISTA_FRONTE_MIN = 0.5;
/** Il salto da fermo non ha un arrivo: il piegamento si cerca in questo tempo prima dello stacco */
export const CONTROMOVIMENTO_S = 0.8;
/** L'atterraggio dopo il salto: il ginocchio si guarda per così */
export const ATTERRAGGIO_S = 0.4;
/** Le braccia: la cima si cerca fino a così dopo lo stacco */
export const BRACCIA_DOPO_S = 0.3;
/** Un piede più alto dell'altro di così (gambe) per tutto il contatto: il salto è su una gamba */
export const UNA_GAMBA_DISLIVELLO = 0.15;
/** Un punto vale se MediaPipe lo vede almeno così */
export const VISIBILE_MIN = 0.3;

export type Vista = 'lato' | 'fronte' | 'tre_quarti';

export interface MovimentoSalto {
  stacco: number;
  /** con un arrivo (drop jump, pogo) il contatto è da terra a terra; senza, è il piegamento prima dello stacco */
  conArrivo: boolean;
  /** atterraggio su una gamba: c'è solo l'atterraggio (`stacco` = il momento dell'atterraggio) */
  soloAtterraggio?: boolean;
  /** angolo del ginocchio (180 = disteso) all'arrivo, nel punto più piegato del contatto e allo stacco */
  ginocchio?: { arrivo: number | null; minimo: number; stacco: number; quando: number };
  /** angolo dell'anca (spalla-anca-ginocchio) nel punto più piegato */
  anca?: number;
  /** inclinazione del busto in avanti rispetto alla verticale, al massimo nel contatto (gradi) */
  busto?: number;
  /**
   * Le braccia: altezza del polso più alto rispetto alle spalle (in lunghezze della gamba, + = sopra) nel punto più
   * basso del contatto e allo stacco; `spalle` = quando i polsi passano l'altezza delle spalle salendo, in secondi
   * rispetto allo stacco (negativo = prima; null se non le passano entro `BRACCIA_DOPO_S`). Di lato contano solo i
   * polsi davanti al corpo (un braccio teso indietro è alto ma non spinge su), e `dietro` = quanto il polso va dietro
   * la spalla nel contatto (gambe)
   */
  braccia?: { basso: number; stacco: number; spalle: number | null; dietro?: number };
  /** angolo del ginocchio più piegato nell'atterraggio dopo il salto */
  atterraggio?: number;
  /** quanto scende il bacino (in lunghezze della gamba) nel contatto e nell'atterraggio: si vede di lato e di fronte */
  bacino?: { contatto: number | null; atterraggio: number | null };
  /** di fronte: ginocchio verso l'interno (gradi, + = verso l'interno, − = verso l'esterno), per gamba; nei test su
   *  una gamba solo quella d'appoggio */
  valgo?: { contatto: { dx: number | null; sx: number | null } | null; atterraggio: { dx: number | null; sx: number | null } | null };
  /** di fronte: quanto il ginocchio va verso l'interno DAL TOCCO al punto più basso (gradi, + = verso l'interno). Dalla
   *  ricerca del 14/12: con MediaPipe il valore assoluto è spostato di molti gradi, la variazione dal contatto no */
  valgoDalTocco?: { contatto: { dx: number | null; sx: number | null } | null; atterraggio: { dx: number | null; sx: number | null } | null };
  /** di fronte, a due gambe: distanza tra le ginocchia / distanza tra le caviglie nel punto più basso (1 = ginocchia
   *  sopra le caviglie, sotto 1 = ginocchia verso l'interno). Nel drop jump regge meglio dell'angolo contro il 3D
   *  (Mizner 2012, r² 0,25 contro 0,15) */
  rapporto?: { contatto: number | null; atterraggio: number | null };
}

export interface Movimento {
  vista: Vista;
  /** spalle / busto (per controllo) */
  larghezzaSpalle: number;
  /** la gamba usata di lato: quella più visibile (o quella d'appoggio nei test su una gamba) */
  gamba: 'dx' | 'sx' | null;
  salti: MovimentoSalto[];
  avvisi: string[];
}

/** Angolo in B tra BA e BC, in gradi */
export function angolo(a: Punto, b: Punto, c: Punto): number {
  const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (!n) return NaN;
  return (Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / n))) * 180) / Math.PI;
}

const medio = (a: Punto, b: Punto): Punto => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) });

/** Di lato, di fronte o di tre quarti: larghezza delle spalle sul busto, mediana sul video */
export function vistaDi(fotogrammi: Fotogramma[]): { vista: Vista; larghezza: number } {
  const r = fotogrammi.filter((f) => f.punti).map((f) => {
    const p = f.punti as Punto[];
    const busto = Math.hypot(medio(p[SPALLA_SX], p[SPALLA_DX]).x - medio(p[ANCA_SX], p[ANCA_DX]).x, medio(p[SPALLA_SX], p[SPALLA_DX]).y - medio(p[ANCA_SX], p[ANCA_DX]).y);
    return busto ? Math.abs(p[SPALLA_SX].x - p[SPALLA_DX].x) / busto : NaN;
  }).filter(Number.isFinite);
  const larghezza = mediana(r);
  const vista: Vista = !Number.isFinite(larghezza) ? 'tre_quarti' : larghezza <= VISTA_LATO_MAX ? 'lato' : larghezza >= VISTA_FRONTE_MIN ? 'fronte' : 'tre_quarti';
  return { vista, larghezza };
}

/** Mediana su tre valori vicini: un fotogramma sbagliato non fa il minimo */
function liscia(v: (number | null)[]): (number | null)[] {
  return v.map((x, i) => {
    if (x == null) return null;
    const w = [v[i - 1], x, v[i + 1]].filter((y): y is number => y != null && Number.isFinite(y));
    return w.length === 3 ? mediana(w) : x;
  });
}

/**
 * Quanto il ginocchio va verso l'interno visto di fronte: 180 − angolo anca-ginocchio-caviglia, con il segno + se il
 * ginocchio sta dalla parte del centro del corpo rispetto alla linea anca-caviglia.
 */
export function valgoGamba(anca: Punto, gin: Punto, cav: Punto, centroX: number): number {
  const piega = 180 - angolo(anca, gin, cav);
  // x della linea anca-caviglia all'altezza del ginocchio
  const k = cav.y === anca.y ? 0.5 : (gin.y - anca.y) / (cav.y - anca.y);
  const xLinea = anca.x + k * (cav.x - anca.x);
  const versoCentro = Math.sign(centroX - anca.x);
  const lato = Math.sign(gin.x - xLinea);
  return lato === 0 || versoCentro === 0 ? 0 : lato === versoCentro ? piega : -piega;
}

/** Le coppie destra/sinistra (spalle, gomiti, polsi, anche, ginocchia, caviglie, talloni, punte) in ordine dalla
 *  posizione nell'immagine: la destra della persona a sinistra. Si decide sulle anche e vale per tutto il lato */
const COPPIE: [number, number][] = [[11, 12], [13, 14], [15, 16], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32]];
export function ordinaFronte(f: Fotogramma): Fotogramma {
  const p = f.punti;
  if (!p) return f;
  const q = [...p];
  // per le gambe conta il ginocchio (se le anche sono quasi sovrapposte decide quello), per il braccio la spalla
  const scambiaGambe = p[GIN_DX].x > p[GIN_SX].x;
  const scambiaBraccia = p[SPALLA_DX].x > p[SPALLA_SX].x;
  for (const [sx, dx] of COPPIE) {
    const gamba = sx >= 23;
    if (gamba ? scambiaGambe : scambiaBraccia) { q[sx] = p[dx]; q[dx] = p[sx]; }
  }
  return { t: f.t, punti: q };
}

/** Il movimento nei salti trovati dall'analisi dei tempi. */
export function analizzaMovimento(grezzi: Fotogramma[], r: RisultatoTest): Movimento {
  // i punti filtrati come in biomeccanica (mediana su tre, buchi brevi, Butterworth a fase zero): prima degli angoli
  // di fronte MediaPipe a volte scambia destra e sinistra da un fotogramma all'altro: prima di filtrare ogni coppia si
  // rimette in ordine dalla posizione nell'immagine (la destra di chi guarda il telefono sta a sinistra), altrimenti il
  // filtro mescola le due gambe
  const { vista, larghezza } = vistaDi(grezzi);
  const fotogrammi = filtraPunti(vista === 'fronte' ? grezzi.map(ordinaFronte) : grezzi);
  const avvisi: string[] = [];
  const t = fotogrammi.map((f) => f.t);
  const idx = (da: number, a: number) => t.map((x, i) => (x >= da && x <= a ? i : -1)).filter((i) => i >= 0);
  const vicino = (x: number) => { let m = 0; for (let i = 1; i < t.length; i++) if (Math.abs(t[i] - x) < Math.abs(t[m] - x)) m = i; return m; };
  const L = r.L || 100;

  if (vista === 'tre_quarti') avvisi.push('Il telefono è di tre quarti: per gli angoli mettilo proprio di lato (ginocchio, anca, braccia) o proprio di fronte (ginocchio verso l\'interno).');

  // di lato: la gamba più visibile; nei test su una gamba, quella più in basso (d'appoggio) nei contatti
  let gamba: 'dx' | 'sx' | null = null;
  const unaGamba = r.test === 'salto_una_gamba' || r.test === 'atterraggio_una_gamba';
  if (vista === 'lato') {
    let pdx = 0, psx = 0;
    const finestre = r.salti.map((s) => [s.arrivo ?? s.stacco - 0.3, s.stacco] as [number, number]);
    for (const [da, a] of finestre.length ? finestre : [[t[0], t[t.length - 1]] as [number, number]]) {
      for (const i of idx(da, a)) {
        const p = fotogrammi[i].punti; if (!p) continue;
        if (unaGamba) { pdx += p[CAV_DX].y; psx += p[CAV_SX].y; } else { pdx += p[GIN_DX].v + p[CAV_DX].v; psx += p[GIN_SX].v + p[CAV_SX].v; }
      }
    }
    gamba = pdx >= psx ? 'dx' : 'sx';
  }
  const G = gamba === 'sx' ? { anca: ANCA_SX, gin: GIN_SX, cav: CAV_SX, spalla: SPALLA_SX } : { anca: ANCA_DX, gin: GIN_DX, cav: CAV_DX, spalla: SPALLA_DX };
  const vede = (p: Punto[], ...k: number[]) => k.every((j) => (p[j]?.v ?? 0) >= VISIBILE_MIN);

  const angGin = liscia(fotogrammi.map((f) => (f.punti && vede(f.punti, G.anca, G.gin, G.cav) ? angolo(f.punti[G.anca], f.punti[G.gin], f.punti[G.cav]) : null)));
  const angAnca = liscia(fotogrammi.map((f) => (f.punti && vede(f.punti, G.spalla, G.anca, G.gin) ? angolo(f.punti[G.spalla], f.punti[G.anca], f.punti[G.gin]) : null)));
  const busto = liscia(fotogrammi.map((f) => {
    if (!f.punti) return null;
    const p = f.punti, s = medio(p[SPALLA_SX], p[SPALLA_DX]), a = medio(p[ANCA_SX], p[ANCA_DX]);
    return (Math.atan2(Math.abs(s.x - a.x), Math.abs(a.y - s.y)) * 180) / Math.PI;
  }));
  // di lato: da che parte guarda (il naso rispetto alle orecchie), per dire davanti e dietro
  const verso = vista === 'lato' ? Math.sign(mediana(fotogrammi.filter((f) => f.punti).map((f) => {
    const p = f.punti as Punto[];
    return p[NASO].x - (p[ORECCHIO_SX].x + p[ORECCHIO_DX].x) / 2;
  }))) || 1 : 0;
  // quanto il polso sta davanti alla spalla (gambe, + = davanti), di lato
  const davanti = liscia(fotogrammi.map((f) => {
    if (!f.punti || !verso) return null;
    const p = f.punti, sx = (p[SPALLA_SX].x + p[SPALLA_DX].x) / 2;
    return Math.max(verso * (p[POLSO_SX].x - sx), verso * (p[POLSO_DX].x - sx)) / L;
  }));
  // le braccia: il polso più alto dei due rispetto alle spalle, in gambe (+ = sopra la spalla); di lato solo davanti
  const polsi = liscia(fotogrammi.map((f) => {
    if (!f.punti) return null;
    const p = f.punti, sy = (p[SPALLA_SX].y + p[SPALLA_DX].y) / 2, sx = (p[SPALLA_SX].x + p[SPALLA_DX].x) / 2;
    const ok = (w: Punto) => !verso || verso * (w.x - sx) >= -0.05 * L;
    const alti = [p[POLSO_SX], p[POLSO_DX]].filter(ok).map((w) => (sy - w.y) / L);
    // nessun polso davanti: le braccia non stanno spingendo su, contano come sotto le spalle
    return alti.length ? Math.max(...alti) : Math.min(-0.01, (sy - Math.max(p[POLSO_SX].y, p[POLSO_DX].y)) / L);
  }));
  // il bacino più basso del contatto: lì si guarda il ginocchio di fronte
  const bacinoY = fotogrammi.map((f) => (f.punti ? (f.punti[ANCA_SX].y + f.punti[ANCA_DX].y) / 2 : null));
  const piuBasso = (ii: number[]) => ii.reduce((m, i) => (bacinoY[i] != null && (m < 0 || (bacinoY[i] as number) > (bacinoY[m] as number)) ? i : m), -1);
  // di fronte le gambe si riconoscono dalla posizione nell'immagine, non dalle etichette di MediaPipe (che a volte le
  // scambia): chi fa il test guarda il telefono, quindi la sua destra è a sinistra nell'immagine
  type Gamba = { anca: Punto; gin: Punto; cav: Punto };
  const gambeFronte = (p: Punto[]): { dx: Gamba; sx: Gamba } => {
    const a: Gamba = { anca: p[ANCA_DX], gin: p[GIN_DX], cav: p[CAV_DX] }, b: Gamba = { anca: p[ANCA_SX], gin: p[GIN_SX], cav: p[CAV_SX] };
    return a.anca.x <= b.anca.x ? { dx: a, sx: b } : { dx: b, sx: a };
  };
  const vedeG = (g: Gamba) => [g.anca, g.gin, g.cav].every((q) => q.v >= VISIBILE_MIN);
  const valgoIn = (i: number) => {
    const p = fotogrammi[i]?.punti; if (!p) return null;
    const cx = (p[ANCA_SX].x + p[ANCA_DX].x) / 2, g = gambeFronte(p);
    return {
      dx: vedeG(g.dx) ? valgoGamba(g.dx.anca, g.dx.gin, g.dx.cav, cx) : null,
      sx: vedeG(g.sx) ? valgoGamba(g.sx.anca, g.sx.gin, g.sx.cav, cx) : null,
    };
  };
  const rapportoIn = (i: number): number | null => {
    const p = fotogrammi[i]?.punti; if (!p) return null;
    const g = gambeFronte(p);
    if (!vedeG(g.dx) || !vedeG(g.sx)) return null;
    const cav = Math.abs(g.dx.cav.x - g.sx.cav.x);
    return cav > 0 ? Math.round((Math.abs(g.dx.gin.x - g.sx.gin.x) / cav) * 100) / 100 : null;
  };
  // su una gamba (il test lo dice, o un piede resta alto per tutto il contatto) conta solo quella d'appoggio
  const appoggio = (ii: number[]): 'dx' | 'sx' | null => {
    const diff: number[] = [];
    for (const i of ii) { const p = fotogrammi[i].punti; if (p) { const g = gambeFronte(p); diff.push((g.dx.cav.y - g.sx.cav.y) / L); } }
    const d = mediana(diff);
    if (!Number.isFinite(d)) return null;
    if (!unaGamba && Math.abs(d) < UNA_GAMBA_DISLIVELLO) return null;
    return d >= 0 ? 'dx' : 'sx';
  };
  const minDi = (v: (number | null)[], ii: number[]) => ii.reduce((m, i) => (v[i] != null && (m < 0 || (v[i] as number) < (v[m] as number)) ? i : m), -1);
  const maxDi = (v: (number | null)[], ii: number[]) => ii.reduce((m, i) => (v[i] != null && (m < 0 || (v[i] as number) > (v[m] as number)) ? i : m), -1);
  const tond = (x: number) => Math.round(x);
  const tond2 = (x: number) => Math.round(x * 100) / 100;

  // di fronte: il ginocchio verso l'interno nel punto più basso, la sua variazione dal tocco e il rapporto
  // ginocchia/caviglie; su una gamba solo la gamba d'appoggio, e niente rapporto
  type DxSx = { dx: number | null; sx: number | null };
  const frontali = (contatto: number[], iTocco: number, dopo: number[], iAtterra: number) => {
    const una = (ii: number[], i0: number) => {
      const iB = piuBasso(ii);
      const x = iB >= 0 ? valgoIn(iB) : null;
      if (!x) return { valgo: null as DxSx | null, dal: null as DxSx | null, rapporto: null as number | null };
      const a = appoggio(ii);
      const tiene = (lato: 'dx' | 'sx', v: number | null) => (v == null || a === (lato === 'dx' ? 'sx' : 'dx') ? null : v);
      const x0 = i0 >= 0 ? valgoIn(i0) : null;
      const diff = (lato: 'dx' | 'sx') => { const v = x[lato], v0 = x0?.[lato]; return v == null || v0 == null ? null : tond(v - v0); };
      return {
        valgo: { dx: tiene('dx', x.dx == null ? null : tond(x.dx)), sx: tiene('sx', x.sx == null ? null : tond(x.sx)) },
        dal: x0 ? { dx: tiene('dx', diff('dx')), sx: tiene('sx', diff('sx')) } : null,
        rapporto: a == null ? rapportoIn(iB) : null,
      };
    };
    const c = contatto.length ? una(contatto, iTocco) : null, d = una(dopo, iAtterra);
    return {
      valgo: { contatto: c?.valgo ?? null, atterraggio: d.valgo },
      valgoDalTocco: { contatto: c?.dal ?? null, atterraggio: d.dal },
      rapporto: c?.rapporto != null || d.rapporto != null ? { contatto: c?.rapporto ?? null, atterraggio: d.rapporto } : null,
    };
  };
  // nell'atterraggio su una gamba non c'è uno stacco da misurare: si guarda solo l'atterraggio
  const eventi = r.salti.length ? r.salti : r.stabilita.map((x) => ({ arrivo: null, stacco: NaN, atterraggio: x.atterraggio }));
  const salti: MovimentoSalto[] = eventi.map((s) => {
    if (!Number.isFinite(s.stacco)) {
      const dopo = idx(s.atterraggio, s.atterraggio + ATTERRAGGIO_S);
      const m: MovimentoSalto = { stacco: s.atterraggio, conArrivo: false, soloAtterraggio: true };
      const iB = piuBasso(dopo), i0 = vicino(s.atterraggio);
      if (vista !== 'tre_quarti' && iB >= 0 && bacinoY[i0] != null) m.bacino = { contatto: null, atterraggio: tond2(Math.max(0, ((bacinoY[iB] as number) - (bacinoY[i0] as number)) / L)) };
      if (vista === 'lato') { const iAtt = minDi(angGin, dopo); if (iAtt >= 0) m.atterraggio = tond(angGin[iAtt] as number); }
      if (vista === 'fronte') {
        const misure = frontali([], -1, dopo, i0);
        m.valgo = misure.valgo; m.valgoDalTocco = misure.valgoDalTocco;
        if (misure.rapporto) m.rapporto = misure.rapporto;
      }
      return m;
    }
    const contatto = idx(s.arrivo ?? s.stacco - CONTROMOVIMENTO_S, s.stacco);
    const dopo = idx(s.atterraggio, s.atterraggio + ATTERRAGGIO_S);
    const m: MovimentoSalto = { stacco: s.stacco, conArrivo: s.arrivo != null };
    const iS = vicino(s.stacco);
    // le braccia (di lato e di fronte: è un'altezza)
    const iBasso = minDi(polsi, contatto);
    if (vista !== 'tre_quarti' && iBasso >= 0 && polsi[iS] != null) {
      const su = idx(t[iBasso], s.stacco + BRACCIA_DOPO_S).find((i) => (polsi[i] ?? -1) >= 0);
      m.braccia = { basso: tond2(polsi[iBasso] as number), stacco: tond2(polsi[iS] as number), spalle: su == null ? null : tond2(t[su] - s.stacco) };
      const iDietro = minDi(davanti, contatto);
      if (vista === 'lato' && iDietro >= 0) m.braccia.dietro = tond2(Math.max(0, -(davanti[iDietro] as number)));
    }
    // quanto scende il bacino: dall'arrivo (o da fermo) al punto più basso; all'atterraggio dal tocco al punto più basso
    if (vista !== 'tre_quarti') {
      const scende = (ii: number[], i0: number) => {
        const iB = piuBasso(ii);
        return iB >= 0 && i0 >= 0 && bacinoY[i0] != null ? tond2(Math.max(0, ((bacinoY[iB] as number) - (bacinoY[i0] as number)) / L)) : null;
      };
      const i0 = s.arrivo != null ? vicino(s.arrivo) : contatto.reduce((m2, i) => (bacinoY[i] != null && (m2 < 0 || (bacinoY[i] as number) < (bacinoY[m2] as number)) ? i : m2), -1);
      m.bacino = { contatto: scende(contatto, i0), atterraggio: scende(dopo, vicino(s.atterraggio)) };
    }
    if (vista === 'lato') {
      const iMin = minDi(angGin, contatto);
      if (iMin >= 0) {
        const iA = s.arrivo != null ? vicino(s.arrivo) : -1;
        m.ginocchio = {
          arrivo: iA >= 0 && angGin[iA] != null ? tond(angGin[iA] as number) : null,
          minimo: tond(angGin[iMin] as number),
          stacco: angGin[iS] != null ? tond(angGin[iS] as number) : tond(angGin[iMin] as number),
          quando: tond2(t[iMin] - (s.arrivo ?? s.stacco)),
        };
      }
      const iAnca = minDi(angAnca, contatto);
      if (iAnca >= 0) m.anca = tond(angAnca[iAnca] as number);
      const iB = maxDi(busto, contatto);
      if (iB >= 0) m.busto = tond(busto[iB] as number);
      const iAtt = minDi(angGin, dopo);
      if (iAtt >= 0) m.atterraggio = tond(angGin[iAtt] as number);
    } else if (vista === 'fronte') {
      const misure = frontali(contatto, s.arrivo != null ? vicino(s.arrivo) : -1, dopo, vicino(s.atterraggio));
      m.valgo = misure.valgo; m.valgoDalTocco = misure.valgoDalTocco;
      if (misure.rapporto) m.rapporto = misure.rapporto;
    }
    return m;
  });
  return { vista, larghezzaSpalle: tond2(larghezza), gamba, salti, avvisi };
}

/** Le righe per «Copia i numeri» e per la card della pagina di prova */
export function righeMovimento(m: Movimento): string[] {
  const righe: string[] = [`Inquadratura: ${m.vista === 'lato' ? 'di lato' : m.vista === 'fronte' ? 'di fronte' : 'di tre quarti'} (spalle/busto ${m.larghezzaSpalle})${m.gamba ? ` · gamba misurata: ${m.gamba === 'dx' ? 'destra' : 'sinistra'}` : ''}`];
  const piega = (a: number) => `${180 - a}°`;
  m.salti.forEach((s, k) => {
    const parti: string[] = [];
    if (s.ginocchio) {
      const q = s.ginocchio.quando >= 0 ? `${s.ginocchio.quando.toFixed(2)}" dopo l'arrivo` : `${(-s.ginocchio.quando).toFixed(2)}" prima dello stacco`;
      parti.push(`ginocchio piega ${s.ginocchio.arrivo != null ? `${piega(s.ginocchio.arrivo)} all'arrivo, ` : ''}fino a ${piega(s.ginocchio.minimo)} (${q}), ${piega(s.ginocchio.stacco)} allo stacco`);
    }
    if (s.bacino) parti.push(s.soloAtterraggio ? `bacino scende ${s.bacino.atterraggio ?? '-'} gambe all'atterraggio` : `bacino scende ${s.bacino.contatto ?? '-'} gambe ${s.conArrivo ? 'nel contatto' : 'nel piegamento'}, ${s.bacino.atterraggio ?? '-'} all'atterraggio`);
    if (s.anca != null) parti.push(`anca piega fino a ${piega(s.anca)}`);
    if (s.busto != null) parti.push(`busto inclinato fino a ${s.busto}°`);
    if (s.braccia) {
      const alt = (x: number) => `${x >= 0 ? '+' : ''}${x.toFixed(2)}`;
      const sp = s.braccia.spalle;
      parti.push(`polsi sulle spalle (gambe): ${alt(s.braccia.basso)} in basso, ${alt(s.braccia.stacco)} allo stacco${s.braccia.dietro != null ? `, dietro la spalla fino a ${s.braccia.dietro.toFixed(2)}` : ''}; passano le spalle ${sp == null ? 'mai' : sp <= 0 ? `${(-sp).toFixed(2)}" prima dello stacco` : `${sp.toFixed(2)}" dopo lo stacco`}`);
    }
    if (s.atterraggio != null) parti.push(`all'atterraggio piega fino a ${piega(s.atterraggio)}`);
    if (s.valgo) {
      const v = (x: { dx: number | null; sx: number | null } | null) => (x ? [x.dx != null ? `destro ${x.dx}°` : '', x.sx != null ? `sinistro ${x.sx}°` : ''].filter(Boolean).join(', ') || '-' : '-');
      parti.push(`ginocchio verso l'interno (+) o l'esterno (−): ${s.valgo.contatto ? `nel ${s.conArrivo ? 'contatto' : 'piegamento'} ${v(s.valgo.contatto)}; ` : ''}all'atterraggio ${v(s.valgo.atterraggio)}`);
      const dal = s.valgoDalTocco;
      if (dal && (dal.contatto || dal.atterraggio)) {
        const segno = (x: { dx: number | null; sx: number | null } | null) => (x ? [x.dx != null ? `destro ${x.dx >= 0 ? '+' : ''}${x.dx}°` : '', x.sx != null ? `sinistro ${x.sx >= 0 ? '+' : ''}${x.sx}°` : ''].filter(Boolean).join(', ') || '-' : '-');
        parti.push(`dal tocco al punto più basso: ${dal.contatto ? `nel ${s.conArrivo ? 'contatto' : 'piegamento'} ${segno(dal.contatto)}; ` : ''}all'atterraggio ${segno(dal.atterraggio)}`);
      }
    }
    if (s.rapporto) parti.push(`ginocchia/caviglie (1 = ginocchia sopra le caviglie, sotto 1 = verso l'interno): ${s.rapporto.contatto != null ? `${s.rapporto.contatto.toFixed(2)} nel ${s.conArrivo ? 'contatto' : 'piegamento'}, ` : ''}${s.rapporto.atterraggio?.toFixed(2) ?? '-'} all'atterraggio`);
    if (parti.length) righe.push(`${s.soloAtterraggio ? 'Atterraggio' : 'Salto'} ${k + 1}: ${parti.join(' · ')}`);
  });
  m.avvisi.forEach((a) => righe.push(a));
  return righe;
}
