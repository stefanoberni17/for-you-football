/**
 * Battito e variabilità del battito dal dito sulla fotocamera (13/12, prova per il check-in del mattino).
 *
 * Il polpastrello copre la fotocamera posteriore e la torcia: a ogni battito arriva più sangue e il rosso
 * dell'immagine cala un poco. Da quel segnale si trovano i battiti, gli intervalli tra un battito e l'altro
 * (RR) e da lì il battito medio e la variabilità (RMSSD, la misura usata dalle app validate tipo HRV4Training).
 *
 * Modulo puro: niente browser, niente rete. La pagina di prova (`app/prova/battito`) gli passa i campioni.
 * Limite noto: nessuna validazione in una web app a 30 fotogrammi al secondo. Il battito è affidabile,
 * la variabilità va confrontata con un orologio o una fascia cardio prima di metterla nel check-in.
 */

export interface Campione {
  t: number; // secondi
  v: number; // media di un canale dell'immagine (rosso, verde o blu), 0-255
}

export type Qualita = 'buona' | 'media' | 'scarsa';

export interface RisultatoBattito {
  bpm: number | null;
  rmssd: number | null; // ms
  sdnn: number | null;  // ms
  battiti: number;      // picchi trovati
  rr: number[];         // intervalli tenuti, in ms
  scartati: number;     // intervalli scartati
  qualita: Qualita;
  fps: number;          // fotogrammi al secondo arrivati davvero
  durata: number;       // secondi analizzati
}

/** Frequenza della griglia uniforme su cui si ricampiona il segnale. */
export const FREQ_GRIGLIA = 60;
/** Battito ammesso: 40-180 al minuto. */
export const RR_MIN_S = 60 / 180;
export const RR_MAX_S = 60 / 40;
/** Un intervallo che si scosta più di così dalla mediana vicina è un artefatto (dito mosso, respiro). */
export const RR_SCARTO_MAX = 0.2;
/** Sotto questa quota di intervalli buoni la misura è scarsa. */
export const QUALITA_BUONA = 0.85;
export const QUALITA_MEDIA = 0.7;

/**
 * Il dito copre la fotocamera: immagine rossa, meno verde e meno blu. Con la torcia forte il rosso arriva a 255
 * e il verde sale parecchio (anche 150-180): la soglia resta larga.
 */
export function ditoSullaCamera(r: number, g: number, b: number): boolean {
  return r > 60 && r > 1.3 * g && r > 1.3 * b;
}

export type Canale = 'rosso' | 'verde' | 'blu';
export const CANALI: Canale[] = ['rosso', 'verde', 'blu'];

/** Quanto pulsa un canale: la deviazione standard del segnale pulito (livelli 0-255). */
export function ampiezzaSegnale(campioni: Campione[]): number {
  const { y } = ricampiona(campioni);
  if (y.length < FREQ_GRIGLIA * 3) return 0;
  const s = segnalePulito(y);
  const m = s.reduce((a, b) => a + b, 0) / s.length;
  return Math.sqrt(s.reduce((a, b) => a + (b - m) ** 2, 0) / s.length);
}

const quotaBuona = (r: RisultatoBattito) => (r.bpm == null ? -1 : r.rr.length / Math.max(1, r.rr.length + r.scartati));

/**
 * Il canale dove il battito si vede meglio. Con la torcia il rosso spesso si satura (255 fisso) e il battito
 * sta nel verde; senza torcia di solito sta nel rosso. Si analizzano tutti e si tiene quello con più intervalli buoni.
 */
export function migliorCanale(canali: Record<Canale, Campione[]>): { canale: Canale; risultato: RisultatoBattito; tutti: Record<Canale, RisultatoBattito>; ampiezze: Record<Canale, number> } {
  const tutti = {} as Record<Canale, RisultatoBattito>;
  const ampiezze = {} as Record<Canale, number>;
  for (const c of CANALI) { tutti[c] = analizzaBattito(canali[c] ?? []); ampiezze[c] = ampiezzaSegnale(canali[c] ?? []); }
  // Tra i colori con la quota di intervalli buoni vicina alla migliore vince quello che pulsa di più:
  // un colore quasi piatto può trovare il battito lo stesso, ma con i picchi spostati e la variabilità sbagliata.
  const migliore = Math.max(...CANALI.map((c) => quotaBuona(tutti[c])));
  const candidati = CANALI.filter((c) => quotaBuona(tutti[c]) >= 0 && quotaBuona(tutti[c]) >= migliore - 0.1);
  const canale = candidati.length ? candidati.reduce((a, c) => (ampiezze[c] > ampiezze[a] ? c : a)) : 'rosso';
  return { canale, risultato: tutti[canale], tutti, ampiezze };
}

function mediaMobile(x: number[], finestra: number): number[] {
  const n = x.length;
  const out = new Array<number>(n);
  const meta = Math.max(1, Math.floor(finestra / 2));
  const somma = new Array<number>(n + 1);
  somma[0] = 0;
  for (let i = 0; i < n; i++) somma[i + 1] = somma[i] + x[i];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - meta);
    const b = Math.min(n - 1, i + meta);
    out[i] = (somma[b + 1] - somma[a]) / (b - a + 1);
  }
  return out;
}

const mediana = (x: number[]) => {
  if (!x.length) return NaN;
  const s = [...x].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Ricampiona su una griglia uniforme (i fotogrammi del browser non arrivano a passo fisso). */
export function ricampiona(campioni: Campione[], freq = FREQ_GRIGLIA): { t0: number; dt: number; y: number[] } {
  const c = [...campioni].filter((x) => Number.isFinite(x.t) && Number.isFinite(x.v)).sort((a, b) => a.t - b.t);
  if (c.length < 2) return { t0: 0, dt: 1 / freq, y: [] };
  const t0 = c[0].t;
  const dt = 1 / freq;
  const n = Math.floor((c[c.length - 1].t - t0) / dt) + 1;
  const y: number[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + i * dt;
    while (j < c.length - 2 && c[j + 1].t < t) j++;
    const a = c[j], b = c[j + 1];
    const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
    y.push(a.v + Math.min(1, Math.max(0, f)) * (b.v - a.v));
  }
  return { t0, dt, y };
}

/** Il segnale pulito: invertito (il battito fa calare il rosso), senza deriva lenta, senza tremolio. */
export function segnalePulito(y: number[], freq = FREQ_GRIGLIA): number[] {
  const inv = y.map((v) => -v);
  const lento = mediaMobile(inv, Math.round(1.5 * freq));
  const alto = inv.map((v, i) => v - lento[i]);
  return mediaMobile(alto, Math.max(3, Math.round(0.12 * freq)));
}

/** I picchi del battito, in secondi dall'inizio, con l'affinamento parabolico tra un campione e l'altro. */
export function trovaPicchi(s: number[], freq = FREQ_GRIGLIA): number[] {
  const distanza = Math.round(RR_MIN_S * freq);
  const ampiezza = mediana(s.map(Math.abs)) || 0;
  const picchi: number[] = [];
  for (let i = 1; i < s.length - 1; i++) {
    if (s[i] <= 0 || s[i] < ampiezza * 0.5) continue;
    let massimo = true;
    for (let k = Math.max(0, i - distanza); k <= Math.min(s.length - 1, i + distanza); k++) {
      if (s[k] > s[i] || (s[k] === s[i] && k < i)) { massimo = false; break; }
    }
    if (!massimo) continue;
    const a = s[i - 1], b = s[i], c = s[i + 1];
    const den = a - 2 * b + c;
    const off = den === 0 ? 0 : (0.5 * (a - c)) / den;
    picchi.push((i + Math.max(-0.5, Math.min(0.5, off))) / freq);
  }
  return picchi;
}

/** Intervalli buoni: dentro 40-180 al minuto e vicini alla mediana dei vicini. */
export function intervalliBuoni(picchi: number[]): { rr: (number | null)[]; tenuti: number; scartati: number } {
  const grezzi = picchi.slice(1).map((p, i) => p - picchi[i]);
  const rr: (number | null)[] = grezzi.map((x) => (x >= RR_MIN_S && x <= RR_MAX_S ? x : null));
  // Un picco in più (dito mosso) spezza un intervallo vero in uno troppo corto e uno sbagliato: via anche i vicini
  grezzi.forEach((x, i) => {
    if (x < RR_MIN_S) {
      if (i > 0) rr[i - 1] = null;
      if (i + 1 < rr.length) rr[i + 1] = null;
    }
  });
  const validi = rr.filter((x): x is number => x != null);
  const med = mediana(validi);
  const finale = rr.map((x, i) => {
    if (x == null) return null;
    const vicini = rr.slice(Math.max(0, i - 3), i + 4).filter((v): v is number => v != null);
    const rif = vicini.length >= 3 ? mediana(vicini) : med;
    return Math.abs(x - rif) / rif <= RR_SCARTO_MAX ? x : null;
  });
  const tenuti = finale.filter((x) => x != null).length;
  return { rr: finale, tenuti, scartati: finale.length - tenuti };
}

/** L'analisi completa dei campioni. */
export function analizzaBattito(campioni: Campione[]): RisultatoBattito {
  const ordinati = [...campioni].sort((a, b) => a.t - b.t);
  const durata = ordinati.length > 1 ? ordinati[ordinati.length - 1].t - ordinati[0].t : 0;
  const fps = durata > 0 ? (ordinati.length - 1) / durata : 0;
  const vuoto: RisultatoBattito = { bpm: null, rmssd: null, sdnn: null, battiti: 0, rr: [], scartati: 0, qualita: 'scarsa', fps, durata };
  if (durata < 8 || fps < 10) return vuoto;

  const { y } = ricampiona(ordinati);
  const s = segnalePulito(y);
  const picchi = trovaPicchi(s);
  const { rr, tenuti, scartati } = intervalliBuoni(picchi);
  if (tenuti < 5) return { ...vuoto, battiti: picchi.length, scartati };

  const validi = rr.filter((x): x is number => x != null);
  const bpm = 60 / mediana(validi);
  const differenze: number[] = [];
  for (let i = 1; i < rr.length; i++) {
    const a = rr[i - 1], b = rr[i];
    if (a != null && b != null) differenze.push((b - a) * 1000);
  }
  const rmssd = differenze.length >= 4 ? Math.sqrt(differenze.reduce((s2, d) => s2 + d * d, 0) / differenze.length) : null;
  const media = validi.reduce((a, b) => a + b, 0) / validi.length;
  const sdnn = Math.sqrt(validi.reduce((a, b) => a + (b - media) ** 2, 0) / validi.length) * 1000;
  const quota = tenuti / Math.max(1, rr.length);
  const qualita: Qualita = quota >= QUALITA_BUONA ? 'buona' : quota >= QUALITA_MEDIA ? 'media' : 'scarsa';

  return {
    bpm: Math.round(bpm),
    rmssd: rmssd == null ? null : Math.round(rmssd),
    sdnn: Math.round(sdnn),
    battiti: picchi.length,
    rr: validi.map((x) => Math.round(x * 1000)),
    scartati,
    qualita,
    fps: Math.round(fps * 10) / 10,
    durata: Math.round(durata),
  };
}

// ─── Il battito nel check-in del mattino ─────────────────────────────────────

/** Una misura entra nel check-in solo con il battito trovato e la qualità almeno media. */
export function misuraDaSalvare(r: RisultatoBattito): { bpm: number; rmssd: number | null; qualita: Qualita } | null {
  if (r.bpm == null || r.qualita === 'scarsa') return null;
  return { bpm: r.bpm, rmssd: r.rmssd, qualita: r.qualita };
}

/** Misure del mattino che servono prima di dire qualcosa sull'andamento: i primi giorni costruiscono il suo solito. */
export const VARIABILITA_MISURE_MIN = 7;
/** Il "solito" è fatto dalle ultime misure, al massimo queste. */
export const VARIABILITA_MISURE_BASE = 14;
/** Oltre mezza deviazione standard dal suo solito (sul logaritmo, come nelle ricerche sugli atleti) è "sopra" o "sotto". */
export const VARIABILITA_SOGLIA_SD = 0.5;
/** Una banda minima, così con misure tutte uguali non basta un millisecondo per cambiare frase. */
export const VARIABILITA_BANDA_MIN = 0.05;

export type Andamento =
  | { stato: 'in_costruzione'; mancano: number }
  | { stato: 'sopra' | 'nella' | 'sotto'; solito: number };

/**
 * La variabilità di oggi contro il SUO solito (mai contro gli altri, mai un giudizio su un numero solo).
 * `precedenti` = le RMSSD dei mattini prima di oggi, dalla più vecchia alla più recente.
 */
export function andamentoVariabilita(oggi: number, precedenti: number[]): Andamento {
  const validi = precedenti.filter((x) => Number.isFinite(x) && x > 0);
  if (validi.length < VARIABILITA_MISURE_MIN) return { stato: 'in_costruzione', mancano: VARIABILITA_MISURE_MIN - validi.length };
  const base = validi.slice(-VARIABILITA_MISURE_BASE).map(Math.log);
  const media = base.reduce((a, b) => a + b, 0) / base.length;
  const sd = Math.sqrt(base.reduce((a, b) => a + (b - media) ** 2, 0) / base.length);
  const banda = Math.max(VARIABILITA_SOGLIA_SD * sd, VARIABILITA_BANDA_MIN);
  const solito = Math.round(Math.exp(media));
  const l = Math.log(Math.max(1, oggi));
  if (l > media + banda) return { stato: 'sopra', solito };
  if (l < media - banda) return { stato: 'sotto', solito };
  return { stato: 'nella', solito };
}

/**
 * Detto chiaro dove si misura il battito (Ste, 15/12: «non lo vorrei far diventare qualcosa che crea ansia…
 * è solo un esempio, non è una cosa medica, non sostituisce alcuna analisi e non fa diagnosi»).
 */
export const AVVISO_NON_MEDICO = 'Non è uno strumento medico: non fa diagnosi e non sostituisce nessun controllo. Se hai dubbi sul tuo cuore, parlane con un medico.';

/** La frase per il ragazzo: descrive, non diagnostica. */
export function fraseAndamento(a: Andamento): string {
  if (a.stato === 'in_costruzione') {
    return a.mancano === 1
      ? 'Ancora una misura e l\'app conosce il tuo solito.'
      : `Ancora ${a.mancano} misure al mattino e l'app conosce il tuo solito.`;
  }
  if (a.stato === 'sotto') return `Variabilità più bassa del tuo solito (${a.solito}). Succede dopo giorni pesanti o dopo poco sonno: ascolta come ti senti. Conta se resta così per più giorni, non un giorno solo.`;
  if (a.stato === 'sopra') return `Variabilità più alta del tuo solito (${a.solito}).`;
  return `Variabilità nel tuo solito (${a.solito}).`;
}

// ─── Mattino e sera, sempre alla stessa ora (15/12) ──────────────────────────
// Ste, 15/12: «non abbiamo tutto per usarlo: dovremmo fare in modo che gli utenti lo facciano allo stesso orario
// ogni mattina (e se vogliono anche alla sera), quando si mette quanto dormito». La variabilità cambia con l'ora del
// giorno: il confronto vale tra mattine misurate più o meno alla stessa ora. Si salva l'ora della misura, la sera
// sta in colonne sue (migration 045) e non entra nel confronto del mattino.

/** Dalle 13 (ora italiana) la misura è quella della sera. */
export const ORA_SERA_DA = 13;
/** Quante mattine con l'ora servono per dire «di solito verso le…». */
export const ORARIO_MISURE_MIN = 5;
/** Su quante mattine (le più recenti) si calcola l'orario solito. */
export const ORARIO_MISURE_BASE = 14;
/** Oltre questo scarto dall'orario solito (minuti) la mattina non entra nel confronto e la frase lo dice. */
export const ORARIO_SCARTO_MIN = 90;

export type Momento = 'mattino' | 'sera';

const ORA_MINUTI = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Rome' });

/** Minuti dalla mezzanotte, in ora italiana. */
export function minutiItalia(d: Date): number {
  const parti = ORA_MINUTI.formatToParts(d);
  const h = Number(parti.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parti.find((p) => p.type === 'minute')?.value ?? 0);
  return (h % 24) * 60 + m;
}

export function momentoDi(d: Date): Momento {
  return minutiItalia(d) < ORA_SERA_DA * 60 ? 'mattino' : 'sera';
}

/** "7:30" */
export function oraTesto(minuti: number): string {
  const m = Math.round(minuti) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

/** L'orario solito: la mediana delle ultime mattine con l'ora (null sotto `ORARIO_MISURE_MIN`). */
export function orarioSolito(minuti: number[]): number | null {
  const v = minuti.filter((x) => Number.isFinite(x)).slice(-ORARIO_MISURE_BASE);
  if (v.length < ORARIO_MISURE_MIN) return null;
  const s = [...v].sort((a, b) => a - b);
  const k = Math.floor(s.length / 2);
  return Math.round(s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2);
}

export function fuoriOrario(minuti: number, solito: number): boolean {
  return Math.abs(minuti - solito) > ORARIO_SCARTO_MIN;
}

/** Una misura salvata: `minuti` = l'ora in cui è stata presa (null per quelle di prima della migration 045). */
export interface MisuraDelGiorno { date: string; bpm: number; rmssd: number | null; minuti: number | null }

/**
 * La frase sotto una misura: l'andamento contro il SUO solito, misurato alla stessa ora. Le misure dei giorni prima
 * lontane dall'orario solito non entrano nella base; se è lontana quella di oggi, la frase lo dice.
 */
export function fraseMisura(m: MisuraDelGiorno, storico: MisuraDelGiorno[]): string | null {
  if (m.rmssd == null) return null;
  const prima = storico.filter((x) => x.date < m.date);
  const solito = orarioSolito(prima.map((x) => x.minuti).filter((x): x is number => x != null));
  const base = prima
    .filter((x) => x.rmssd != null && (solito == null || x.minuti == null || !fuoriOrario(x.minuti, solito)))
    .map((x) => x.rmssd as number);
  let frase = fraseAndamento(andamentoVariabilita(m.rmssd, base));
  if (solito != null && m.minuti != null && fuoriOrario(m.minuti, solito)) {
    frase += ` Misurata alle ${oraTesto(m.minuti)}, di solito verso le ${oraTesto(solito)}: oggi il confronto vale meno.`;
  }
  return frase;
}

/** L'orario solito di uno storico (per «di solito misuri verso le…»). */
export function orarioSolitoDi(storico: MisuraDelGiorno[]): number | null {
  return orarioSolito(storico.map((x) => x.minuti).filter((x): x is number => x != null));
}

/** Una riga di `daily_checkin` con le colonne del battito (mattino e sera, migration 044 e 045). */
export interface RigaBattito {
  date: string;
  battito_bpm?: number | null; battito_rmssd?: number | null; battito_qualita?: string | null; battito_ora?: string | null;
  battito_sera_bpm?: number | null; battito_sera_rmssd?: number | null; battito_sera_qualita?: string | null; battito_sera_ora?: string | null;
}

/** Le righe dello storico → le misure del mattino o della sera (le misure scarse non contano). */
export function misureDaRighe(righe: RigaBattito[], momento: Momento = 'mattino'): MisuraDelGiorno[] {
  const sera = momento === 'sera';
  return righe.flatMap((c) => {
    const bpm = sera ? c.battito_sera_bpm : c.battito_bpm;
    const rmssd = sera ? c.battito_sera_rmssd : c.battito_rmssd;
    const qualita = sera ? c.battito_sera_qualita : c.battito_qualita;
    const ora = sera ? c.battito_sera_ora : c.battito_ora;
    if (typeof bpm !== 'number' || qualita === 'scarsa') return [];
    return [{ date: c.date, bpm, rmssd: typeof rmssd === 'number' ? rmssd : null, minuti: ora ? minutiItalia(new Date(ora)) : null }];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

// ─── L'andamento dei mattini, per il Coach e per il Corpo (15/12) ────────────
// Ste, 15/12: «la hrv è anche un indice per la fatica… dovremmo usarlo per quello». Per ora solo da leggere:
// il Coach la sa e il Corpo la mostra nel recupero. Il piano non cambia (Ste: «il cambio del piano vediamo dopo»).

/** Oltre questi giorni dall'ultima misura del mattino l'andamento non è più «di adesso» e non si dice. */
export const MATTINI_RECENTI_GIORNI = 3;

export interface AndamentoMattini {
  /** Il giorno dell'ultima misura del mattino */
  ultima: string;
  /** Com'era l'ultima contro il suo solito */
  stato: Andamento['stato'];
  /** Misure che mancano per conoscere il suo solito (solo `in_costruzione`) */
  mancano: number;
  /** Le ultime mattine misurate di fila (all'orario solito) sotto il suo solito, contando dall'ultima */
  sottoDiFila: number;
  /** L'ultima è lontana dall'orario solito: il confronto vale meno */
  fuoriOrario: boolean;
}

const giorniTra = (da: string, a: string) => Math.round((Date.parse(a) - Date.parse(da)) / 86400000);

/**
 * L'andamento della variabilità del mattino: ogni mattina contro le mattine prima, con la stessa regola della frase
 * sotto la misura (`fraseMisura`: il suo solito, alla stessa ora). Null senza una misura negli ultimi
 * `MATTINI_RECENTI_GIORNI` giorni. `storico` = le misure del mattino (`misureDaRighe`), `oggi` = AAAA-MM-GG.
 */
export function andamentoMattini(storico: MisuraDelGiorno[], oggi: string): AndamentoMattini | null {
  const misure = storico.filter((m) => m.rmssd != null && m.date <= oggi).sort((a, b) => a.date.localeCompare(b.date));
  if (!misure.length) return null;
  const ultima = misure[misure.length - 1];
  if (giorniTra(ultima.date, oggi) > MATTINI_RECENTI_GIORNI) return null;
  const valuta = (m: MisuraDelGiorno) => {
    const prima = misure.filter((x) => x.date < m.date);
    const solito = orarioSolito(prima.map((x) => x.minuti).filter((x): x is number => x != null));
    const base = prima
      .filter((x) => solito == null || x.minuti == null || !fuoriOrario(x.minuti, solito))
      .map((x) => x.rmssd as number);
    const fuori = solito != null && m.minuti != null && fuoriOrario(m.minuti, solito);
    return { a: andamentoVariabilita(m.rmssd as number, base), fuori };
  };
  const { a, fuori } = valuta(ultima);
  let sottoDiFila = 0;
  for (let i = misure.length - 1; i >= 0; i--) {
    const v = valuta(misure[i]);
    if (v.fuori) continue; // una mattina fuori orario non spezza e non allunga la fila
    if (v.a.stato !== 'sotto') break;
    sottoDiFila++;
  }
  return { ultima: ultima.date, stato: a.stato, mancano: a.stato === 'in_costruzione' ? a.mancano : 0, sottoDiFila, fuoriOrario: fuori };
}

/** Da quante mattine di fila sotto il solito vale la pena parlarne (un giorno solo non dice niente). */
export const SOTTO_DI_FILA_MIN = 2;

/** La riga per il recupero del Corpo: descrive l'andamento, non giudica un numero. Null se non c'è niente di recente. */
export function fraseMattiniCorpo(a: AndamentoMattini | null): string | null {
  if (!a) return null;
  const fuori = a.fuoriOrario ? ' L\'ultima l\'hai misurata lontano dal tuo orario solito: vale meno.' : '';
  if (a.stato === 'in_costruzione') {
    return `Variabilità del battito al mattino: ancora ${a.mancano === 1 ? 'una misura' : `${a.mancano} misure`} e l'app conosce il tuo solito.`;
  }
  if (a.sottoDiFila >= SOTTO_DI_FILA_MIN) {
    return `Variabilità del battito al mattino sotto il tuo solito da ${a.sottoDiFila} mattine. Succede dopo giorni pesanti o dopo poco sonno: ascolta come ti senti e dormi bene.${fuori}`;
  }
  if (a.stato === 'sotto') return `Variabilità del battito al mattino sotto il tuo solito, per ora un giorno solo: conta se resta così per più giorni.${fuori}`;
  if (a.stato === 'sopra') return `Variabilità del battito al mattino sopra il tuo solito.${fuori}`;
  return `Variabilità del battito al mattino nel tuo solito.${fuori}`;
}

/**
 * Il blocco per il Coach: l'andamento in parole, senza numeri, con come usarlo. Null se non misura il battito
 * o l'ultima misura è vecchia.
 */
export function battitoPerCoach(a: AndamentoMattini | null): string | null {
  if (!a) return null;
  let riga: string;
  if (a.stato === 'in_costruzione') riga = 'sta ancora costruendo il suo solito (pochi mattini misurati): niente da dire per ora';
  else if (a.sottoDiFila >= SOTTO_DI_FILA_MIN) riga = `sotto il suo solito da ${a.sottoDiFila} mattine di fila`;
  else if (a.stato === 'sotto') riga = 'sotto il suo solito, ma un giorno solo (non vuol dire niente da solo)';
  else if (a.stato === 'sopra') riga = 'sopra il suo solito';
  else riga = 'nel suo solito';
  if (a.fuoriOrario && a.stato !== 'in_costruzione') riga += ' (l\'ultima misurata lontano dal suo orario solito: vale meno)';
  return `\n## Variabilità del battito al mattino\nMisura con il dito sulla fotocamera, ultima il ${a.ultima}: ${riga}.\n`
    + 'Come usarla: è un indizio di fatica e recupero, non una diagnosi e non uno strumento medico. Non citare numeri, '
    + 'non allarmarlo, non tirarla fuori tu se non serve. Se è sotto il solito da più mattine e lui parla di stanchezza, '
    + 'sonno o giornate pesanti, collegala con calma: chiedi come dorme e come si sente. Mai consigli medici.\n';
}

// ─── Il battito che scende dopo lo sforzo (prova del recupero, 13/12) ───────

export interface PuntoBattito { t: number; bpm: number }

/**
 * Il battito nel tempo: a ogni `passo` secondi la mediana degli intervalli buoni entro `mezzaFinestra` secondi.
 * Serve quando il battito cambia (dopo uno sforzo), dove il battito medio di tutta la misura non dice niente.
 * `t` in secondi dall'inizio dei campioni.
 */
export function battitoNelTempo(campioni: Campione[], passo = 5, mezzaFinestra = 3): PuntoBattito[] {
  const ordinati = [...campioni].sort((a, b) => a.t - b.t);
  if (ordinati.length < 2) return [];
  const { y } = ricampiona(ordinati);
  const picchi = trovaPicchi(segnalePulito(y));
  const { rr } = intervalliBuoni(picchi);
  const battiti = rr.map((x, i) => (x == null ? null : { t: picchi[i + 1], rr: x })).filter((x): x is { t: number; rr: number } => x != null);
  if (!battiti.length) return [];
  const fine = picchi[picchi.length - 1];
  const punti: PuntoBattito[] = [];
  for (let t = mezzaFinestra; t <= fine + 1e-9; t += passo) {
    const vicini = battiti.filter((b) => Math.abs(b.t - t) <= mezzaFinestra).map((b) => b.rr);
    if (vicini.length >= 2) punti.push({ t: Math.round(t), bpm: Math.round(60 / mediana(vicini)) });
  }
  return punti;
}

/** Oltre così (secondi) tra due punti non si interpola: manca un pezzo di misura */
export const INTERPOLA_MAX_S = 12;

/**
 * Il battito al secondo `t`: il punto se c'è (entro 1 s), altrimenti la linea tra i due vicini se non sono troppo
 * lontani. Un punto può mancare quando in quei secondi ci sono pochi intervalli puliti (la mano che trema).
 */
export function battitoA(punti: PuntoBattito[], t: number): number | null {
  const esatto = punti.find((p) => Math.abs(p.t - t) <= 1);
  if (esatto) return esatto.bpm;
  const prima = [...punti].reverse().find((p) => p.t < t), dopo = punti.find((p) => p.t > t);
  if (!prima || !dopo || dopo.t - prima.t > INTERPOLA_MAX_S) return null;
  return Math.round(prima.bpm + ((t - prima.t) / (dopo.t - prima.t)) * (dopo.bpm - prima.bpm));
}

export interface Recupero { primo: PuntoBattito; a30: number | null; a60: number | null; calo30: number | null; calo60: number | null }

/** Quanto scende il battito: dal primo valore misurato a 30 e 60 secondi dopo (con `battitoA`). */
export function recuperoBattito(punti: PuntoBattito[]): Recupero | null {
  if (!punti.length) return null;
  const primo = punti[0];
  const a30 = battitoA(punti, primo.t + 30), a60 = battitoA(punti, primo.t + 60);
  return { primo, a30, a60, calo30: a30 == null ? null : primo.bpm - a30, calo60: a60 == null ? null : primo.bpm - a60 };
}

/** I punti con il tempo contato da un altro momento (es. dalla fine dello sforzo, `spostamento` secondi prima) */
export const spostaPunti = (punti: PuntoBattito[], spostamento: number): PuntoBattito[] => punti.map((p) => ({ ...p, t: p.t + spostamento }));
