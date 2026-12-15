/**
 * Il pogo dal video: rigidità ed elasticità (14/12, Ste: «pogo farei anche elasticità, quindi non solo stiffness»).
 *
 * Dai saltelli che `analizzaTest('pogo')` ha già trovato (tempo a terra e in volo di ognuno):
 * - **rigidità**: quanto la gamba fa da molla dura. Metodo di Dalleau (2004), dai soli tempi: k = M·π·(tv + tc) /
 *   (tc²·((tv + tc)/π − tc/4)), in kN/m; senza il peso del setup si dice per kg;
 * - **elasticità**: quanto torna su per ogni frazione di secondo a terra (RSI = altezza / contatto) e quanti contatti
 *   stanno sotto i 250 millesimi, il confine del «ciclo stiramento-accorciamento veloce» (Southey 2024);
 * - **tenuta**: l'elasticità degli ultimi tre saltelli contro i tre migliori di fila (15/12: contro i primi tre usciva
 *   «sale del 50 %», perché nei primi saltelli si prende il ritmo);
 * - **chi fa la molla** (solo di lato): quanto piega il ginocchio nel contatto. Poco = la caviglia, tanto = le ginocchia.
 *
 * Modulo puro. Servono i tempi giusti: a 30 fotogrammi al secondo un contatto è 4-5 fotogrammi.
 */
import type { Salto } from './analisiSalti';

/** Il confine del ciclo stiramento-accorciamento veloce (secondi) */
export const CONTATTO_VELOCE_S = 0.25;
/** Per la tenuta servono almeno così tanti contatti */
export const TENUTA_CONTATTI_MIN = 6;

export interface ElasticitaPogo {
  contatti: number;
  contattoMedio: number | null;
  voloMedio: number | null;
  /** RSI medio (altezza / contatto, m/s) */
  rsiMedio: number | null;
  /** % dei contatti sotto 250 ms */
  veloci: number | null;
  /** rigidità in kN/m (con il peso), o per kg di peso (kN/m/kg) */
  rigidita: number | null;
  rigiditaPerKg: number | null;
  /** gli ultimi tre saltelli in % dei tre migliori di fila (100 = tiene fino in fondo) */
  tenuta: number | null;
  /** piega media del ginocchio nel contatto (gradi, 0 = disteso), solo di lato */
  ginocchio: number | null;
}

const media = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);

/** Rigidità verticale di Dalleau, in N/m per kg di massa */
export function rigiditaDalleau(contatto: number, volo: number): number {
  const s = contatto + volo;
  const den = contatto * contatto * (s / Math.PI - contatto / 4);
  return den > 0 ? (Math.PI * s) / den : NaN;
}

export function elasticitaPogo(salti: Salto[], opzioni: { pesoKg?: number | null; piegheGinocchio?: number[] } = {}): ElasticitaPogo {
  const c = salti.filter((x) => x.contatto != null && x.contatto > 0) as (Salto & { contatto: number; rsi: number })[];
  const r2 = (x: number | null) => (x == null ? null : Math.round(x * 100) / 100);
  const k = media(c.map((x) => rigiditaDalleau(x.contatto, x.volo)).filter(Number.isFinite));
  const rsi = c.map((x) => x.rsi).filter((x) => x != null);
  let tenuta: number | null = null;
  if (rsi.length >= TENUTA_CONTATTI_MIN) {
    let meglio = 0;
    for (let i = 0; i + 3 <= rsi.length; i++) meglio = Math.max(meglio, media(rsi.slice(i, i + 3)) as number);
    const ultimi = media(rsi.slice(-3)) as number;
    tenuta = meglio > 0 ? Math.min(100, Math.round((ultimi / meglio) * 100)) : null;
  }
  const g = opzioni.piegheGinocchio?.filter(Number.isFinite) ?? [];
  return {
    contatti: c.length,
    contattoMedio: r2(media(c.map((x) => x.contatto))),
    voloMedio: r2(media(c.map((x) => x.volo))),
    rsiMedio: r2(media(rsi)),
    veloci: c.length ? Math.round((c.filter((x) => x.contatto < CONTATTO_VELOCE_S).length / c.length) * 100) : null,
    rigidita: k != null && opzioni.pesoKg ? Math.round((k * opzioni.pesoKg) / 100) / 10 : null,
    rigiditaPerKg: k != null ? Math.round(k / 10) / 100 : null,
    tenuta,
    ginocchio: g.length ? Math.round(media(g) as number) : null,
  };
}

/** I numeri con la virgola, come nel resto della pagina */
const n = (x: number | null | undefined, d: number) => (x == null ? '–' : x.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d }));

export function righePogo(e: ElasticitaPogo): string[] {
  if (!e.contatti) return [];
  const righe = [
    `Elasticità: RSI medio ${n(e.rsiMedio, 2)} su ${e.contatti} contatti, ${e.veloci ?? 0} % sotto i 250 millesimi`,
    `Tempo a terra medio ${n(e.contattoMedio, 2)} s, in volo ${n(e.voloMedio, 2)} s`,
    e.rigidita != null ? `Rigidità: ${n(e.rigidita, 1)} kN/m (${n(e.rigiditaPerKg, 2)} kN/m per kg)` : `Rigidità: ${n(e.rigiditaPerKg, 2)} kN/m per kg (metti il peso nel setup per averla in kN/m)`,
  ];
  if (e.tenuta != null) righe.push(`Tenuta: gli ultimi saltelli sono al ${e.tenuta} % dei tuoi migliori${e.tenuta >= 95 ? ', tieni fino in fondo' : e.tenuta >= 85 ? ', cali un po\' alla fine' : ', alla fine cali'}`);
  if (e.ginocchio != null) righe.push(`Ginocchio nel contatto: piega ${e.ginocchio}° (poco = la molla la fa la caviglia)`);
  return righe;
}
