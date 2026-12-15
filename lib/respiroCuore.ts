/**
 * «Respiro e cuore» (15/12, Ste: «facciamo solo 1 per ora; mettiamo come esempio che controllando respiro e
 * pensieri si controlla anche il battito in maniera indiretta»).
 *
 * Il dito sulla fotocamera dietro (la stessa misura del check-in, `lib/battito.ts`), gli occhi sullo schermo:
 * un minuto di respiro normale, poi un minuto e mezzo con il respiro del Reset (naso 4", bocca 6", 6 respiri
 * al minuto). Alla fine il confronto: battito e variabilità nei due tratti e l'onda del battito, che inspirando
 * sale ed espirando scende (aritmia sinusale respiratoria: normale e sana) e con il respiro lento diventa grande.
 * È l'effetto più solido sul respiro lento (Lehrer e Gevirtz 2014; Laborde 2022): quasi tutti lo vedono.
 *
 * Modulo puro: la pagina (`app/esperimenti/respiro-cuore`) gli passa i campioni della misura.
 * Niente si salva: è un esperimento, non un dato del mattino (il respiro guidato gonfia la variabilità).
 */

import { analizzaBattito, intervalliBuoni, ricampiona, segnalePulito, trovaPicchi, type Campione, type RisultatoBattito } from './battito';

/** Il primo tratto: respiro normale. */
export const NORMALE_S = 60;
/** Il secondo tratto: il respiro del Reset. */
export const GUIDATO_S = 90;
export const INSPIRO_S = 4;
export const ESPIRO_S = 6;
export const RESPIRO_S = INSPIRO_S + ESPIRO_S;
/** I primi secondi del respiro guidato non contano nei numeri: il corpo ci si sta mettendo. */
export const ENTRATA_S = 10;
/** Prima del cambio la pagina avvisa. */
export const AVVISO_S = 5;
/** Sotto così (battiti al minuto) l'onda del respiro non si racconta: è rumore della misura. */
export const ONDA_MIN = 3;
/** Durata della misura (senza l'assestamento della fotocamera). */
export const DURATA_S = NORMALE_S + GUIDATO_S;

export type Fase = 'assestamento' | 'normale' | 'avviso' | 'inspira' | 'espira' | 'fine';

export interface StatoGuida {
  fase: Fase;
  /** Secondi che mancano alla fine della fase (inspira/espira) o al cambio (normale/avviso) */
  restano: number;
  /** 0-1 dentro l'inspiro o l'espiro, per il cerchio */
  progresso: number;
}

/** Dove siamo al secondo `t` dall'inizio della misura (con i secondi di assestamento della fotocamera). */
export function faseGuida(t: number, assestamento: number): StatoGuida {
  const inizioGuidato = assestamento + NORMALE_S;
  if (t < assestamento) return { fase: 'assestamento', restano: Math.ceil(assestamento - t), progresso: 0 };
  if (t < inizioGuidato - AVVISO_S) return { fase: 'normale', restano: Math.ceil(inizioGuidato - t), progresso: 0 };
  if (t < inizioGuidato) return { fase: 'avviso', restano: Math.ceil(inizioGuidato - t), progresso: 0 };
  if (t >= inizioGuidato + GUIDATO_S) return { fase: 'fine', restano: 0, progresso: 1 };
  const nel = (t - inizioGuidato) % RESPIRO_S;
  return nel < INSPIRO_S
    ? { fase: 'inspira', restano: Math.ceil(INSPIRO_S - nel), progresso: nel / INSPIRO_S }
    : { fase: 'espira', restano: Math.ceil(RESPIRO_S - nel), progresso: (nel - INSPIRO_S) / ESPIRO_S };
}

export interface PuntoIstante { t: number; bpm: number }

/**
 * Il battito battito per battito: per ogni intervallo buono il battito al minuto, al tempo del battito che lo chiude.
 * `t` in secondi come i campioni.
 */
export function battitiIstantanei(campioni: Campione[]): PuntoIstante[] {
  const ordinati = [...campioni].sort((a, b) => a.t - b.t);
  if (ordinati.length < 20) return [];
  const { t0, y } = ricampiona(ordinati);
  const picchi = trovaPicchi(segnalePulito(y));
  const { rr } = intervalliBuoni(picchi);
  return rr
    .map((x, i) => (x == null ? null : { t: Math.round((t0 + picchi[i + 1]) * 100) / 100, bpm: Math.round((60 / x) * 10) / 10 }))
    .filter((p): p is PuntoIstante => p != null);
}

const mediana = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Quanto sale e scende il battito in finestre di un respiro (10"): la mediana di massimo meno minimo. */
export function ondaBattito(punti: PuntoIstante[], da: number, a: number): number | null {
  const escursioni: number[] = [];
  for (let s = da; s + RESPIRO_S <= a + 1e-9; s += RESPIRO_S) {
    const dentro = punti.filter((p) => p.t >= s && p.t < s + RESPIRO_S).map((p) => p.bpm);
    if (dentro.length >= 5) escursioni.push(Math.max(...dentro) - Math.min(...dentro));
  }
  if (escursioni.length < 3) return null;
  const m = mediana(escursioni);
  return m == null ? null : Math.round(m);
}

export interface RisultatoRespiroCuore {
  normale: RisultatoBattito;
  guidato: RisultatoBattito;
  /** Battito per battito su tutta la misura, per il grafico */
  punti: PuntoIstante[];
  /** Escursione del battito in un respiro: con il respiro normale e con il 4-6 */
  onda: { normale: number | null; guidato: number | null };
  /** Dove comincia il respiro guidato, sullo stesso asse dei punti */
  inizioGuidato: number;
  /** Abbastanza pulito per un confronto */
  confrontabile: boolean;
}

/** Il confronto: i campioni di tutta la misura, `assestamento` = i secondi iniziali che non contano. */
export function analizzaRespiroCuore(campioni: Campione[], assestamento: number): RisultatoRespiroCuore {
  const inizioGuidato = assestamento + NORMALE_S;
  const tra = (da: number, a: number) => campioni.filter((c) => c.t >= da && c.t < a);
  const normale = analizzaBattito(tra(assestamento, inizioGuidato));
  const guidato = analizzaBattito(tra(inizioGuidato + ENTRATA_S, inizioGuidato + GUIDATO_S));
  const punti = battitiIstantanei(tra(assestamento, inizioGuidato + GUIDATO_S));
  const onda = {
    normale: ondaBattito(punti, assestamento, inizioGuidato),
    guidato: ondaBattito(punti, inizioGuidato + ENTRATA_S, inizioGuidato + GUIDATO_S),
  };
  const buona = (r: RisultatoBattito) => r.bpm != null && r.rmssd != null && r.qualita !== 'scarsa';
  return { normale, guidato, punti, onda, inizioGuidato, confrontabile: buona(normale) && buona(guidato) };
}

/** Le frasi del risultato: dicono quello che si è visto, senza giudizi sulla persona. */
export function frasiRisultato(r: RisultatoRespiroCuore): { titolo: string; righe: string[] } {
  if (!r.confrontabile) {
    return {
      titolo: 'Il segnale non era abbastanza pulito',
      righe: ['Per confrontare i due respiri servono tutti e due i tratti puliti. Riprova con il dito appoggiato senza premere e la mano ferma, magari con il gomito sul tavolo.'],
    };
  }
  const rN = r.normale.rmssd as number, rG = r.guidato.rmssd as number;
  const oN = r.onda.normale, oG = r.onda.guidato;
  const righe: string[] = [];
  if (oN != null && oG != null && oG >= ONDA_MIN && oG > oN) {
    righe.push(`Con il respiro normale il battito saliva e scendeva di ${oN} a ogni respiro. Con il 4-6 di ${oG}: inspirando il cuore accelera, espirando rallenta.`);
  } else if (oG != null && oG >= ONDA_MIN) {
    righe.push(`Con il 4-6 il battito saliva e scendeva di ${oG} a ogni respiro: inspirando accelera, espirando rallenta.`);
  }
  if (rG >= rN * 1.5) {
    const volte = rG / rN;
    righe.push(volte >= 2 ? `La variabilità è più che raddoppiata (da ${rN} a ${rG}).` : `La variabilità è salita da ${rN} a ${rG}.`);
    return { titolo: 'Il respiro ha mosso il cuore', righe };
  }
  if (rG > rN) {
    righe.push(`La variabilità è salita da ${rN} a ${rG}.`);
    return { titolo: 'Il respiro ha mosso il cuore', righe };
  }
  righe.push(`Questa volta la variabilità non è salita (${rN} prima, ${rG} con il 4-6). Succede se il respiro guidato non veniva comodo o se il dito si è mosso: riprova un'altra volta, con calma.`);
  return { titolo: 'Questa volta la differenza è piccola', righe };
}
