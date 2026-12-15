/**
 * La mobilità della caviglia dal video: il test del ginocchio al muro, ripreso di lato (14/12, Ste: «ripresa laterale
 * facendo il test di mobilità per la caviglia»).
 *
 * Il ragazzo è in affondo davanti a un muro e porta il ginocchio della gamba davanti verso il muro, con il tallone a
 * terra, 3-5 volte. Il telefono a terra, di lato a 1,5-2 metri, con tutto il corpo dentro.
 *
 * L'analisi è automatica (`analizzaCaviglia`), come la vuole Ste (15/12: «devi prendere il fotogramma dove il
 * ginocchio appoggia al muro e calcolare da lì»): i momenti in cui la tibia sta ferma più avanti sono quelli con il
 * ginocchio al muro; l'angolo è la mediana di quei fotogrammi, con i punti da disegnare. Se il riconoscimento ha
 * sbagliato, il ragazzo sposta i punti e l'angolo si rifà con `angoloDaPunti`.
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

const GAMBE = {
  dx: { gin: 26, cav: 28, tall: 30, punta: 32 },
  sx: { gin: 25, cav: 27, tall: 29, punta: 31 },
};

/** Fermo al muro: per almeno così (secondi) la tibia non si muove più di `CAV_FERMO_GRADI` */
export const CAV_FERMO_S = 0.6;
export const CAV_FERMO_GRADI = 4;
/** Due momenti al muro sono diversi se tra uno e l'altro la tibia torna indietro di almeno così (gradi) */
export const CAV_TORNA_INDIETRO = 8;
/** Un momento fermo è al muro se la tibia è entro così (gradi) dal momento fermo più avanti… */
export const CAV_VICINO_AL_MAX = 10;
/** …e più avanti di così (gradi) della posizione tipica del video (la mediana) */
export const CAV_SOPRA_IL_SOLITO = 5;

export interface PuntiCaviglia { tallone: Xy; punta: Xy; caviglia: Xy; ginocchio: Xy }
export interface MomentoAlMuro { da: number; a: number; angolo: number }
export interface RisultatoCaviglia {
  /** la gamba davanti (quella che si misura), come la chiama MediaPipe */
  gamba: 'dx' | 'sx' | null;
  /** la tibia nel momento al muro migliore (gradi dalla verticale), null se non trovato */
  angolo: number | null;
  /** i momenti fermi con il ginocchio al muro, in ordine di tempo */
  momenti: MomentoAlMuro[];
  /** il fotogramma misurato con i punti da disegnare (o, senza momenti fermi, quello più avanti, da controllare) */
  migliore: { t: number; punti: PuntiCaviglia; daControllare: boolean } | null;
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
  const vuoto = (): RisultatoCaviglia => ({ gamba: null, angolo: null, momenti: [], migliore: null, avvisi });
  const F = fotogrammi.filter((f) => f.punti);
  if (F.length < 10) { avvisi.push('Non ti trovo nel video: telefono di lato, con la gamba davanti e il ginocchio ben dentro l\'inquadratura.'); return vuoto(); }
  const P = F.map((f) => f.punti as Punto[]);
  const t = F.map((f) => f.t);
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
  // la mediana su tre fotogrammi: un fotogramma sbagliato non fa il record
  const grezzo = scelte.map((x) => x?.a ?? null);
  const ang = grezzo.map((a, i) => {
    if (a == null) return null;
    const w = grezzo.slice(Math.max(0, i - 1), i + 2).filter((x): x is number => x != null);
    return mediana(w);
  });
  if (ang.filter((a) => a != null).length < 10) { avvisi.push('Non vedo bene ginocchio e caviglia della gamba davanti: la gamba davanti è quella più vicina al telefono.'); return vuoto(); }

  // i tratti fermi: almeno CAV_FERMO_S con la tibia dentro CAV_FERMO_GRADI dalla mediana del tratto
  const fermi: { da: number; a: number; angolo: number }[] = [];
  for (let i = 0; i < ang.length; i++) {
    if (ang[i] == null) continue;
    let j = i;
    const dentro = (k: number) => {
      const w = ang.slice(i, k + 1) as number[];
      const m = mediana(w);
      return w.every((x) => Math.abs(x - m) <= CAV_FERMO_GRADI);
    };
    while (j + 1 < ang.length && ang[j + 1] != null && dentro(j + 1)) j++;
    if (t[j] - t[i] >= CAV_FERMO_S) fermi.push({ da: i, a: j, angolo: mediana(ang.slice(i, j + 1) as number[]) });
  }
  // i momenti al muro: i tratti fermi più avanti, separati da un ritorno indietro
  const momenti: { da: number; a: number; angolo: number }[] = [];
  for (const f of [...fermi].sort((x, y) => y.angolo - x.angolo)) {
    const stesso = momenti.some((m) => {
      const [p, q] = m.a < f.da ? [m.a, f.da] : f.a < m.da ? [f.a, m.da] : [-1, -1];
      if (p < 0) return true; // si sovrappongono
      const tra = ang.slice(p, q + 1).filter((x): x is number => x != null);
      return !tra.length || Math.min(...tra) > Math.min(m.angolo, f.angolo) - CAV_TORNA_INDIETRO;
    });
    if (!stesso) momenti.push(f);
  }
  // al muro = chiaramente più avanti del solito e vicino al fermo più avanti: fermo dritto prima di partire o tra una
  // volta e l'altra non conta. Non dal massimo dei fotogrammi: da vicino MediaPipe ne sbaglia tanti, quasi mai fermi
  const tipico = mediana(ang.filter((a): a is number => a != null));
  const piuAvanti = momenti.length ? Math.max(...momenti.map((m) => m.angolo)) : 0;
  const alMuro = momenti.filter((m) => m.angolo > 0 && m.angolo >= tipico + CAV_SOPRA_IL_SOLITO && m.angolo >= piuAvanti - CAV_VICINO_AL_MAX).sort((a, b) => a.da - b.da);
  const migliore = alMuro.length ? alMuro.reduce((a, b) => (b.angolo > a.angolo ? b : a)) : null;
  const punti = (idx: number[]): PuntiCaviglia | null => {
    const sel = (k: keyof typeof GAMBE.dx) => {
      const q = idx.map((i) => scelte[i] && P[i][GAMBE[scelte[i]!.g][k]]).filter((p): p is Punto => ok(p as Punto));
      return q.length ? medio(q) : null;
    };
    const caviglia = sel('cav'), ginocchio = sel('gin');
    if (!caviglia || !ginocchio) return null;
    let tallone = sel('tall'), punta = sel('punta');
    if (!tallone || !punta || Math.hypot(punta.x - tallone.x, punta.y - tallone.y) < 1) {
      // senza i piedi: un piede sul pavimento che serve solo a disegnare e a spostare i punti
      const lp = Math.hypot(ginocchio.x - caviglia.x, ginocchio.y - caviglia.y) * 0.6;
      tallone = { x: caviglia.x - verso * lp * 0.25, y: caviglia.y + lp * 0.15 };
      punta = { x: caviglia.x + verso * lp * 0.75, y: caviglia.y + lp * 0.15 };
    }
    return { tallone, punta, caviglia, ginocchio };
  };
  const nomi = (migliore ? Array.from({ length: migliore.a - migliore.da + 1 }, (_, k) => migliore.da + k) : ang.map((_, i) => i))
    .map((i) => scelte[i]?.g).filter((g): g is 'dx' | 'sx' => !!g);
  const gamba: 'dx' | 'sx' | null = nomi.length ? (nomi.filter((g) => g === 'dx').length >= nomi.length / 2 ? 'dx' : 'sx') : null;

  let fotogramma: RisultatoCaviglia['migliore'] = null;
  if (migliore) {
    const idx = Array.from({ length: migliore.a - migliore.da + 1 }, (_, k) => migliore.da + k);
    const p = punti(idx);
    if (p) fotogramma = { t: t[idx[Math.floor(idx.length / 2)]], punti: p, daControllare: false };
  } else {
    avvisi.push('Non trovo il momento con il ginocchio fermo al muro: quando tocchi il muro resta fermo 2 secondi. Controlla i punti qui sotto o rifallo.');
    // il fotogramma più avanti, da controllare
    let k = -1;
    ang.forEach((a, i) => { if (a != null && (k < 0 || a > (ang[k] as number))) k = i; });
    const p = k >= 0 ? punti([k]) : null;
    if (p) fotogramma = { t: t[k], punti: p, daControllare: true };
  }
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return {
    gamba, angolo: migliore ? r1(migliore.angolo) : null,
    momenti: alMuro.map((m) => ({ da: t[m.da], a: t[m.a], angolo: r1(m.angolo) })),
    migliore: fotogramma, avvisi,
  };
}

export function righeAutomatiche(r: RisultatoCaviglia): string[] {
  if (r.angolo == null) return [];
  const righe = [`Tibia in avanti con il ginocchio al muro: ${Math.round(r.angolo)}°`];
  if (r.momenti.length > 1) righe.push(`Le volte al muro: ${r.momenti.map((m) => `${Math.round(m.angolo)}°`).join(', ')}. Conta la migliore.`);
  return righe;
}
