/**
 * La mobilità della caviglia dal video: il test del ginocchio al muro, ripreso di lato (14/12, Ste: «ripresa laterale
 * facendo il test di mobilità per la caviglia»).
 *
 * Il ragazzo è in affondo davanti a un muro e porta il ginocchio della gamba davanti verso il muro, con il tallone a
 * terra, 3-5 volte. Il telefono, a terra e di lato, vede la tibia: l'angolo della tibia rispetto alla verticale nel
 * punto più avanti, con il tallone giù, è la dorsiflessione in carico (con il piede piatto i due angoli coincidono).
 *
 * Dalla ricerca del 14/12 (docs/ricerca-atterraggio-caviglia-2026-12.md): il metro o la livella sulla tibia sono più
 * precisi del video; il video basta per vedere cambi di qualche grado nel tempo e la differenza tra i lati. Si guardano
 * ginocchio e caviglia (che MediaPipe tiene bene di lato), il tallone solo per dire se si è alzato.
 *
 * Modulo puro. Niente soglie per ora: solo i gradi, destra e sinistra.
 */
import { mediana, type Fotogramma, type Punto } from './analisiSalti';

const ANCA_SX = 23, ANCA_DX = 24, GIN_SX = 25, GIN_DX = 26, CAV_SX = 27, CAV_DX = 28, TALL_SX = 29, TALL_DX = 30;

/** Il tallone è alzato quando sta sopra la sua posizione più bassa di più di così (gambe) */
export const CAV_TALLONE_SU = 0.04;
/** Due ripetizioni sono separate da almeno così (secondi) */
export const CAV_TRA_RIPETIZIONI_S = 0.8;
/** Una ripetizione è un picco che sale almeno così (gradi) sopra il punto più basso prima e dopo */
export const CAV_PROMINENZA = 5;
/** Il tallone si guarda in questo tempo attorno al picco (secondi) */
export const CAV_FINESTRA_S = 0.15;

export interface Ripetizione { t: number; angolo: number; talloneSu: boolean }
export interface RisultatoCaviglia {
  /** la gamba davanti (quella che si misura) */
  gamba: 'dx' | 'sx' | null;
  /** il miglior angolo della tibia con il tallone a terra (gradi), null se non trovato */
  angolo: number | null;
  ripetizioni: Ripetizione[];
  avvisi: string[];
}

const ok = (p: Punto | undefined) => !!p && p.v >= 0.3;
/** L'inclinazione della tibia rispetto alla verticale (gradi, sempre positiva) */
export const angoloTibia = (gin: Punto, cav: Punto) => (Math.atan2(Math.abs(gin.x - cav.x), cav.y - gin.y) * 180) / Math.PI;
/** L'inclinazione della tibia in avanti (verso le punte, `verso` = ±1 in x): positiva avanti, negativa indietro */
export const angoloTibiaAvanti = (gin: Punto, cav: Punto, verso: number) => (Math.atan2(verso * (gin.x - cav.x), cav.y - gin.y) * 180) / Math.PI;
/** Il pavimento storto di più di così (gradi): il telefono non è dritto */
export const CAV_PAVIMENTO_STORTO = 5;

const GAMBE = { dx: { anca: ANCA_DX, gin: GIN_DX, cav: CAV_DX, tall: TALL_DX, punta: 32 }, sx: { anca: ANCA_SX, gin: GIN_SX, cav: CAV_SX, tall: TALL_SX, punta: 31 } };

/**
 * Da che parte guardano le punte (+1 = verso destra nell'immagine). Dai piedi (tallone → punta) se si vedono, se no
 * dalla gamba che oscilla di più (la tibia davanti va avanti e indietro).
 */
export function versoAvanti(P: Punto[][]): number {
  const dx: number[] = [];
  for (const p of P) for (const g of [GAMBE.dx, GAMBE.sx]) if (ok(p[g.tall]) && ok(p[g.punta])) dx.push(p[g.punta].x - p[g.tall].x);
  if (dx.length >= 5) return mediana(dx) >= 0 ? 1 : -1;
  const spinta = (g: typeof GAMBE.dx) => P.filter((p) => ok(p[g.gin]) && ok(p[g.cav])).map((p) => p[g.gin].x - p[g.cav].x);
  const a = spinta(GAMBE.dx), b = spinta(GAMBE.sx);
  const ampiezza = (v: number[]) => (v.length ? Math.max(...v) - Math.min(...v) : 0);
  const v = ampiezza(a) >= ampiezza(b) ? a : b;
  return v.length && mediana(v) < 0 ? -1 : 1;
}

export function analizzaCaviglia(fotogrammi: Fotogramma[]): RisultatoCaviglia {
  const avvisi: string[] = [];
  const vuoto = (): RisultatoCaviglia => ({ gamba: null, angolo: null, ripetizioni: [], avvisi });
  const F = fotogrammi.filter((f) => f.punti);
  if (F.length < 10) { avvisi.push('Non trovo la persona: gambe e piedi dentro l\'inquadratura.'); return vuoto(); }
  const P = F.map((f) => f.punti as Punto[]);
  const t = F.map((f) => f.t);
  // di fronte i piedi sono corti rispetto alla tibia: il telefono va di lato (le spalle possono restare fuori)
  const piedeSuTibia = mediana(P.flatMap((p) => [GAMBE.dx, GAMBE.sx].filter((g) => ok(p[g.tall]) && ok(p[g.punta]) && ok(p[g.gin]) && ok(p[g.cav]))
    .map((g) => Math.hypot(p[g.punta].x - p[g.tall].x, p[g.punta].y - p[g.tall].y) / (Math.hypot(p[g.gin].x - p[g.cav].x, p[g.gin].y - p[g.cav].y) || 1))));
  if (Number.isFinite(piedeSuTibia) && piedeSuTibia < 0.25) avvisi.push('Il video sembra girato di fronte: per la caviglia il telefono va di lato.');

  const verso = versoAvanti(P);
  // Fotogramma per fotogramma la gamba davanti è quella con la tibia più in avanti: MediaPipe di lato scambia spesso
  // destra e sinistra, e la gamba dietro ha la tibia inclinata indietro (15/12, Ste: «il test della caviglia non
  // funziona bene»; prima si prendeva una gamba per tutto il video, con l'inclinazione senza verso)
  const scelte = P.map((p) => {
    let meglio: { g: 'dx' | 'sx'; a: number } | null = null;
    for (const g of ['dx', 'sx'] as const) {
      const k = GAMBE[g];
      if (!ok(p[k.gin]) || !ok(p[k.cav])) continue;
      const a = angoloTibiaAvanti(p[k.gin], p[k.cav], verso);
      if (!meglio || a > meglio.a) meglio = { g, a };
    }
    return meglio;
  });
  const ang = scelte.map((x) => x?.a ?? null);
  // la lunghezza della gamba per il tallone, il tallone della gamba scelta in quel fotogramma
  const Ls = P.flatMap((p) => [GAMBE.dx, GAMBE.sx].filter((k) => ok(p[k.gin]) && ok(p[k.cav])).map((k) => Math.hypot(p[k.gin].x - p[k.cav].x, p[k.gin].y - p[k.cav].y) * 2));
  const L = mediana(Ls);
  const ytall = P.map((p, i) => { const g = scelte[i]?.g; return g && ok(p[GAMBE[g].tall]) ? p[GAMBE[g].tall].y : null; });
  const yv = ytall.filter((y): y is number => y != null).sort((a, b) => a - b);
  const pavimento = yv.length ? yv[Math.floor(yv.length * 0.9)] : null;
  const talloneSu = (i: number) => pavimento != null && L > 0 && ytall[i] != null && (pavimento - (ytall[i] as number)) / L > CAV_TALLONE_SU;
  // il pavimento visto dal piede davanti con il tallone giù: se è storto, il telefono non è dritto
  const storto = P.flatMap((p, i) => {
    const g = scelte[i]?.g;
    if (!g || talloneSu(i)) return [];
    const k = GAMBE[g];
    if (!ok(p[k.tall]) || !ok(p[k.punta])) return [];
    return [(Math.atan2(-(p[k.punta].y - p[k.tall].y), verso * (p[k.punta].x - p[k.tall].x)) * 180) / Math.PI];
  });
  if (storto.length >= 10 && Math.abs(mediana(storto)) > CAV_PAVIMENTO_STORTO) avvisi.push('Il telefono sembra storto: appoggialo dritto, così l\'angolo è giusto.');

  // i picchi: massimi locali separati, che salgono almeno CAV_PROMINENZA sopra le valli intorno
  const valori = ang.map((a, i) => ({ a, i })).filter((x): x is { a: number; i: number } => x.a != null);
  if (valori.length < 10) { avvisi.push('Non vedo bene ginocchio e caviglia della gamba davanti.'); return vuoto(); }
  const picchi: number[] = [];
  for (const { a, i } of [...valori].sort((x, y) => y.a - x.a)) {
    if (picchi.some((j) => Math.abs(t[j] - t[i]) < CAV_TRA_RIPETIZIONI_S)) continue;
    // un massimo vero: niente di più alto attorno
    if (valori.some((v) => v.a > a && Math.abs(t[v.i] - t[i]) < CAV_TRA_RIPETIZIONI_S)) continue;
    const prima = valori.filter((v) => v.i < i && t[i] - t[v.i] <= 3).map((v) => v.a);
    const dopo = valori.filter((v) => v.i > i && t[v.i] - t[i] <= 3).map((v) => v.a);
    const valle = Math.max(prima.length ? Math.min(...prima) : -Infinity, dopo.length ? Math.min(...dopo) : -Infinity);
    if (Number.isFinite(valle) && a - valle >= CAV_PROMINENZA) picchi.push(i);
  }
  const ripetizioni: Ripetizione[] = picchi.sort((a, b) => a - b).map((i) => {
    const vicini = valori.filter((v) => Math.abs(t[v.i] - t[i]) <= CAV_FINESTRA_S);
    const su = vicini.some((v) => talloneSu(v.i));
    // l'angolo: la mediana del picco e dei due fotogrammi accanto (un fotogramma sbagliato non fa il record)
    const k3 = valori.findIndex((v) => v.i === i);
    const tre = valori.slice(Math.max(0, k3 - 1), k3 + 2).map((v) => v.a);
    return { t: t[i], angolo: Math.round(mediana(tre) * 10) / 10, talloneSu: su };
  });
  // la gamba misurata: quella scelta più spesso nei picchi (il nome è quello di MediaPipe, che di lato può sbagliare)
  const nomi = picchi.map((i) => scelte[i]?.g).filter((g): g is 'dx' | 'sx' => !!g);
  const gamba: 'dx' | 'sx' | null = nomi.length ? (nomi.filter((g) => g === 'dx').length >= nomi.length / 2 ? 'dx' : 'sx') : (scelte.find((x) => x)?.g ?? null);
  if (!ripetizioni.length) avvisi.push('Non trovo le ripetizioni: porta il ginocchio verso il muro e torna indietro, 3-5 volte, con calma.');
  const buone = ripetizioni.filter((r) => !r.talloneSu);
  if (ripetizioni.length && !buone.length) avvisi.push('Il tallone si alza in tutte le ripetizioni: avvicinati un po\' al muro e tieni il tallone giù.');
  const angolo = buone.length ? Math.max(...buone.map((r) => r.angolo)) : null;
  return { gamba, angolo, ripetizioni, avvisi };
}

export function righeCaviglia(r: RisultatoCaviglia): string[] {
  if (!r.ripetizioni.length) return [];
  return [
    r.angolo != null ? `Tibia in avanti, il migliore con il tallone a terra: ${Math.round(r.angolo)}°` : 'Nessuna ripetizione con il tallone a terra',
    `Ripetizioni: ${r.ripetizioni.map((x) => `${Math.round(x.angolo)}°${x.talloneSu ? ' (tallone su)' : ''}`).join(', ')}`,
  ];
}
