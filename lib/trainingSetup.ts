/**
 * FYF Training — "Il tuo setup": dati dell'atleta usati dalle regole v2
 * (gating carico, filtro attrezzatura, compagno, fase stagione, peso, durata squadra).
 * Colonne su profiles (migration 017), scritte solo via /api/training/setup.
 */

import type { PesiMax } from './pesoDisponibile';
import { DURATE, FOCUS_SETUP_MAX, SEDUTE_MAX, focusValidi, type FocusId } from './trainingRequest';
import { parseLimitazioni, type Limitazioni } from './trainingDolore';
import type { Sesso } from './sesso';

/** Attrezzatura selezionabile (combacia con AttrezzaturaV2 del catalogo v2) */
export const ATTREZZATURA_OPZIONI = ['palestra', 'manubri', 'kettlebell', 'palla medica', 'sbarra', 'piccoli attrezzi', 'campo', 'muro', 'headball'] as const; // 'muro' dal 26/10 (tecnica composta: passaggi e palleggi al muro)
export const ATTREZZATURA_LABEL: Record<(typeof ATTREZZATURA_OPZIONI)[number], string> = {
  palestra: 'Palestra (bilanciere, panca, manubri)',
  manubri: 'Manubri a casa',
  'palla medica': 'Palla medica',
  kettlebell: 'Kettlebell',
  sbarra: 'Sbarra per trazioni',
  'piccoli attrezzi': 'Asciugamano, pallina da tennis, elastici',
  campo: 'Campo / coni',
  muro: 'Un muro per passaggi e palleggi',
  headball: 'Headball',
};
export const FASI = ['off_season', 'preparazione_squadra', 'in_season'] as const;
export const FASE_LABEL: Record<(typeof FASI)[number], string> = {
  off_season: 'Off season (senza squadra)',
  preparazione_squadra: 'Preparazione con la squadra',
  in_season: 'In season',
};

/** Tetto sedute fisiche a settimana per fase — [STE, set 2026]: in season 3 (regola v1), preparazione con la squadra 1 (solo se richiesta), off season 6. */
export const MAX_SEDUTE_FISICHE_PER_FASE: Record<(typeof FASI)[number], number> = { off_season: 6, preparazione_squadra: 1, in_season: 3 };
/** Giornate LEGGERE in più oltre al tetto fisico (solo fascia/prevenzione, tecnica, mobilità/recupero), facoltative — Ste, 16/9: "3 fisiche + 2". */
export const MAX_SEDUTE_LEGGERE_EXTRA = 2;
/**
 * Tetto delle sedute fisiche: quello della fase, a prescindere da quante volte si allena con la squadra (Ste, 28/9:
 * "terrei sempre max 2/3 di forza a prescindere": con la squadra 4-5 volte, una parte bassa e due parte alta al
 * mattino sono gestibili se non lunghe). Il "2 o 3" lo decide il planner guardando il carico squadra (regola 20),
 * non un tetto.
 */
export function maxSeduteFisiche(fase: (typeof FASI)[number]): number {
  return MAX_SEDUTE_FISICHE_PER_FASE[fase];
}
/** Giornate totali richiedibili in una settimana: fisiche della fase + leggere, mai oltre i 7 giorni. */
export const maxSeduteTotali = (fase: (typeof FASI)[number]): number => Math.min(7, maxSeduteFisiche(fase) + MAX_SEDUTE_LEGGERE_EXTRA);

/** Durata massima di una giornata (pila di blocchi) per fase: in off season Ste arriva a 90-100' — [test Utente E.] */
export const MAX_DURATA_PER_FASE: Record<(typeof FASI)[number], number> = { off_season: 120, preparazione_squadra: 75, in_season: 90 };

export const SETUP_SELECT = 'training_esperienza_palestra, training_attrezzatura, training_compagno, training_fase, training_peso_kg, training_squadra_durata_min';

export interface TrainingSetup {
  /** Ragazzo o ragazza (13/11, migration 042): dal profilo, si cambia anche qui; null = non l'ha detto. */
  sesso?: Sesso | null;
  esperienzaPalestra: boolean;
  attrezzatura: string[];
  compagno: boolean;
  fase: (typeof FASI)[number];
  pesoKg: number | null;
  squadraDurataMin: number | null;
  /** Obiettivi della fase, in ordine (migration 024): se la colonna manca → []. */
  focus: FocusId[];
  /** Preferenze stabili (migration 025, Ste 16/9): giorni disponibili con l'app, giornate a settimana, tempo per seduta. */
  giorni: number[];
  sedute: number | null;
  durataMin: number | null;
  /** Infortuni e limitazioni (migration 036, punto 4 del 26/10): zone da proteggere + nota per il preparatore; vuote se la colonna manca. */
  limitazioni: Limitazioni;
  /** I pesi più pesanti che ha (migration 046, 16/12): assenti se non li ha scritti. */
  pesi?: PesiMax;
}

export interface PreferenzeSetup { giorni: number[]; sedute: number | null; durataMin: number | null }

/** Legge/valida le preferenze dal profilo (colonne della migration 025): se mancano → vuote. */
export function preferenzeValide(row: Record<string, unknown> | null | undefined): PreferenzeSetup {
  const giorni = Array.isArray(row?.training_giorni)
    ? [...new Set((row!.training_giorni as unknown[]).map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b) : [];
  const s = Number(row?.training_sedute);
  const d = Number(row?.training_durata_min);
  return {
    giorni,
    sedute: Number.isInteger(s) && s >= 1 && s <= SEDUTE_MAX ? s : null,
    durataMin: (DURATE as readonly number[]).includes(d) ? d : null,
  };
}

export function mapSetup(row: Record<string, unknown> | null | undefined): TrainingSetup {
  return {
    esperienzaPalestra: row?.training_esperienza_palestra === true,
    attrezzatura: Array.isArray(row?.training_attrezzatura) ? (row!.training_attrezzatura as string[]) : [],
    compagno: row?.training_compagno === true,
    fase: (FASI as readonly string[]).includes(String(row?.training_fase)) ? (row!.training_fase as TrainingSetup['fase']) : 'in_season',
    pesoKg: row?.training_peso_kg != null ? Number(row.training_peso_kg) : null,
    squadraDurataMin: row?.training_squadra_durata_min != null ? Number(row.training_squadra_durata_min) : null,
    focus: focusValidi(row?.training_focus, FOCUS_SETUP_MAX),
    ...preferenzeValide(row),
    limitazioni: parseLimitazioni(row?.training_limitazioni),
  };
}

export { pesoCorporeoValido } from './sesso'; // 16/11: obbligatorio nel setup

/** Il setup è "completo" quando l'atleta ha risposto almeno su attrezzatura e fase. */
export function setupCompleto(s: TrainingSetup, hasRow: boolean): boolean {
  return hasRow && (s.attrezzatura.length > 0 || s.esperienzaPalestra || s.pesoKg !== null);
}
