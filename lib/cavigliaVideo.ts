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

/** I punti da toccare, in ordine (15/12 sera, Ste: «per calcolare l'angolo non deve basarsi su tallone e punta,
 *  dovrebbe considerare il piano del pavimento come asse orizzontale, altrimenti se si posiziona male ruba dei gradi»):
 *  con il telefono appoggiato a terra l'orizzontale dell'immagine è il pavimento, quindi bastano caviglia e ginocchio */
export const PUNTI_CAVIGLIA = ['caviglia', 'ginocchio'] as const;
export const ISTRUZIONI_CAVIGLIA = [
  'Trascina il punto sull\'osso della caviglia, la sporgenza di lato.',
  'Trascina il punto sul centro del ginocchio, di lato.',
];

export interface MisuraCaviglia {
  /** l'inclinazione della tibia (caviglia → ginocchio) rispetto alla verticale dell'immagine, cioè alla
   *  perpendicolare al pavimento con il telefono appoggiato a terra (gradi) */
  angolo: number;
}

/** La tibia rispetto alla verticale, da qualunque lato guardino le punte. Null se il ginocchio non sta sopra */
export function angoloDaPunti(caviglia: Xy, ginocchio: Xy): MisuraCaviglia | null {
  const su = caviglia.y - ginocchio.y;
  if (su <= 0) return null;
  return { angolo: (Math.atan2(Math.abs(ginocchio.x - caviglia.x), su) * 180) / Math.PI };
}

export function righeCaviglia(m: MisuraCaviglia): string[] {
  return [`Tibia in avanti con il ginocchio al muro: ${Math.round(m.angolo)}°`, 'Misurata dal pavimento: il telefono deve stare appoggiato a terra, non inclinato.'];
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
/** Il tallone è su se nel momento al muro sta più in alto del solito di così (frazione della tibia). Il solito è la
 *  mediana del video, non il punto più basso: da vicino MediaPipe sbaglia tanti fotogrammi, e il più basso è un errore */
export const CAV_TALLONE_SU = 0.08;

export interface PuntiCaviglia { caviglia: Xy; ginocchio: Xy }
export interface MomentoAlMuro { da: number; a: number; angolo: number; talloneSu: boolean }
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

export function analizzaCaviglia(fotogrammi: Fotogramma[], dim?: { larghezza: number; altezza: number }): RisultatoCaviglia {
  // un punto fuori dall'immagine è inventato: da vicino la gamba dietro esce e MediaPipe la mette lo stesso (15/12, il
  // video di Ste girato dall'altro lato: la caviglia dietro a x −60 passava per la gamba davanti)
  const dentro = (q: Punto | undefined) => ok(q) && (!dim || ((q as Punto).x >= 0 && (q as Punto).y >= 0 && (q as Punto).x <= dim.larghezza && (q as Punto).y <= dim.altezza));
  const avvisi: string[] = [];
  const vuoto = (): RisultatoCaviglia => ({ gamba: null, angolo: null, momenti: [], migliore: null, avvisi });
  const F = fotogrammi.filter((f) => f.punti);
  if (F.length < 10) { avvisi.push('Non ti trovo nel video: telefono di lato, con la gamba davanti e il ginocchio ben dentro l\'inquadratura.'); return vuoto(); }
  const P = F.map((f) => f.punti as Punto[]);
  const t = F.map((f) => f.t);
  const verso = versoAvanti(P);
  // fotogramma per fotogramma la gamba davanti è quella con la tibia più in avanti: MediaPipe di lato scambia spesso
  // destra e sinistra, e la gamba dietro ha la tibia inclinata indietro
  // fotogramma per fotogramma la gamba davanti è quella con la caviglia più avanti, verso le punte (MediaPipe di lato
  // scambia spesso destra e sinistra); a pari piede, quella con la tibia più avanti
  const scelte = P.map((p) => {
    const c = (['dx', 'sx'] as const).filter((g) => dentro(p[GAMBE[g].gin]) && dentro(p[GAMBE[g].cav]))
      .map((g) => ({ g, a: angoloTibiaAvanti(p[GAMBE[g].gin], p[GAMBE[g].cav], verso), piede: verso * p[GAMBE[g].cav].x, tibia: Math.hypot(p[GAMBE[g].gin].x - p[GAMBE[g].cav].x, p[GAMBE[g].gin].y - p[GAMBE[g].cav].y) }));
    if (!c.length) return null;
    if (c.length === 1) return c[0];
    const [x, y] = c;
    const pari = Math.abs(x.piede - y.piede) < 0.15 * Math.max(x.tibia, y.tibia);
    return pari ? (x.a >= y.a ? x : y) : (x.piede > y.piede ? x : y);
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
  const indici = (m: { da: number; a: number }) => Array.from({ length: m.a - m.da + 1 }, (_, k) => m.da + k);
  // il tallone: nel momento al muro rispetto a dove sta di solito nel video (mediana), in tibie
  const yTallone = (i: number) => { const g = scelte[i]?.g; const q = g ? P[i][GAMBE[g].tall] : undefined; return ok(q) ? (q as Punto).y : null; };
  const tibia = mediana(P.flatMap((p, i) => { const g = scelte[i]?.g; if (!g) return []; const k = GAMBE[g]; return [Math.hypot(p[k.gin].x - p[k.cav].x, p[k.gin].y - p[k.cav].y)]; }));
  const yTutti = P.map((_, i) => yTallone(i)).filter((y): y is number => y != null);
  const ySolito = yTutti.length >= 10 ? mediana(yTutti) : null;
  const talloneSu = (m: { da: number; a: number }) => {
    const y = indici(m).map(yTallone).filter((v): v is number => v != null);
    return ySolito != null && tibia > 0 && y.length > 0 && (ySolito - mediana(y)) / tibia > CAV_TALLONE_SU;
  };
  const conTallone = alMuro.map((m) => ({ ...m, talloneSu: talloneSu(m) }));
  // la volta migliore: tallone a terra e tibia più avanti (con il ginocchio al muro, la tibia più avanti è la volta
  // con il piede più indietro dal muro). Se il tallone sembra su in tutte, la migliore lo stesso, da controllare
  const giu = conTallone.filter((m) => !m.talloneSu);
  const tra = giu.length ? giu : conTallone;
  const migliore = tra.length ? tra.reduce((a, b) => (b.angolo > a.angolo ? b : a)) : null;
  if (migliore && !giu.length) avvisi.push('Mi sembra che il tallone si alzi: guarda il fotogramma qui sotto. Se era giù va bene, se no rifallo con il piede un po\' più vicino al muro.');
  const punti = (idx: number[]): PuntiCaviglia | null => {
    const sel = (k: keyof typeof GAMBE.dx) => {
      const q = idx.map((i) => scelte[i] && P[i][GAMBE[scelte[i]!.g][k]]).filter((p): p is Punto => ok(p as Punto));
      return q.length ? medio(q) : null;
    };
    const caviglia = sel('cav'), ginocchio = sel('gin');
    return caviglia && ginocchio ? { caviglia, ginocchio } : null;
  };
  const nomi = (migliore ? indici(migliore) : ang.map((_, i) => i)).map((i) => scelte[i]?.g).filter((g): g is 'dx' | 'sx' => !!g);
  const gamba: 'dx' | 'sx' | null = nomi.length ? (nomi.filter((g) => g === 'dx').length >= nomi.length / 2 ? 'dx' : 'sx') : null;

  let fotogramma: RisultatoCaviglia['migliore'] = null;
  if (migliore) {
    // il fotogramma da mostrare: quello di mezzo della volta migliore; i punti sono la mediana di tutta la volta
    const idx = indici(migliore);
    const p = punti(idx);
    if (p) fotogramma = { t: t[idx[Math.floor(idx.length / 2)]], punti: p, daControllare: migliore.talloneSu };
  } else {
    avvisi.push('Non trovo il momento con il ginocchio fermo al muro: quando tocchi il muro resta fermo 2 secondi. Controlla i punti qui sotto o rifallo.');
    let k = -1;
    ang.forEach((a, i) => { if (a != null && (k < 0 || a > (ang[k] as number))) k = i; });
    const p = k >= 0 ? punti([k]) : null;
    if (p) fotogramma = { t: t[k], punti: p, daControllare: true };
  }
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return {
    gamba, angolo: migliore ? r1(migliore.angolo) : null,
    momenti: conTallone.map((m) => ({ da: t[m.da], a: t[m.a], angolo: r1(m.angolo), talloneSu: m.talloneSu })),
    migliore: fotogramma, avvisi,
  };
}

export function righeAutomatiche(r: RisultatoCaviglia): string[] {
  if (r.angolo == null) return [];
  const righe = [`Tibia in avanti con il ginocchio al muro: ${Math.round(r.angolo)}°`];
  if (r.momenti.length > 1) righe.push(`Le volte al muro: ${r.momenti.map((m) => `${Math.round(m.angolo)}°${m.talloneSu ? ' (tallone su)' : ''}`).join(', ')}. Conta la migliore con il tallone a terra.`);
  righe.push('Misurata dal pavimento: il telefono deve stare appoggiato a terra, non inclinato.');
  return righe;
}
