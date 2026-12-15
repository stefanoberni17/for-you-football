/**
 * La mobilità della caviglia dal video: il test del ginocchio al muro, ripreso di lato (14/12, Ste: «ripresa laterale
 * facendo il test di mobilità per la caviglia»).
 *
 * Il ragazzo è in affondo davanti a un muro e porta il ginocchio della gamba davanti verso il muro, con il tallone a
 * terra, 3-5 volte. Il telefono a terra, di lato a 1,5-2 metri, con tutto il corpo dentro.
 *
 * L'analisi è automatica (`analizzaCaviglia`): la tibia più in avanti fotogramma per fotogramma, le ripetizioni, il
 * tallone giù o su, il pavimento dai piedi. La misura migliore torna con i quattro punti (tallone, punta, caviglia,
 * ginocchio) da disegnare sul fotogramma: se il riconoscimento ha sbagliato, il ragazzo sposta i punti e l'angolo si
 * rifà con `angoloDaPunti`.
 *
 * 15/12, sul video di Ste (IMG_1879, telefono a mezzo metro, la testa fuori e il piede dietro fuori): MediaPipe è
 * fatto per il corpo intero e sul primo piano delle gambe sbaglia (la tibia saltava di 20-40° tra un fotogramma e
 * l'altro, anche rimpicciolendo l'immagine e con il modello grande). Per questo il telefono sta lontano, con il corpo
 * intero dentro; la mattina del 15/12 il test era passato ai soli punti toccati a mano, Ste: «voglio che sia
 * automatico».
 *
 * Dalla ricerca del 14/12 (docs/ricerca-atterraggio-caviglia-2026-12.md): il metro o la livella sulla tibia sono più
 * precisi; il video basta per vedere cambi di qualche grado nel tempo e la differenza tra i lati.
 *
 * Modulo puro. Niente soglie per ora: solo i gradi, destra e sinistra.
 */
import { mediana, type Fotogramma, type Punto } from './analisiSalti';

type Xy = Pick<Punto, 'x' | 'y'>;

/** I punti da toccare, in ordine */
export const PUNTI_CAVIGLIA = ['tallone', 'punta', 'caviglia', 'ginocchio'] as const;
export const ISTRUZIONI_CAVIGLIA = [
  'Tocca il tallone, dove appoggia a terra.',
  'Tocca la punta del piede, a terra.',
  'Tocca l\'osso della caviglia, la sporgenza di lato.',
  'Tocca il centro del ginocchio, di lato.',
];
/** Il pavimento storto di più di così (gradi): si dice, l'angolo è già corretto */
export const CAV_PAVIMENTO_STORTO = 5;

export interface MisuraCaviglia {
  /** l'inclinazione della tibia in avanti, verso la punta, rispetto alla perpendicolare al pavimento (gradi) */
  angolo: number;
  /** quanto il pavimento (tallone → punta) è storto nell'immagine (gradi, + = la punta più in alto) */
  pavimento: number;
}

/**
 * La tibia (caviglia → ginocchio) rispetto al pavimento (tallone → punta): + = il ginocchio va verso la punta.
 * Null se i punti non hanno senso (piede di lunghezza zero, ginocchio sotto la caviglia).
 */
export function angoloDaPunti(tallone: Xy, punta: Xy, caviglia: Xy, ginocchio: Xy): MisuraCaviglia | null {
  const fx = punta.x - tallone.x, fy = punta.y - tallone.y;
  const lf = Math.hypot(fx, fy);
  if (lf < 1) return null;
  const ax = fx / lf, ay = fy / lf; // avanti, lungo il pavimento
  // la perpendicolare al pavimento verso l'alto (nell'immagine la y cresce verso il basso)
  let ux = ay, uy = -ax;
  if (uy > 0) { ux = -ux; uy = -uy; }
  const vx = ginocchio.x - caviglia.x, vy = ginocchio.y - caviglia.y;
  const su = vx * ux + vy * uy, avanti = vx * ax + vy * ay;
  if (su <= 0) return null;
  const pavimento = (Math.atan2(-fy, Math.abs(fx)) * 180) / Math.PI;
  return { angolo: (Math.atan2(avanti, su) * 180) / Math.PI, pavimento };
}

export function righeCaviglia(m: MisuraCaviglia): string[] {
  const righe = [`Tibia in avanti con il tallone a terra: ${Math.round(m.angolo)}°`];
  if (Math.abs(m.pavimento) > CAV_PAVIMENTO_STORTO) righe.push(`Il telefono era storto di ${Math.round(Math.abs(m.pavimento))}°: l'angolo è misurato dal pavimento, quindi va bene lo stesso.`);
  return righe;
}

// ---------------------------------------------------------------- l'analisi automatica

const ANCA_SX = 23, ANCA_DX = 24, GIN_SX = 25, GIN_DX = 26, CAV_SX = 27, CAV_DX = 28, TALL_SX = 29, TALL_DX = 30;
const GAMBE = {
  dx: { anca: ANCA_DX, gin: GIN_DX, cav: CAV_DX, tall: TALL_DX, punta: 32 },
  sx: { anca: ANCA_SX, gin: GIN_SX, cav: CAV_SX, tall: TALL_SX, punta: 31 },
};

/** Il tallone è alzato quando sta sopra la sua posizione più bassa di più di così (gambe) */
export const CAV_TALLONE_SU = 0.04;
/** Due ripetizioni sono separate da almeno così (secondi) */
export const CAV_TRA_RIPETIZIONI_S = 0.8;
/** Una ripetizione è un picco che sale almeno così (gradi) sopra il punto più basso prima e dopo */
export const CAV_PROMINENZA = 5;
/** Il tallone si guarda in questo tempo attorno al picco (secondi) */
export const CAV_FINESTRA_S = 0.15;
/** Il pavimento dai piedi si corregge fino a così (gradi): oltre è più probabile un errore dei punti */
export const CAV_PAVIMENTO_MAX = 15;

export interface Ripetizione { t: number; angolo: number; talloneSu: boolean }
export interface PuntiCaviglia { tallone: Xy; punta: Xy; caviglia: Xy; ginocchio: Xy }
export interface RisultatoCaviglia {
  /** la gamba davanti (quella che si misura), come la chiama MediaPipe */
  gamba: 'dx' | 'sx' | null;
  /** il miglior angolo della tibia con il tallone a terra, dal pavimento (gradi), null se non trovato */
  angolo: number | null;
  /** quanto il pavimento è storto nell'immagine (gradi, + = la punta più in alto), già tolto dall'angolo */
  pavimento: number;
  ripetizioni: Ripetizione[];
  /** la ripetizione misurata (o la migliore con il tallone su, da controllare), con i punti da disegnare */
  migliore: { t: number; punti: PuntiCaviglia; talloneSu: boolean } | null;
  avvisi: string[];
}

const ok = (p: Punto | undefined) => !!p && p.v >= 0.3;
/** L'inclinazione della tibia in avanti (verso le punte, `verso` = ±1 in x): positiva avanti, negativa indietro */
export const angoloTibiaAvanti = (gin: Xy, cav: Xy, verso: number) => (Math.atan2(verso * (gin.x - cav.x), cav.y - gin.y) * 180) / Math.PI;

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

const medio = (q: Xy[]): Xy => ({ x: mediana(q.map((p) => p.x)), y: mediana(q.map((p) => p.y)) });

export function analizzaCaviglia(fotogrammi: Fotogramma[]): RisultatoCaviglia {
  const avvisi: string[] = [];
  const vuoto = (): RisultatoCaviglia => ({ gamba: null, angolo: null, pavimento: 0, ripetizioni: [], migliore: null, avvisi });
  const F = fotogrammi.filter((f) => f.punti);
  if (F.length < 10) { avvisi.push('Non ti trovo nel video: telefono di lato a 1,5-2 metri, con tutto il corpo dentro.'); return vuoto(); }
  const P = F.map((f) => f.punti as Punto[]);
  const t = F.map((f) => f.t);
  // di fronte i piedi sono corti rispetto alla tibia: il telefono va di lato
  const piedeSuTibia = mediana(P.flatMap((p) => [GAMBE.dx, GAMBE.sx].filter((g) => ok(p[g.tall]) && ok(p[g.punta]) && ok(p[g.gin]) && ok(p[g.cav]))
    .map((g) => Math.hypot(p[g.punta].x - p[g.tall].x, p[g.punta].y - p[g.tall].y) / (Math.hypot(p[g.gin].x - p[g.cav].x, p[g.gin].y - p[g.cav].y) || 1))));
  if (Number.isFinite(piedeSuTibia) && piedeSuTibia < 0.25) avvisi.push('Il video sembra girato di fronte: per la caviglia il telefono va di lato.');

  const verso = versoAvanti(P);
  // fotogramma per fotogramma la gamba davanti è quella con la tibia più in avanti: MediaPipe di lato scambia spesso
  // destra e sinistra, e la gamba dietro ha la tibia inclinata indietro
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
  const Ls = P.flatMap((p) => [GAMBE.dx, GAMBE.sx].filter((k) => ok(p[k.gin]) && ok(p[k.cav])).map((k) => Math.hypot(p[k.gin].x - p[k.cav].x, p[k.gin].y - p[k.cav].y) * 2));
  const L = mediana(Ls);
  const ytall = P.map((p, i) => { const g = scelte[i]?.g; return g && ok(p[GAMBE[g].tall]) ? p[GAMBE[g].tall].y : null; });
  const yv = ytall.filter((y): y is number => y != null).sort((a, b) => a - b);
  const pavimentoY = yv.length ? yv[Math.floor(yv.length * 0.9)] : null;
  const talloneSu = (i: number) => pavimentoY != null && L > 0 && ytall[i] != null && (pavimentoY - (ytall[i] as number)) / L > CAV_TALLONE_SU;
  // il pavimento visto dal piede davanti con il tallone giù: se il telefono è storto, l'angolo si corregge
  const storto = P.flatMap((p, i) => {
    const g = scelte[i]?.g;
    if (!g || talloneSu(i)) return [];
    const k = GAMBE[g];
    if (!ok(p[k.tall]) || !ok(p[k.punta])) return [];
    return [(Math.atan2(-(p[k.punta].y - p[k.tall].y), verso * (p[k.punta].x - p[k.tall].x)) * 180) / Math.PI];
  });
  const st = storto.length >= 10 ? mediana(storto) : 0;
  const pavimento = Math.abs(st) <= CAV_PAVIMENTO_MAX ? st : 0;
  if (Math.abs(st) > CAV_PAVIMENTO_MAX) avvisi.push('Il telefono sembra molto storto: appoggialo dritto, così l\'angolo è giusto.');

  // i picchi: massimi locali separati, che salgono almeno CAV_PROMINENZA sopra le valli intorno
  const valori = ang.map((a, i) => ({ a, i })).filter((x): x is { a: number; i: number } => x.a != null);
  if (valori.length < 10) { avvisi.push('Non vedo bene ginocchio e caviglia della gamba davanti: la gamba davanti è quella più vicina al telefono.'); return vuoto(); }
  const picchi: number[] = [];
  // tra due ripetizioni la tibia torna indietro: fermo 2" in fondo (come dicono i passi) è una ripetizione sola
  const tornaIndietro = (i: number, j: number, a: number, b: number) => {
    const [da, a2] = i < j ? [i, j] : [j, i];
    const tra = valori.filter((v) => v.i > da && v.i < a2).map((v) => v.a);
    return tra.length > 0 && Math.min(...tra) <= Math.min(a, b) - CAV_PROMINENZA;
  };
  for (const { a, i } of [...valori].sort((x, y) => y.a - x.a)) {
    if (picchi.some((j) => Math.abs(t[j] - t[i]) < CAV_TRA_RIPETIZIONI_S || !tornaIndietro(i, j, a, ang[j] as number))) continue;
    if (valori.some((v) => v.a > a && Math.abs(t[v.i] - t[i]) < CAV_TRA_RIPETIZIONI_S)) continue;
    const prima = valori.filter((v) => v.i < i && t[i] - t[v.i] <= 3).map((v) => v.a);
    const dopo = valori.filter((v) => v.i > i && t[v.i] - t[i] <= 3).map((v) => v.a);
    const valle = Math.max(prima.length ? Math.min(...prima) : -Infinity, dopo.length ? Math.min(...dopo) : -Infinity);
    if (Number.isFinite(valle) && a - valle >= CAV_PROMINENZA) picchi.push(i);
  }
  picchi.sort((a, b) => a - b);
  // l'angolo di una ripetizione: la mediana del picco e dei due fotogrammi accanto (un fotogramma sbagliato non fa
  // il record), dal pavimento
  const tre = (i: number) => { const k = valori.findIndex((v) => v.i === i); return valori.slice(Math.max(0, k - 1), k + 2); };
  const ripetizioni: Ripetizione[] = picchi.map((i) => ({
    t: t[i],
    angolo: Math.round((mediana(tre(i).map((v) => v.a)) + pavimento) * 10) / 10,
    talloneSu: valori.some((v) => Math.abs(t[v.i] - t[i]) <= CAV_FINESTRA_S && talloneSu(v.i)),
  }));
  const nomi = picchi.map((i) => scelte[i]?.g).filter((g): g is 'dx' | 'sx' => !!g);
  const gamba: 'dx' | 'sx' | null = nomi.length ? (nomi.filter((g) => g === 'dx').length >= nomi.length / 2 ? 'dx' : 'sx') : (scelte.find((x) => x)?.g ?? null);
  if (!ripetizioni.length) avvisi.push('Non trovo le ripetizioni: porta il ginocchio verso il muro e torna indietro, 3-5 volte, con calma.');
  const buone = ripetizioni.map((r, k) => ({ r, k })).filter((x) => !x.r.talloneSu);
  if (ripetizioni.length && !buone.length) avvisi.push('Mi sembra che il tallone si alzi in tutte le ripetizioni. Se invece era giù, controlla i punti qui sotto e sistemali.');
  // la ripetizione da mostrare: la migliore con il tallone giù, altrimenti la migliore in assoluto (da controllare)
  const candidati = buone.length ? buone : ripetizioni.map((r, k) => ({ r, k }));
  let migliore: RisultatoCaviglia['migliore'] = null;
  if (candidati.length) {
    const { r, k } = candidati.reduce((a, b) => (b.r.angolo > a.r.angolo ? b : a));
    const vicini = tre(picchi[k]).map((v) => ({ p: P[v.i], g: GAMBE[scelte[v.i]!.g] }));
    const punto = (sel: (g: typeof GAMBE.dx) => number) => {
      const q = vicini.map(({ p, g }) => p[sel(g)]).filter(ok);
      return q.length ? medio(q) : null;
    };
    const caviglia = punto((g) => g.cav), ginocchio = punto((g) => g.gin);
    let tallone = punto((g) => g.tall), punta = punto((g) => g.punta);
    if (caviglia && ginocchio) {
      // senza i piedi: un piede finto sul pavimento che serve solo a disegnare e a spostare i punti
      if (!tallone || !punta || Math.hypot(punta.x - tallone.x, punta.y - tallone.y) < 1) {
        const lp = Math.hypot(ginocchio.x - caviglia.x, ginocchio.y - caviglia.y) * 0.6;
        tallone = { x: caviglia.x - verso * lp * 0.25, y: caviglia.y + lp * 0.15 };
        punta = { x: caviglia.x + verso * lp * 0.75, y: caviglia.y + lp * 0.15 };
      }
      migliore = { t: r.t, punti: { tallone, punta, caviglia, ginocchio }, talloneSu: r.talloneSu };
    }
  }
  const angolo = buone.length ? Math.max(...buone.map((x) => x.r.angolo)) : null;
  return { gamba, angolo, pavimento, ripetizioni, migliore, avvisi };
}

export function righeAutomatiche(r: RisultatoCaviglia): string[] {
  if (!r.ripetizioni.length) return [];
  const righe = [
    r.angolo != null ? `Tibia in avanti, la migliore con il tallone a terra: ${Math.round(r.angolo)}°` : 'Nessuna ripetizione con il tallone a terra',
    `Ripetizioni: ${r.ripetizioni.map((x) => `${Math.round(x.angolo)}°${x.talloneSu ? ' (tallone su)' : ''}`).join(', ')}`,
  ];
  if (Math.abs(r.pavimento) > CAV_PAVIMENTO_STORTO) righe.push(`Il telefono era storto di ${Math.round(Math.abs(r.pavimento))}°: l'angolo è misurato dal pavimento, quindi va bene lo stesso.`);
  return righe;
}
