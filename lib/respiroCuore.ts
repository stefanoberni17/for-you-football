/**
 * «Respiro e cuore» (15/12, Ste: «facciamo solo 1 per ora; mettiamo come esempio che controllando respiro e
 * pensieri si controlla anche il battito in maniera indiretta»).
 *
 * Il dito sulla fotocamera dietro (la stessa misura del check-in, `lib/battito.ts`), gli occhi sullo schermo:
 * due misure che si fanno anche separate, in qualunque ordine (Ste, 15/12: «li terrei staccati i 2 tipi di respiro…
 * che si possono anche fare separati»): un minuto di respiro normale e un minuto e mezzo con il respiro del Reset (naso 4", bocca 6", 6 respiri al minuto). Alla fine il confronto: battito e variabilità nelle due misure e l'onda del battito, che inspirando
 * sale ed espirando scende (aritmia sinusale respiratoria: normale e sana) e con il respiro lento diventa grande.
 * È l'effetto più solido sul respiro lento (Lehrer e Gevirtz 2014; Laborde 2022): quasi tutti lo vedono.
 *
 * Modulo puro: la pagina (`app/esperimenti/respiro-cuore`) gli passa i campioni della misura.
 * Niente si salva: è un esperimento, non un dato del mattino (il respiro guidato gonfia la variabilità).
 */

import { analizzaBattito, intervalliBuoni, ricampiona, segnalePulito, trovaPicchi, type Campione, type RisultatoBattito } from './battito';

/** La prima misura: respiro normale. */
export const NORMALE_S = 60;
/** La seconda misura, partita a parte: il respiro del Reset. */
export const GUIDATO_S = 90;
export const INSPIRO_S = 4;
export const ESPIRO_S = 6;
export const RESPIRO_S = INSPIRO_S + ESPIRO_S;
/** I primi secondi del respiro guidato non contano nei numeri: il corpo ci si sta mettendo. */
export const ENTRATA_S = 10;
/** Sotto così (battiti al minuto) l'onda del respiro non si racconta: è rumore della misura. */
export const ONDA_MIN = 3;

export type Tratto = 'normale' | 'guidato';
export type Fase = 'assestamento' | 'normale' | 'inspira' | 'espira' | 'fine';

export interface StatoGuida {
  fase: Fase;
  /** Secondi che mancano: alla fine della misura (normale) o della fase (inspira/espira, assestamento) */
  restano: number;
  /** 0-1 dentro l'inspiro o l'espiro, per il cerchio */
  progresso: number;
}

/**
 * Dove siamo al secondo `t` dall'inizio di una delle due misure (con i secondi di assestamento della fotocamera).
 * Le due misure partono a parte: nel respiro guidato il primo inspiro è al primo secondo che conta.
 */
export function faseGuida(t: number, assestamento: number, tratto: Tratto): StatoGuida {
  const durata = tratto === 'normale' ? NORMALE_S : GUIDATO_S;
  if (t < assestamento) return { fase: 'assestamento', restano: Math.ceil(assestamento - t), progresso: 0 };
  if (t >= assestamento + durata) return { fase: 'fine', restano: 0, progresso: 1 };
  if (tratto === 'normale') return { fase: 'normale', restano: Math.ceil(assestamento + durata - t), progresso: 0 };
  const nel = (t - assestamento) % RESPIRO_S;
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
  /** Battito per battito di ciascuna misura, con `t` dai secondi che contano (0 = inizio del respiro normale / del 4-6) */
  punti: { normale: PuntoIstante[]; guidato: PuntoIstante[] };
  /** Escursione del battito in un respiro: con il respiro normale e con il 4-6 */
  onda: { normale: number | null; guidato: number | null };
  /** Abbastanza pulito per un confronto */
  confrontabile: boolean;
}

const tra = (campioni: Campione[], da: number, a: number) => campioni.filter((c) => c.t >= da && c.t < a);
const daZero = (punti: PuntoIstante[], da: number) => punti.map((p) => ({ t: Math.round((p.t - da) * 100) / 100, bpm: p.bpm }));

export const misuraBuona = (r: RisultatoBattito) => r.bpm != null && r.rmssd != null && r.qualita !== 'scarsa';

/** Una misura da sola: si possono fare anche separate, in qualunque ordine. */
export interface MisuraTratto {
  tratto: Tratto;
  battito: RisultatoBattito;
  /** Battito per battito, `t` dal primo secondo che conta */
  punti: PuntoIstante[];
  /** Escursione del battito in un respiro */
  onda: number | null;
  buona: boolean;
}

/** `assestamento` = i secondi iniziali che non contano; nel 4-6 non contano neanche i primi 10" (ci si sta mettendo). */
export function analizzaTratto(campioni: Campione[], assestamento: number, tratto: Tratto): MisuraTratto {
  const durata = tratto === 'normale' ? NORMALE_S : GUIDATO_S;
  const entrata = tratto === 'guidato' ? ENTRATA_S : 0;
  const battito = analizzaBattito(tra(campioni, assestamento + entrata, assestamento + durata));
  const punti = daZero(battitiIstantanei(tra(campioni, assestamento, assestamento + durata)), assestamento);
  return { tratto, battito, punti, onda: ondaBattito(punti, entrata, durata), buona: misuraBuona(battito) };
}

/** Il confronto tra le due misure. */
export function confronta(n: MisuraTratto, g: MisuraTratto): RisultatoRespiroCuore {
  return {
    normale: n.battito, guidato: g.battito,
    punti: { normale: n.punti, guidato: g.punti },
    onda: { normale: n.onda, guidato: g.onda },
    confrontabile: n.buona && g.buona,
  };
}

/** Le due misure dai campioni (la stessa cosa di `confronta` su `analizzaTratto`). */
export function analizzaRespiroCuore(normaleC: Campione[], guidatoC: Campione[], assestamento: number): RisultatoRespiroCuore {
  return confronta(analizzaTratto(normaleC, assestamento, 'normale'), analizzaTratto(guidatoC, assestamento, 'guidato'));
}

/** Le frasi di una misura da sola. */
export function frasiTratto(m: MisuraTratto): { titolo: string; righe: string[] } {
  if (!m.buona) {
    return {
      titolo: 'Il segnale non era abbastanza pulito',
      righe: ['Riprova con il dito appoggiato senza premere e la mano ferma, magari con il gomito sul tavolo.'],
    };
  }
  const onda = m.onda != null && m.onda >= ONDA_MIN ? m.onda : null;
  if (m.tratto === 'normale') {
    return {
      titolo: 'Respiro normale',
      righe: [onda != null
        ? `Il battito saliva e scendeva di ${onda} a ogni respiro.`
        : 'Da un respiro all\'altro il battito restava quasi fermo.'],
    };
  }
  return {
    titolo: 'Respiro del Reset, 4-6',
    righe: [onda != null
      ? `Il battito saliva e scendeva di ${onda} a ogni respiro: inspirando il cuore accelera, espirando rallenta.`
      : 'Questa volta il battito non seguiva molto il respiro: succede se il ritmo non veniva comodo o se il dito si è mosso.'],
  };
}

/** Le frasi del risultato: dicono quello che si è visto, senza giudizi sulla persona. */
export function frasiRisultato(r: RisultatoRespiroCuore): { titolo: string; righe: string[] } {
  if (!r.confrontabile) {
    return {
      titolo: 'Il segnale non era abbastanza pulito',
      righe: ['Per confrontare i due respiri servono tutte e due le misure pulite. Riprova con il dito appoggiato senza premere e la mano ferma, magari con il gomito sul tavolo.'],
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
  const bN = r.normale.bpm as number, bG = r.guidato.bpm as number;
  if (Math.abs(bG - bN) >= 3) {
    righe.push(`Il battito medio è un po' diverso (${bN} e ${bG}): succede, non è questo il punto. Conta quanto il battito segue il respiro.`);
  }
  if (rG >= rN * 1.5) {
    const volte = rG / rN;
    righe.push(volte >= 2 && rN >= 10 ? `La variabilità è più che raddoppiata (da ${rN} a ${rG}).` : `La variabilità è salita da ${rN} a ${rG}.`);
    return { titolo: 'Il respiro ha mosso il cuore', righe };
  }
  if (rG > rN) {
    righe.push(`La variabilità è salita da ${rN} a ${rG}.`);
    return { titolo: 'Il respiro ha mosso il cuore', righe };
  }
  righe.push(`Questa volta la variabilità non è salita (${rN} prima, ${rG} con il 4-6). Succede se il respiro guidato non veniva comodo o se il dito si è mosso: riprova un'altra volta, con calma.`);
  return { titolo: 'Questa volta la differenza è piccola', righe };
}
