/**
 * Il cronometro della corsa dal vivo (20/12, Ste: «prova a vedere l'ultimo video… per la velocità», un'app che
 * cronometra uno sprint di 20 m con il telefono sul treppiede; «3 centesimi sono accettabilissimi»). Modulo puro.
 *
 * Il telefono è fermo, di lato, in orizzontale. Il ragazzo mette le linee sull'anteprima dove stanno i cinesini (0, 5,
 * 10 e, se c'è spazio, 20 m), esce dall'inquadratura e il telefono si ricorda lo sfondo. Da lì ogni fotogramma si
 * confronta con lo sfondo: quello che è cambiato è il ragazzo (la sagoma), il suo centro diventa metri passando per le
 * linee (a tratti, come i cinesini toccati sul video) e i metri nel tempo vanno agli stessi conti del video
 * (`analizzaSerie`: il primo movimento dalla curva della partenza, i passaggi da ogni linea, la velocità). Niente
 * modello della posa: così si regge a 30-60 fotogrammi al secondo mentre si corre, più corse di fila senza rifare
 * niente. Il video non si registra.
 *
 * - Da fermo («accelerazione»): il ragazzo si mette sulla linea dello 0 e sta fermo un secondo (Pronto); parte quando
 *   vuole; il tempo parte dal primo movimento, come il test dal video, e si salva quello dei 10 m.
 * - Lanciata: con la corsia vuota è pronto; il ragazzo arriva lanciato da fuori; il tempo parte quando passa lo 0.
 */
import { analizzaSerie, metriDaX, pulisciSerie, type Cono, type PuntoCorsa, type RisultatoCorsa, type TestCorsa } from './corsaVideo';

/** Le linee: dove stanno nell'immagine (0-1 della larghezza) e a che metro */
export interface Linea { x: number; m: number }
export const METRI_PARTENZA_10 = [0, 5, 10];
export const METRI_PARTENZA_20 = [0, 5, 10, 20];
export const METRI_LANCIATA = [0, 5, 10];

/** Le linee di partenza: in proporzione ai metri, da sinistra a destra */
export function lineeIniziali(metri: number[]): Linea[] {
  const fine = metri[metri.length - 1] || 1;
  return metri.map((m) => ({ m, x: 0.1 + (0.8 * m) / fine }));
}

/** Le linee vanno bene: in fila (tutte a destra o tutte a sinistra della precedente), non una sopra l'altra */
export function lineeValide(linee: Linea[]): boolean {
  if (linee.length < 2) return false;
  const l = [...linee].sort((a, b) => a.m - b.m);
  const verso = Math.sign(l[l.length - 1].x - l[0].x);
  if (!verso) return false;
  for (let i = 1; i < l.length; i++) if ((l[i].x - l[i - 1].x) * verso < 0.03) return false;
  return true;
}

/** Dalla x della sagoma (pixel dell'immagine analizzata, larga `w`) ai metri */
export function metriDaLinee(linee: Linea[], w: number): (x: number) => number {
  const coni: Cono[] = linee.map((l) => ({ x: l.x * w, y: 0, m: l.m }));
  return metriDaX(coni);
}

// ——— L'immagine ———

/** La larghezza dell'immagine analizzata: 320 pixel bastano (a 20 m inquadrati, 6 cm a pixel) e costano poco */
export const LARGHEZZA_ANALISI = 320;
/** Un pixel è cambiato se si stacca dallo sfondo più di così, più tre volte quanto tremava mentre si prendeva lo sfondo */
export const SOGLIA_BASE = 18;
export const SOGLIA_MAX = 60;
/** Una colonna fa parte della sagoma con almeno questa parte dell'altezza cambiata */
export const COLONNA_MIN = 0.03;
/** La sagoma: almeno così alta (parte dell'altezza) e grande (parte dell'immagine) */
export const SAGOMA_ALTA_MIN = 0.05;
export const SAGOMA_AREA_MIN = 0.0015;
/** Oltre questa parte dell'immagine cambiata il telefono si è mosso o è cambiata la luce */
export const DISTURBO_MAX = 0.35;

/** Da RGBA a grigio */
export function grigio(rgba: Uint8ClampedArray | Uint8Array): Uint8Array {
  const n = rgba.length >> 2, g = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return g;
}

const mediaDi = (img: ArrayLike<number>) => { let s = 0; for (let i = 0; i < img.length; i++) s += img[i]; return img.length ? s / img.length : 0; };

export interface Sfondo { w: number; h: number; media: Float32Array; soglia: Float32Array; luce: number }

/** Lo sfondo da alcuni fotogrammi con la corsia vuota: la media e, per ogni pixel, quanto cambiare per contare.
 *  `mosso` = la parte dei pixel che tremava troppo (qualcuno passava: lo sfondo va ripreso) */
export function sfondoDa(fotogrammi: Uint8Array[], w: number, h: number): { sfondo: Sfondo; mosso: number } {
  const n = w * h, k = fotogrammi.length || 1;
  const media = new Float32Array(n), q = new Float32Array(n);
  for (const f of fotogrammi) for (let i = 0; i < n; i++) { media[i] += f[i]; q[i] += f[i] * f[i]; }
  const soglia = new Float32Array(n);
  let mossi = 0;
  for (let i = 0; i < n; i++) {
    media[i] /= k;
    const ds = Math.sqrt(Math.max(0, q[i] / k - media[i] * media[i]));
    if (ds > 15) mossi++;
    soglia[i] = Math.min(SOGLIA_MAX, SOGLIA_BASE + 3 * ds);
  }
  return { sfondo: { w, h, media, soglia, luce: mediaDi(media) }, mosso: mossi / n };
}

export interface Sagoma {
  /** il centro (pixel, da sinistra), pesato per quanto è cambiata ogni colonna: come il bacino, più o meno */
  x: number;
  da: number;
  a: number;
  /** pixel cambiati nella sagoma */
  pixel: number;
}

/** Il ragazzo nel fotogramma: il gruppo di colonne cambiate più grande. `disturbo` = è cambiato troppo (telefono
 *  mosso, luce diversa): lo sfondo va rifatto */
export function trovaSagoma(img: Uint8Array, sf: Sfondo): { sagoma: Sagoma | null; disturbo: boolean } {
  const { w, h, media, soglia } = sf;
  // l'esposizione automatica cambia la luce di tutto il fotogramma quando entra qualcuno: si toglie la differenza media
  const off = mediaDi(img) - sf.luce;
  const col = new Int32Array(w);
  let tot = 0;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      if (Math.abs(img[i] - media[i] - off) > soglia[i]) { col[x]++; tot++; }
    }
  }
  if (tot > DISTURBO_MAX * w * h) return { sagoma: null, disturbo: true };
  const minCol = Math.max(2, Math.round(COLONNA_MIN * h));
  const buco = Math.max(2, Math.round(w * 0.01));
  let migliore: Sagoma | null = null, alta = 0;
  let x = 0;
  while (x < w) {
    if (col[x] < minCol) { x++; continue; }
    let fine = x, vuote = 0, somma = 0, peso = 0, picco = 0;
    for (let k = x; k < w; k++) {
      if (col[k] >= minCol) { fine = k; vuote = 0; } else if (++vuote > buco) break;
    }
    for (let k = x; k <= fine; k++) { somma += col[k]; peso += (k + 0.5) * col[k]; picco = Math.max(picco, col[k]); }
    if (!migliore || somma > migliore.pixel) { migliore = { x: peso / somma, da: x, a: fine, pixel: somma }; alta = picco; }
    x = fine + 1;
  }
  if (!migliore || migliore.pixel < Math.max(20, SAGOMA_AREA_MIN * w * h) || alta < SAGOMA_ALTA_MIN * h) return { sagoma: null, disturbo: false };
  return { sagoma: migliore, disturbo: false };
}

/** Lo sfondo si aggiorna piano dove non c'è nessuno (la luce che cambia, una nuvola), fuori dalla sagoma */
export function aggiornaSfondo(sf: Sfondo, img: Uint8Array, sagoma: Sagoma | null, peso = 0.03): void {
  const { w, h, media } = sf;
  const margine = Math.round(w * 0.03);
  const da = sagoma ? sagoma.da - margine : w, a = sagoma ? sagoma.a + margine : -1;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) if (x < da || x > a) media[i] += (img[i] - media[i]) * peso;
  }
  sf.luce = mediaDi(media);
}

// ——— Il cronometro ———

/** Pronto: fermo così a lungo (s), con il centro che si sposta meno di così (m), vicino alla linea dello 0 */
export const PRONTO_S = 1;
export const PRONTO_SPOSTAMENTO_M = 0.3;
export const PRONTO_DIETRO_M = 2.5;
export const PRONTO_AVANTI_M = 0.8;
/** Via: il centro va avanti di così dal punto di fermo (il tempo vero parte dal primo movimento, dalla curva) */
export const VIA_M = 0.35;
/** Lanciata: la corsia vuota per così (s) prima di essere pronti */
export const CORSIA_VUOTA_S = 0.5;
/** Persi di vista per così (s) durante la corsa: la corsa non vale */
export const PERSO_S = 0.6;
/** Oltre l'ultima linea: basta così (m), o uscire dall'inquadratura dopo averla passata */
export const OLTRE_FINE_M = 0.6;
/** Una corsa da fermo che non arriva in fondo in così (s, più 0,3 s al metro) non era una corsa */
export const TEMPO_MAX_S = 3;
/** Quanto si tiene in memoria prima della partenza (s) */
export const MEMORIA_S = 4;

export type StatoCrono = 'cerco' | 'pronto' | 'corsa';
export type EventoCrono =
  | { tipo: 'pronto' }
  | { tipo: 'via' }
  | { tipo: 'annullato'; motivo: string }
  | { tipo: 'arrivo'; risultato: RisultatoCorsa };

const mediana = (x: number[]) => { const o = [...x].sort((a, b) => a - b); const n = o.length; return n ? (n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2) : NaN; };

/** Il cronometro: gli si dà, fotogramma per fotogramma, il tempo (s) e i metri della sagoma (null se non c'è) */
export class Cronometro {
  stato: StatoCrono = 'cerco';
  /** il punto di fermo prima della partenza (da fermo) */
  fermo: number | null = null;
  private punti: PuntoCorsa[] = [];
  private ultimoVisto = -Infinity;
  private ultimoT = -Infinity;
  private tVia: number | null = null;
  private passataFine = false;
  private readonly m0: number;
  private readonly mFine: number;

  constructor(readonly tipo: TestCorsa, readonly metri: number[], private readonly opz: { vLanciata?: number | null } = {}) {
    const m = [...metri].sort((a, b) => a - b);
    this.m0 = m[0];
    this.mFine = m[m.length - 1];
  }

  /** Ricomincia a cercare (dopo una corsa, o quando lo sfondo è stato rifatto) */
  azzera(): void {
    this.stato = 'cerco'; this.fermo = null; this.punti = []; this.tVia = null; this.passataFine = false;
  }

  passo(t: number, s: number | null): EventoCrono[] {
    if (t <= this.ultimoT) return [];
    this.ultimoT = t;
    if (s != null) { this.punti.push({ t, s }); this.ultimoVisto = t; }
    if (this.stato !== 'corsa') this.punti = this.punti.filter((p) => p.t >= t - MEMORIA_S);
    if (this.stato === 'cerco') return this.cerca(t);
    if (this.stato === 'pronto') return this.aspetta(t, s);
    return this.corre(t, s);
  }

  private cerca(t: number): EventoCrono[] {
    if (this.tipo === 'lanciata') {
      if (t - this.ultimoVisto >= CORSIA_VUOTA_S) { this.stato = 'pronto'; this.punti = []; return [{ tipo: 'pronto' }]; }
      return [];
    }
    const w = this.punti.filter((p) => p.t >= t - PRONTO_S);
    if (w.length < 10 || w[0].t > t - PRONTO_S * 0.9) return [];
    for (let i = 1; i < w.length; i++) if (w[i].t - w[i - 1].t > 0.25) return [];
    const s = w.map((p) => p.s);
    if (Math.max(...s) - Math.min(...s) > PRONTO_SPOSTAMENTO_M) return [];
    const fermo = mediana(s);
    if (fermo < this.m0 - PRONTO_DIETRO_M || fermo > this.m0 + PRONTO_AVANTI_M) return [];
    this.fermo = fermo;
    this.stato = 'pronto';
    return [{ tipo: 'pronto' }];
  }

  private aspetta(t: number, s: number | null): EventoCrono[] {
    if (this.tipo === 'lanciata') {
      if (s == null) return [];
      // lo vedo entrare: deve essere prima della linea dello 0, se no non si può prendere il passaggio
      if (s >= this.m0) {
        this.azzera();
        return [{ tipo: 'annullato', motivo: 'Ti vedo solo dopo la linea dello 0: lascia qualche metro di inquadratura prima della linea.' }];
      }
      this.stato = 'corsa'; this.tVia = t;
      return [{ tipo: 'via' }];
    }
    const fermo = this.fermo as number;
    if (t - this.ultimoVisto > 1.5) { this.azzera(); return []; }
    if (s == null) return [];
    if (s < fermo - 1) { this.azzera(); return []; }
    const n = this.punti.length;
    // due fotogrammi di fila avanti: non è il centro che trema
    if (s - fermo > VIA_M && n >= 2 && this.punti[n - 2].s - fermo > VIA_M / 2) {
      this.stato = 'corsa'; this.tVia = t;
      return [{ tipo: 'via' }];
    }
    return [];
  }

  private corre(t: number, s: number | null): EventoCrono[] {
    const tVia = this.tVia as number;
    if (s != null && s >= this.mFine + 0.15) this.passataFine = true;
    const fuori = t - this.ultimoVisto;
    const finito = this.passataFine && ((s != null && s >= this.mFine + OLTRE_FINE_M) || fuori > 0.25);
    if (finito) return this.arrivo();
    if (fuori > PERSO_S) {
      this.azzera();
      return [{ tipo: 'annullato', motivo: 'Ti ho perso di vista durante la corsa: corri sopra la linea dei cinesini e tieni tutte le linee dentro.' }];
    }
    const max = this.tipo === 'lanciata' ? 1 + 0.4 * (this.mFine - this.m0) : TEMPO_MAX_S + 0.3 * (this.mFine - this.m0);
    if (t - tVia > max) {
      this.azzera();
      return [{ tipo: 'annullato', motivo: `Non ti ho visto arrivare ai ${this.mFine} m: se ti sei fermato prima, riparti dalla linea dello 0.` }];
    }
    return [];
  }

  private arrivo(): EventoCrono[] {
    const da = (this.tVia as number) - (this.tipo === 'lanciata' ? 1 : 2);
    const serie = pulisciSerie(this.punti.filter((p) => p.t >= da));
    const risultato = analizzaSerie(this.tipo, serie, this.metri, { vLanciata: this.opz.vLanciata, dalVivo: true });
    this.azzera();
    const t5 = risultato.passaggi.find((p) => p.m === 5)?.t;
    if (risultato.tempo == null || (this.tipo === 'accelerazione' && (t5 == null || t5 > 2.6))) {
      return [{ tipo: 'annullato', motivo: risultato.avvisi[0] ?? 'Non sembrava una corsa: riparti dalla linea dello 0, da fermo, e corri forte fino in fondo.' }];
    }
    return [{ tipo: 'arrivo', risultato }];
  }
}

/** Il tempo che conta per il test: da fermo i 10 m (s), lanciata la velocità nei 10 m (km/h) */
export function valoreCorsa(r: RisultatoCorsa): number | null {
  if (r.tipo === 'lanciata') return r.velocitaMedia == null ? null : Math.round(r.velocitaMedia * 36) / 10;
  const t10 = r.passaggi.find((p) => p.m === 10)?.t;
  return t10 == null ? null : Math.round(t10 * 100) / 100;
}

/** La corsa migliore della serie: il tempo più basso sui 10 m, o la velocità più alta nella lanciata */
export function migliore(corse: RisultatoCorsa[]): number {
  let k = -1, best: number | null = null;
  corse.forEach((r, i) => {
    const v = valoreCorsa(r);
    if (v == null) return;
    if (best == null || (r.tipo === 'lanciata' ? v > best : v < best)) { best = v; k = i; }
  });
  return k;
}

/** Il nome di una fotocamera dietro, corto: 0,5×, 1×, tele */
export function nomeObiettivo(label: string): string {
  if (/ultra|0[.,]5/i.test(label)) return '0,5×';
  if (/tele/i.test(label)) return 'Tele';
  if (/dual|triple|doppia|tripla/i.test(label)) return 'Automatica';
  return '1×';
}
