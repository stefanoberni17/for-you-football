/**
 * La corsa dal video (14/12, Ste: «su quelli di corsa lo farei per analizzare l'accelerazione e la velocità»). Modulo
 * puro. Il telefono è fermo, di lato, in orizzontale; tre cinesini piatti a 0, 5 e 10 metri sulla linea dove si corre,
 * che il ragazzo tocca sul primo fotogramma. Si segue il bacino (come le fotocellule all'altezza dei fianchi): la sua
 * posizione nell'immagine diventa metri passando per i cinesini (a tratti, così la distorsione dell'obiettivo pesa
 * poco), il passaggio da un cinesino si legge tra un fotogramma e l'altro.
 *
 * - Accelerazione: da fermo, 10 metri. Il primo movimento si trova adattando alla corsa la curva della partenza
 *   (Samozino e Morin: v(t) = vmax · (1 − e^(−t/τ))), più solida di una soglia sul primo spostamento. Tempi ai 5 e
 *   ai 10 m dal primo movimento: non si confrontano con le fotocellule, che partono quando il corpo taglia il raggio.
 * - Lanciata: 20 metri di rincorsa fuori dall'inquadratura, poi i 10 metri tra i cinesini: tempo e velocità media,
 *   vicina alla velocità massima.
 * - Con tutte e due: il profilo forza-velocità stimato (forza di partenza e potenza per kg, senza l'aria).
 */
import type { Fotogramma, Punto } from './analisiSalti';

export type TestCorsa = 'accelerazione' | 'lanciata';
/** Un cinesino toccato sul fotogramma: dove sta nell'immagine (pixel del video) e a che metro */
export interface Cono { x: number; y: number; m: number }
export const CONI_METRI = [0, 5, 10];
export const DISTANZA_M = 10;

/** Il bacino deve passare il cinesino di così tanto per dire che l'ha passato davvero (il rumore vicino alla partenza) */
export const OLTRE_M = 0.3;
/** Un punto lontano più di così dalla mediana dei vicini è uno sbaglio della posa */
export const SALTO_POSA_M = 0.4;
/** La velocità: retta sui punti di ±0,12 s, circa un passo alla velocità massima */
export const FINESTRA_VEL_S = 0.12;
/** Fermo prima della partenza: sotto questa velocità */
export const FERMO_MS = 0.5;
/** Un buco nei punti vicino a un cinesino oltre questo: il passaggio non si legge bene */
export const BUCO_MAX_S = 0.2;
/** La curva della partenza: lo scarto medio oltre questo vuol dire che la corsa non si legge bene */
export const SCARTO_MAX_M = 0.15;
/** Nel secondo prima della partenza il bacino si è spostato di così dal punto di partenza (un passo o un caricamento all'indietro) */
export const INDIETRO_M = 0.15;
/** Sotto questi fotogrammi al secondo i tempi sono indicativi */
export const FPS_PRECISI = 50;
/** Il cronometro dal vivo (20/12): a 30 i tempi tengono (circa 3 centesimi), sotto 24 no */
export const FPS_DAL_VIVO_MIN = 24;

/** I cinesini toccati vanno bene: tre, in ordine lungo l'immagine (a destra o a sinistra), non uno sopra l'altro */
export function coniValidi(coni: Cono[], larghezza: number): boolean {
  if (coni.length < 2) return false;
  const c = [...coni].sort((a, b) => a.m - b.m);
  const verso = Math.sign(c[c.length - 1].x - c[0].x);
  if (!verso) return false;
  for (let i = 1; i < c.length; i++) if ((c[i].x - c[i - 1].x) * verso < larghezza * 0.03) return false;
  return true;
}

/** Dalla x nell'immagine ai metri, a tratti tra i cinesini (fuori, con il tratto più vicino) */
export function metriDaX(coni: Cono[]): (x: number) => number {
  const c = [...coni].sort((a, b) => a.x - b.x);
  return (x) => {
    let i = 0;
    if (x >= c[c.length - 1].x) i = c.length - 2;
    else if (x > c[0].x) while (x > c[i + 1].x) i++;
    const a = c[i], b = c[i + 1];
    return a.m + ((b.m - a.m) * (x - a.x)) / (b.x - a.x);
  };
}

/** Il bacino nell'immagine: i due fianchi, uno solo se l'altro non si vede, se no le spalle */
export function xBacino(p: Punto[] | null): number | null {
  if (!p) return null;
  const vis = (i: number) => (p[i] && p[i].v >= 0.5 ? p[i].x : null);
  const f = [vis(23), vis(24)].filter((x): x is number => x != null);
  if (f.length) return f.reduce((a, b) => a + b, 0) / f.length;
  const s = [vis(11), vis(12)].filter((x): x is number => x != null);
  return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null;
}

export interface PuntoCorsa { t: number; s: number }

const mediana = (x: number[]) => { const o = [...x].sort((a, b) => a - b); const n = o.length; return n ? (n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2) : NaN; };

/** I metri del bacino nel tempo, senza gli sbagli della posa, girati in modo che si corra verso i metri che salgono */
export function serieCorsa(fotogrammi: Fotogramma[], coni: Cono[]): { serie: PuntoCorsa[]; girata: boolean } {
  const m = metriDaX(coni);
  const grezza: PuntoCorsa[] = [];
  for (const f of fotogrammi) {
    const x = xBacino(f.punti);
    if (x != null) grezza.push({ t: f.t, s: m(x) });
  }
  const serie = pulisciSerie(grezza);
  // si corre da 0 a 10: se il bacino passa i 10 m prima di essere passato dai 0, la corsa è all'incontrario
  const su = passaggio(serie, DISTANZA_M), giu = passaggio(serie.map((q) => ({ t: q.t, s: DISTANZA_M - q.s })), DISTANZA_M);
  const girata = su == null && giu != null;
  return { serie: girata ? serie.map((q) => ({ t: q.t, s: DISTANZA_M - q.s })) : serie, girata };
}

/** Quando il bacino passa il metro `m` (l'ultima volta sotto prima di andare oltre di `OLTRE_M`), tra due fotogrammi */
export function passaggio(serie: PuntoCorsa[], m: number, oltre = OLTRE_M): number | null {
  const j = serie.findIndex((q) => q.s >= m + oltre);
  const fine = j < 0 ? serie.length - 1 : j;
  if (j < 0 && !(serie.length && serie[fine].s >= m)) return null;
  let k = -1;
  for (let i = fine; i >= 0; i--) if (serie[i].s < m) { k = i; break; }
  if (k < 0 || k + 1 > fine) return null;
  const a = serie[k], b = serie[k + 1];
  return a.t + ((m - a.s) / (b.s - a.s)) * (b.t - a.t);
}

/** Il buco più lungo tra due punti attorno a un istante */
function bucoAttorno(serie: PuntoCorsa[], t: number): number {
  for (let i = 1; i < serie.length; i++) if (serie[i].t >= t) return serie[i].t - serie[i - 1].t;
  return Infinity;
}

/** La velocità in ogni punto: la pendenza della retta sui punti vicini */
export function velocita(serie: PuntoCorsa[], finestra = FINESTRA_VEL_S): (number | null)[] {
  return serie.map((q) => {
    const w = serie.filter((z) => Math.abs(z.t - q.t) <= finestra + 1e-9);
    if (w.length < 3 || w[0].t > q.t - finestra * 0.6 || w[w.length - 1].t < q.t + finestra * 0.6) return null;
    const mt = w.reduce((a, z) => a + z.t, 0) / w.length, ms = w.reduce((a, z) => a + z.s, 0) / w.length;
    const num = w.reduce((a, z) => a + (z.t - mt) * (z.s - ms), 0), den = w.reduce((a, z) => a + (z.t - mt) ** 2, 0);
    return den > 0 ? num / den : null;
  });
}

/** La curva della partenza da ferma: metri fatti dopo `t` secondi */
export const curvaPartenza = (t: number, vmax: number, tau: number) => (t <= 0 ? 0 : vmax * (t + tau * (Math.exp(-t / tau) - 1)));

export interface Adattamento { t0: number; vmax: number; tau: number; scarto: number }

/** La curva della partenza sui punti (metri dal punto di fermo): il primo movimento t0, vmax e τ. Con `vmax` dato si
 *  cercano solo t0 e τ (il profilo, con la velocità della lanciata) */
export function adattaPartenza(punti: PuntoCorsa[], tFermo: number, vmaxDato?: number): Adattamento | null {
  if (punti.length < 8) return null;
  let migliore: Adattamento | null = null;
  for (let tau = 0.4; tau <= 2.5 + 1e-9; tau += 0.01) {
    for (let t0 = tFermo - 0.3; t0 <= tFermo + 0.6 + 1e-9; t0 += 0.005) {
      let gy = 0, gg = 0;
      const g = punti.map((q) => curvaPartenza(q.t - t0, 1, tau));
      for (let i = 0; i < punti.length; i++) { gy += g[i] * punti[i].s; gg += g[i] * g[i]; }
      if (gg <= 0) continue;
      const vmax = vmaxDato ?? gy / gg;
      if (vmax < 3 || vmax > 13) continue;
      let sse = 0;
      for (let i = 0; i < punti.length; i++) sse += (punti[i].s - vmax * g[i]) ** 2;
      const scarto = Math.sqrt(sse / punti.length);
      if (!migliore || scarto < migliore.scarto) migliore = { t0, vmax, tau, scarto };
    }
  }
  return migliore;
}

export interface Profilo { vmax: number; tau: number; forzaKg: number; potenzaKg: number }
/** Il profilo forza-velocità dalla curva (Samozino 2016, senza la resistenza dell'aria): F0 = vmax/τ per kg,
 *  potenza massima = F0 · vmax / 4 */
export const profilo = (vmax: number, tau: number): Profilo => ({ vmax, tau, forzaKg: vmax / tau, potenzaKg: (vmax * vmax) / (4 * tau) });

export interface RisultatoCorsa {
  tipo: TestCorsa;
  /** fotogrammi al secondo nel tratto letto */
  fps: number;
  /** i passaggi dai cinesini, in secondi dal primo movimento (accelerazione) o dal primo cinesino (lanciata) */
  passaggi: { m: number; t: number }[];
  /** accelerazione: tempo ai 10 m dal primo movimento; lanciata: tempo tra 0 e 10 m */
  tempo: number | null;
  /** lanciata: velocità media nei 10 m (m/s) */
  velocitaMedia: number | null;
  /** la velocità più alta letta (m/s), media su circa un passo */
  velocitaMax: number | null;
  /** accelerazione: la curva della partenza */
  partenza: Adattamento | null;
  /** accelerazione con la velocità della lanciata */
  profilo: Profilo | null;
  girata: boolean;
  /** la velocità nel tempo (s dal primo movimento o dalla prima linea, m/s), per il grafico */
  curva: { t: number; v: number }[];
  avvisi: string[];
}

/** La corsa: i passaggi dai cinesini, i tempi, le velocità. `vLanciata` (m/s) = l'ultima lanciata, per il profilo */
export function analizzaCorsa(tipo: TestCorsa, fotogrammi: Fotogramma[], coni: Cono[], opz: { vLanciata?: number | null } = {}): RisultatoCorsa {
  const { serie, girata } = serieCorsa(fotogrammi, coni);
  return { ...analizzaSerie(tipo, serie, coni.map((c) => c.m), opz), girata };
}

/** Togli dalla serie i punti lontani dai vicini (uno sbaglio di chi legge la posizione) */
export function pulisciSerie(grezza: PuntoCorsa[]): PuntoCorsa[] {
  return grezza.filter((q, i) => {
    const vicini = grezza.slice(Math.max(0, i - 2), i + 3).map((z) => z.s);
    return Math.abs(q.s - mediana(vicini)) <= SALTO_POSA_M;
  });
}

/** La corsa dai metri nel tempo (dal video o dal cronometro dal vivo, 20/12): i passaggi da ogni linea, i tempi, le
 *  velocità. `metri` = le linee (0, 5, 10 e, nel cronometro, 20). `dalVivo`: l'avviso sui fotogrammi parla della
 *  fotocamera, non del video */
export function analizzaSerie(tipo: TestCorsa, serie: PuntoCorsa[], metriLinee: number[], opz: { vLanciata?: number | null; dalVivo?: boolean } = {}): RisultatoCorsa {
  const avvisi: string[] = [];
  const passi = serie.slice(1).map((q, i) => q.t - serie[i].t).filter((d) => d > 0);
  const fps = passi.length ? 1 / mediana(passi) : 0;
  const vuoto: RisultatoCorsa = { tipo, fps, passaggi: [], tempo: null, velocitaMedia: null, velocitaMax: null, partenza: null, profilo: null, girata: false, curva: [], avvisi };
  if (serie.length < 10) { avvisi.push('Non ti vedo correre tra i cinesini: inquadrali tutti e tre, con spazio prima e dopo, e corri sopra la loro linea.'); return vuoto; }

  const metri = [...new Set(metriLinee)].sort((a, b) => a - b);
  const passaggi: { m: number; t: number }[] = [];
  for (const m of metri) {
    // l'ultimo cinesino: basta passarlo, l'inquadratura può finire poco dopo
    const t = passaggio(serie, m, m === metri[metri.length - 1] ? 0.15 : OLTRE_M);
    if (t == null) continue;
    if (bucoAttorno(serie, t) > BUCO_MAX_S) avvisi.push(`Ti ho perso di vista vicino ai ${m} m: il tempo lì è meno preciso.`);
    passaggi.push({ m, t });
  }
  const ultimo = metri[metri.length - 1];
  const tUltimo = passaggi.find((p) => p.m === ultimo)?.t ?? null;
  const vel = velocita(serie);
  const vMaxSerie = (da: number, a: number) => {
    const v = vel.filter((x, i): x is number => x != null && serie[i].t >= da && serie[i].t <= a);
    return v.length ? Math.max(...v) : null;
  };
  if (fps < FPS_PRECISI && !opz.dalVivo) avvisi.push(`Il video ha ${Math.round(fps)} fotogrammi al secondo: i tempi sono indicativi. A 60 o con il Rallentatore sono più precisi.`);
  if (fps < FPS_DAL_VIVO_MIN && opz.dalVivo) avvisi.push(`La fotocamera ha dato ${Math.round(fps)} fotogrammi al secondo: i tempi sono indicativi. Con più luce va più veloce.`);
  // la velocità nel tempo, dal primo movimento o dalla prima linea, fino all'ultima linea passata
  const curvaDa = (da: number, a: number) => serie.map((q, i) => ({ t: q.t - da, v: vel[i] })).filter((p): p is { t: number; v: number } => p.v != null && p.t >= 0 && p.t <= a - da);

  if (tipo === 'lanciata') {
    const t0 = passaggi.find((p) => p.m === metri[0])?.t ?? null;
    if (t0 == null || tUltimo == null || tUltimo <= t0) {
      avvisi.unshift(`Non ti vedo passare ${t0 == null ? 'il primo cinesino' : `il cinesino dei ${ultimo} m`}: inquadra tutti e tre con un po' di spazio prima e dopo.`);
      return { ...vuoto, avvisi };
    }
    const tempo = tUltimo - t0;
    const velocitaMedia = (ultimo - metri[0]) / tempo;
    if (velocitaMedia < 4) avvisi.push('Sembra una corsa lenta: nella lanciata arrivi al primo cinesino già al massimo, dopo 20 m di rincorsa.');
    return { ...vuoto, passaggi: passaggi.map((p) => ({ m: p.m, t: p.t - t0 })), tempo, velocitaMedia, velocitaMax: vMaxSerie(t0, tUltimo), curva: curvaDa(t0, tUltimo), avvisi };
  }

  // Accelerazione: il fermo prima della partenza, poi la curva
  const t5 = passaggi.find((p) => p.m === metri[1])?.t ?? null;
  if (t5 == null) { avvisi.unshift('Non ti vedo arrivare al cinesino dei 5 m: inquadra tutti e tre i cinesini e parti dal primo.'); return { ...vuoto, avvisi }; }
  let k = -1;
  for (let i = serie.length - 1; i >= 0; i--) if (serie[i].t < t5 && vel[i] != null && (vel[i] as number) < FERMO_MS) { k = i; break; }
  if (k < 0) { avvisi.unshift('Non ti vedo fermo prima della partenza: parti da fermo, dentro l\'inquadratura, sul primo cinesino.'); return { ...vuoto, passaggi, avvisi }; }
  const tFermo = serie[k].t;
  const fermo = mediana(serie.filter((q) => q.t >= tFermo - 0.4 && q.t <= tFermo).map((q) => q.s));
  const fine = tUltimo ?? serie[serie.length - 1].t;
  const punti = serie.filter((q) => q.t >= tFermo - 0.3 && q.t <= fine).map((q) => ({ t: q.t, s: q.s - fermo }));
  const partenza = adattaPartenza(punti, tFermo);
  if (!partenza) { avvisi.unshift('La corsa non si legge bene: riprova con il telefono più fermo e tutti i cinesini dentro.'); return { ...vuoto, passaggi, avvisi }; }
  if (partenza.scarto > SCARTO_MAX_M) avvisi.push('La corsa si legge male (il telefono si muove o ti perdo di vista): i tempi sono indicativi.');
  if (fermo < metri[0] - 1.5 || fermo > metri[0] + 1) avvisi.push('Non sei partito dal primo cinesino: i tempi non valgono per 5 e 10 m.');
  // un passo o un caricamento all'indietro prima di partire: il tempo parte dal primo movimento in avanti
  const prima = serie.filter((q) => q.t >= partenza.t0 - 1 && q.t <= partenza.t0).map((q) => q.s);
  if (prima.length && Math.max(...prima.map((x) => Math.abs(x - fermo))) > INDIETRO_M) avvisi.push('Prima di partire ti sei mosso, avanti o indietro: il tempo parte dal primo movimento in avanti. Stai fermo un secondo e parti senza caricare all\'indietro.');
  const dal = passaggi.map((p) => ({ m: p.m, t: p.t - partenza.t0 })).filter((p) => p.m > metri[0]);
  const v = opz.vLanciata;
  let prof: Profilo | null = null;
  if (v != null && v > partenza.vmax * 0.7) {
    const fisso = adattaPartenza(punti, tFermo, v);
    if (fisso) prof = profilo(v, fisso.tau);
  }
  return {
    ...vuoto, passaggi: dal, tempo: tUltimo == null ? null : tUltimo - partenza.t0, velocitaMax: vMaxSerie(partenza.t0, fine),
    partenza, profilo: prof, curva: curvaDa(partenza.t0, fine), avvisi,
  };
}

/** Dove sta la corsa in un video lungo, dalla lettura veloce (pochi fotogrammi al secondo): il tratto da rileggere.
 *  `fattore` = Rallentatore (i tempi del file sono più lunghi del vero) */
export function finestraCorsa(tipo: TestCorsa, fotogrammi: Fotogramma[], coni: Cono[], durata: number, fattore = 1): [number, number] | null {
  const { serie } = serieCorsa(fotogrammi, coni);
  const metri = [...new Set(coni.map((c) => c.m))].sort((a, b) => a - b);
  const t5 = passaggio(serie, metri[1]);
  const t10 = passaggio(serie, metri[metri.length - 1], 0.15);
  const t0 = passaggio(serie, metri[0]);
  const ancora = t5 ?? t10 ?? t0;
  if (ancora == null) return null;
  const fine = (t10 ?? ancora + 1.2 * fattore) + 0.5 * fattore;
  const inizio = tipo === 'accelerazione' ? (t5 ?? ancora) - 2.8 * fattore : (t0 ?? ancora - 0.8 * fattore) - 0.5 * fattore;
  return [Math.max(0, inizio), Math.min(durata, fine)];
}

const kmh = (v: number) => (v * 3.6).toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const sec = (t: number) => t.toLocaleString('it-IT', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

/** I tempi di ogni tratto tra due linee (dal primo movimento al primo tratto, con la partenza da ferma) */
export function tempiTratti(passaggi: { m: number; t: number }[]): { da: number; a: number; t: number }[] {
  const p = [...passaggi].sort((a, b) => a.m - b.m);
  return p.map((x, i) => ({ da: i ? p[i - 1].m : 0, a: x.m, t: x.t - (i ? p[i - 1].t : 0) })).filter((x) => x.a > x.da);
}

/** Le righe da mostrare */
export function righeCorsa(r: RisultatoCorsa): string[] {
  const out: string[] = [];
  if (r.tipo === 'accelerazione') {
    for (const p of r.passaggi) out.push(`Ai ${p.m} m: ${sec(p.t)} s dal primo movimento`);
    const tratti = tempiTratti(r.passaggi);
    if (tratti.length > 1) out.push(`Tratto per tratto: ${tratti.map((x) => `${x.da}-${x.a} m ${sec(x.t)} s`).join(' · ')}`);
    if (r.partenza) out.push(`Accelerazione in partenza: ${(r.partenza.vmax / r.partenza.tau).toLocaleString('it-IT', { maximumFractionDigits: 1 })} m/s² (dalla curva della corsa)`);
    const lungo = r.passaggi.length ? r.passaggi[r.passaggi.length - 1].m : 10;
    if (r.velocitaMax != null) out.push(`Velocità più alta nei ${lungo} m: ${kmh(r.velocitaMax)} km/h`);
    if (r.profilo) {
      out.push(`Forza di partenza: ${r.profilo.forzaKg.toLocaleString('it-IT', { maximumFractionDigits: 1 })} N per kg · potenza: ${r.profilo.potenzaKg.toLocaleString('it-IT', { maximumFractionDigits: 1 })} W per kg (stima, con la velocità della tua ultima lanciata)`);
    } else out.push('Con una lanciata salvata ti stimo anche forza e potenza della partenza.');
  } else {
    if (r.tempo != null) out.push(`10 m lanciati in ${sec(r.tempo)} s`);
    const p5 = r.passaggi.find((p) => p.m === 5);
    if (p5 && r.tempo != null) out.push(`Primi 5 m a ${kmh(5 / p5.t)} km/h, secondi 5 m a ${kmh(5 / (r.tempo - p5.t))} km/h`);
    if (r.velocitaMax != null) out.push(`Velocità più alta letta: ${kmh(r.velocitaMax)} km/h (su circa un passo)`);
  }
  return out;
}
