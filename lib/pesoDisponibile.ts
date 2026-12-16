/**
 * «Non hai questo peso?» e i pesi più pesanti che hai (Ste, 11/11, docs/test-batteria-revisione-2026-11.md, decisioni
 * della seconda risposta). Puro, test in tests/pesoDisponibile.test.ts.
 *
 * - PIÙ LEGGERO: stesso lavoro in chili (peso × ripetizioni), quindi più ripetizioni. 16 kg × 10 → 12 kg × 13.
 * - PIÙ PESANTE: la formula del massimale (Brzycki, `stima1RM`), quindi meno ripetizioni. 16 kg × 10 → 20 kg × 3.
 *   Sotto `RIPETIZIONI_MIN_CONSIGLIATE` si consiglia il più leggero.
 * - Il peso che scrive si ricorda: nel player per esercizio (sul telefono, `chiaveRicordo`), nel setup i pesi più pesanti
 *   che ha per manubrio, kettlebell e bilanciere (`profiles.training_pesi`, migration 046): un esercizio che chiede di più
 *   esce già con il suo peso più alto e le ripetizioni rifatte (`applicaPesiMax`, strato di lettura del piano).
 *
 * Solo per gli esercizi a ripetizioni: sugli esercizi a tempo cambia solo il peso.
 */
import type { PlanItem, WeekPlan } from './trainingEngine';
import { esercizioV2ById, type PesoPer } from './trainingCatalogV2';
import { stima1RM } from './trainingRulesV2';

/** Gli attrezzi di cui chiediamo il peso più pesante (la macchina e la zavorra no). */
export const ATTREZZI_PESO = ['manubrio', 'kettlebell', 'bilanciere'] as const;
export type AttrezzoPeso = (typeof ATTREZZI_PESO)[number];
export type PesiMax = Partial<Record<AttrezzoPeso, number>>;

export const RIPETIZIONI_MIN_CONSIGLIATE = 5;
/** Oltre queste ripetizioni il peso più leggero non serve più alla forza: si tiene il tetto e si dice. */
export const RIPETIZIONI_MAX_PIU_LEGGERO = 30;
export const PESO_MAX_KG = 300;

export interface Ricalcolo {
  kg: number;
  ripetizioni: number;
  verso: 'uguale' | 'piu-leggero' | 'piu-pesante';
  /** Più pesante con meno di 5 ripetizioni: meglio il più leggero. */
  consigliaLeggero: boolean;
  /** Più leggero oltre 30 ripetizioni: tenute a 30, è troppo leggero per quell'esercizio. */
  troppoLeggero: boolean;
  frase: string;
}

/** Il peso che cambia, le ripetizioni che seguono. kgPrevisto e ripetizioni del piano, kgNuovo quello che ha. */
export function ricalcolaRipetizioni(kgPrevisto: number, ripetizioni: number, kgNuovo: number): Ricalcolo | null {
  if (!(kgPrevisto > 0) || !(ripetizioni >= 1) || !(kgNuovo > 0) || kgNuovo > PESO_MAX_KG) return null;
  const kg = Math.round(kgNuovo * 2) / 2;
  if (kg === kgPrevisto) return { kg, ripetizioni, verso: 'uguale', consigliaLeggero: false, troppoLeggero: false, frase: `${kg} kg: le ripetizioni restano ${ripetizioni}.` };
  if (kg < kgPrevisto) {
    const esatte = Math.round((kgPrevisto * ripetizioni) / kg);
    const troppoLeggero = esatte > RIPETIZIONI_MAX_PIU_LEGGERO;
    const r = Math.min(esatte, RIPETIZIONI_MAX_PIU_LEGGERO);
    const frase = troppoLeggero
      ? `Con ${kg} kg fai ${r} ripetizioni: è molto più leggero di ${kgPrevisto} kg, se puoi prendi un peso più vicino.`
      : `Con ${kg} kg fai ${r} ripetizioni: lo stesso lavoro di ${kgPrevisto} kg × ${ripetizioni}.`;
    return { kg, ripetizioni: r, verso: 'piu-leggero', consigliaLeggero: false, troppoLeggero, frase };
  }
  // Più pesante: il massimale stimato dal piano (Brzycki vale fino a 12 ripetizioni), poi quante ne regge il peso nuovo
  const max = stima1RM(kgPrevisto, Math.min(12, Math.round(ripetizioni)));
  const r = Math.max(0, Math.floor((1.0278 - kg / max) / 0.0278));
  if (r < 1) return { kg, ripetizioni: 1, verso: 'piu-pesante', consigliaLeggero: true, troppoLeggero: false, frase: `${kg} kg è troppo pesante per questo esercizio oggi: usa un peso più leggero.` };
  const consigliaLeggero = r < RIPETIZIONI_MIN_CONSIGLIATE;
  const frase = consigliaLeggero
    ? `Con ${kg} kg fai ${r} ripetizion${r === 1 ? 'e' : 'i'}: troppo poche per questo esercizio, meglio un peso più leggero.`
    : `Con ${kg} kg fai ${r} ripetizioni invece di ${ripetizioni}.`;
  return { kg, ripetizioni: r, verso: 'piu-pesante', consigliaLeggero, troppoLeggero: false, frase };
}

/** I pesi del setup letti dal JSON della colonna: solo numeri buoni, arrotondati al mezzo chilo. */
export function parsePesiMax(raw: unknown): PesiMax {
  const out: PesiMax = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const a of ATTREZZI_PESO) {
    const v = Number((raw as Record<string, unknown>)[a]);
    if (Number.isFinite(v) && v > 0 && v <= PESO_MAX_KG) out[a] = Math.round(v * 2) / 2;
  }
  return out;
}

export function pesiMaxVuoti(p: PesiMax | null | undefined): boolean {
  return !p || ATTREZZI_PESO.every((a) => p[a] == null);
}

/** L'attrezzo di un esercizio con i pesi, se è uno di quelli del setup. */
export function attrezzoPeso(esercizioId: string): AttrezzoPeso | null {
  const per: PesoPer | undefined = esercizioV2ById(esercizioId)?.pesoPer;
  return per && (ATTREZZI_PESO as readonly string[]).includes(per) ? (per as AttrezzoPeso) : null;
}

/** Un item con più chili di quelli che ha: il peso più alto che ha e le ripetizioni rifatte. null se va bene così. */
export function itemConPesoMax(it: PlanItem, pesi: PesiMax): PlanItem | null {
  if (!it.carico_kg || it.test_in_seduta) return null;
  const a = attrezzoPeso(it.esercizio_id);
  const max = a ? pesi[a] : undefined;
  if (!a || !max || it.carico_kg <= max) return null;
  const aReps = (it.unita ?? esercizioV2ById(it.esercizio_id)?.unita ?? 'reps') === 'reps';
  const r = aReps ? ricalcolaRipetizioni(it.carico_kg, it.quantita, max) : null;
  const nota = r
    ? `Hai al massimo ${max} kg: ${r.ripetizioni} ripetizioni invece di ${it.quantita} con ${it.carico_kg} kg (stesso lavoro).`
    : `Hai al massimo ${max} kg (il piano diceva ${it.carico_kg} kg).`;
  return { ...it, carico_kg: max, quantita: r ? r.ripetizioni : it.quantita, peso_max: { da: it.carico_kg }, nota: it.nota ? `${it.nota} ${nota}` : nota };
}

/**
 * Strato di lettura (dopo resoconti, dolore, aumenti e serie test): gli esercizi che chiedono più chili di quelli che ha
 * scendono al suo peso più alto, con le ripetizioni dello stesso lavoro. Le sedute fatte restano come sono.
 */
export function applicaPesiMax(plan: WeekPlan, pesi: PesiMax | null | undefined, fatteGiorni: ReadonlySet<number>): { plan: WeekPlan; cambiati: number } {
  if (pesiMaxVuoti(pesi)) return { plan, cambiati: 0 };
  let cambiati = 0;
  const sedute = plan.sedute.map((s) => {
    if (fatteGiorni.has(s.giorno)) return s;
    let tocca = false;
    const items = s.items.map((it) => {
      const n = itemConPesoMax(it, pesi!);
      if (!n) return it;
      tocca = true; cambiati++;
      return n;
    });
    return tocca ? { ...s, items } : s;
  });
  return cambiati ? { plan: { ...plan, sedute }, cambiati } : { plan, cambiati: 0 };
}

/** Nel player: il peso scelto per un esercizio quando il piano chiedeva `da` kg, ricordato sul telefono. */
export function chiaveRicordo(esercizioId: string): string {
  return `player.peso:${esercizioId}`;
}
export interface RicordoPeso { da: number; a: number }
export function parseRicordo(raw: string | null): RicordoPeso | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as RicordoPeso;
    return r && r.da > 0 && r.a > 0 ? r : null;
  } catch { return null; }
}
