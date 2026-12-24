/**
 * FYF Training — TETTI DI GIORNATE PER QUALITÀ e COMPLEMENTI (docs/campo-da-fare.md punto 16, Ste 13/10;
 * velocità e pliometria dalle risposte del 16-18/10: docs/training-logiche-costruzione.md §C6, §D7).
 *
 * Prima nel codice c'erano solo: velocità massimo 1 giornata, salite 1, kettlebell 1, percorso fascia 3, ogni formato
 * di parte alta una volta. Con un obiettivo solo e quattro giornate il piano base metteva lo STESSO obiettivo in tutte
 * le giornate fisiche (quattro formati di parte alta; due velocità → rifiutata → settimana di sole giornate leggere).
 *
 * Tetto di giornate a settimana (Ste, 13/10), poi i COMPLEMENTI nell'ordine quando il tetto è raggiunto:
 *  - velocità: 1 (in season, preparazione); 2 in OFF SEASON se la velocità è il PRIMO obiettivo, mai in giorni
 *    consecutivi e con il tetto settimanale di sprint `SPRINT_MAX_SETTIMANA` (D7, Ste 18/10 "ok da fare") →
 *    pliometria, gambe. In più UNA giornata di RAPIDITÀ (pliometria o esplosività con qualche scatto corto: al massimo
 *    `SCATTI_RAPIDITA_MAX` sprint, nessuno oltre i 30 m) che non conta come giornata di velocità.
 *  - pliometria intensiva: 2 (Ste, 16/10: "ok anche 2 volte"), giorni non consecutivi → estensiva, velocità, gambe
 *  - forza parte alta: 3 → core, fascia, pliometria
 *  - forza gambe: 3 → pliometria, velocità, core, fascia
 *  - resistenza: 2; fino a 4 SOLO in off season senza squadra né partite → tecnica, fascia
 *  - salite 1 e kettlebell 1 restano dove sono (lib/trainingPlannerV2 expandPiano; Ste 18/10: "kettlebell lascia così")
 *  - tecnica e fascia: nessun tetto (il percorso fascia ha il suo, 3)
 * I numeri "a tavolino" (sprint 12 a settimana, 4 scatti nella giornata di rapidità) sono segnaposto da tarare con
 * i primi atleti: sono costanti, non regole.
 */
import type { Blocco } from './trainingBlocks';
import type { QualitaV2 } from './trainingCatalogV2';
import type { FocusId } from './trainingRequest';
import type { FASI } from './trainingSetup';
type FaseStagione = (typeof FASI)[number];
import { isSalite } from './trainingVelocita';
import { PRE_PARTITA_ID } from './trainingRulesV2';

export type QualitaTetto = 'velocita' | 'pliometria' | 'parte_alta' | 'gambe' | 'resistenza';
export const QUALITA_TETTO: readonly QualitaTetto[] = ['velocita', 'pliometria', 'parte_alta', 'gambe', 'resistenza'];
export const TETTO_LABEL: Record<QualitaTetto, string> = {
  velocita: 'velocità', pliometria: 'pliometria intensiva', parte_alta: 'forza parte alta', gambe: 'forza gambe', resistenza: 'resistenza',
};
/** Tetto base di giornate a settimana per qualità (Ste, 13/10). */
export const TETTO_GIORNATE: Record<QualitaTetto, number> = { velocita: 1, pliometria: 2, parte_alta: 3, gambe: 3, resistenza: 2 };
/** Off season con la velocità primo obiettivo: due giornate (Ste, 16/10 sera: "2 off season se è l'obiettivo principale, senza fatica"). */
export const VELOCITA_GIORNATE_OFF_SEASON = 2;
/** Resistenza fino a 4 giornate SOLO in off season senza squadra né partite (Ste, 13/10: "3-4 solo off season e senza allenamenti con la squadra"). */
export const RESISTENZA_GIORNATE_SENZA_SQUADRA = 4;
/** In season la resistenza entra solo come obiettivo esplicito (Ste, 25/10): UNA giornata a settimana. */
export const RESISTENZA_GIORNATE_IN_SEASON = 1;
/** Una giornata di rapidità in più (pliometria/esplosività con scatti corti) oltre alla velocità (Ste, 16/10 sera). */
export const RAPIDITA_GIORNATE_MAX = 1;
/** Scatti nella giornata di rapidità: pochi e corti (a tavolino: "qualche scatto corto"). */
export const SCATTI_RAPIDITA_MAX = 4;
/** Sprint massimali in tutta la settimana, sommando velocità e rapidità (a tavolino: "volume totale basso"). */
export const SPRINT_MAX_SETTIMANA = 12;
/** Off season (Ste, 28/10): "si possono fare più di 12 sprint a settimana, diciamo anche 20 massimali", più quelli di riscaldamento. */
export const SPRINT_MAX_SETTIMANA_OFF_SEASON = 20;
/** Se in settimana la squadra fa già rapidità e velocità, gli sprint dell'app si dimezzano (24/12: prima lo sapeva solo il prompt). */
export const SPRINT_MAX_SETTIMANA_CON_SQUADRA = 6;
/** Il tetto settimanale degli sprint massimali (gli sprint corti fino a 15 m e gli allunghi del riscaldamento non contano). */
export const sprintMaxSettimana = (fase: FaseStagione, squadraFaVelocita = false): number =>
  (squadraFaVelocita ? SPRINT_MAX_SETTIMANA_CON_SQUADRA : fase === 'off_season' ? SPRINT_MAX_SETTIMANA_OFF_SEASON : SPRINT_MAX_SETTIMANA);
/** Qualità che non vanno in giorni consecutivi quando sono in due giornate (velocità: Ste 16/10; pliometria intensiva: "in giorni non consecutivi"). */
export const NON_CONSECUTIVE: ReadonlySet<QualitaTetto> = new Set<QualitaTetto>(['velocita', 'pliometria']);

/** Cosa riempie le giornate rimaste quando una qualità ha raggiunto il tetto, nell'ordine (Ste, 13/10). */
export const COMPLEMENTI: Record<QualitaTetto, readonly QualitaV2[]> = {
  velocita: ['pliometria-intensiva', 'pliometria-estensiva', 'forza-parte-bassa', 'forza-esplosiva'],
  pliometria: ['pliometria-estensiva', 'velocita', 'forza-parte-bassa', 'forza-esplosiva'],
  parte_alta: ['core', 'fascia-prevenzione', 'pliometria-intensiva', 'pliometria-estensiva'],
  gambe: ['pliometria-intensiva', 'pliometria-estensiva', 'velocita', 'core', 'fascia-prevenzione'],
  resistenza: ['tecnica-palleggi', 'tecnica-passaggi', 'tecnica-conduzione', 'tecnica-tiro', 'tecnica-visione', 'fascia-prevenzione'],
};
/** Qualità di libreria → qualità con tetto. La velocità si classifica a livello di GIORNATA (vedi `isGiornataRapidita`), non di blocco. */
export const QUALITA_TETTO_DI: Partial<Record<QualitaV2, QualitaTetto>> = {
  'pliometria-intensiva': 'pliometria', 'forza-parte-alta': 'parte_alta', 'forza-parte-bassa': 'gambe',
  'forza-esplosiva': 'gambe', // 24/12: prima non contava nel tetto delle gambe, e uscivano quattro giornate
  'resistenza-aerobica': 'resistenza', 'resistenza-metabolico': 'resistenza', 'resistenza-rsa': 'resistenza',
};
export const FOCUS_TETTO: Partial<Record<FocusId, QualitaTetto>> = { velocita: 'velocita', pliometria: 'pliometria', parte_alta: 'parte_alta', gambe: 'gambe', resistenza: 'resistenza' };

export interface ContestoTetti {
  fase: FaseStagione;
  senzaSquadra: boolean;          // off season, nessun giorno squadra e nessuna partita (calendario o abitudine), o confermato dalla maschera
  velocitaPrimoObiettivo: boolean;
}

/** Il tetto di giornate a settimana di una qualità per questo atleta e questa settimana. */
export function tettoGiornate(q: QualitaTetto, c: ContestoTetti): number {
  if (q === 'velocita') return c.fase === 'off_season' && c.velocitaPrimoObiettivo ? VELOCITA_GIORNATE_OFF_SEASON : TETTO_GIORNATE.velocita;
  if (q === 'resistenza') return c.fase === 'in_season' ? RESISTENZA_GIORNATE_IN_SEASON : c.fase === 'off_season' && c.senzaSquadra ? RESISTENZA_GIORNATE_SENZA_SQUADRA : TETTO_GIORNATE.resistenza;
  return TETTO_GIORNATE[q];
}

/**
 * "Senza allenamenti con la squadra" (Ste, 13/10) = niente allenamenti E niente partite: fase off season, nessun giorno
 * squadra e nessuna partita nel calendario né nell'abitudine del setup. `conSquadra` è la conferma data nella maschera
 * "Rifai da capo" quel giorno: se c'è, vince sul calendario.
 */
export function senzaSquadra(fase: FaseStagione, trainingDays: readonly number[], matchDays: readonly number[], conSquadra?: boolean): boolean {
  if (fase !== 'off_season') return false;
  if (conSquadra !== undefined) return !conSquadra;
  return trainingDays.length === 0 && matchDays.length === 0;
}

/** La qualità con tetto di un blocco (velocità e kettlebell esclusi: hanno il loro conteggio nel planner). */
export function qualitaTettoDelBlocco(b: Blocco): QualitaTetto | null {
  if (b.id.startsWith('kb-')) return null;
  return QUALITA_TETTO_DI[b.qualita] ?? null;
}

/** Le qualità con tetto presenti in una giornata (apertura, riscaldamento e kettlebell non contano). */
export function qualitaTettoDellaGiornata(blocchi: readonly Blocco[]): Set<QualitaTetto> {
  const out = new Set<QualitaTetto>();
  for (const b of blocchi) { const q = qualitaTettoDelBlocco(b); if (q) out.add(q); }
  return out;
}

/**
 * Giornata di RAPIDITÀ (D7): gli sprint vengono solo da blocchi di pliometria/esplosività (nessun blocco di qualità
 * `velocita`, nessuna salita). Non conta come giornata di velocità; il server lima gli scatti a `SCATTI_RAPIDITA_MAX`.
 * `velocitaVera` è il predicato del planner (blocco con sprint, esclusi parte alta, riscaldamento e pre partita).
 */
export function isGiornataRapidita(blocchi: readonly Blocco[], velocitaVera: (b: Blocco) => boolean): boolean {
  return blocchi.some(velocitaVera) && !blocchi.some((b) => isSalite(b) || (velocitaVera(b) && b.qualita === 'velocita'));
}

// ─── Mai più di due giorni di fila con le gambe intense (24/12, revisione prima della prova con i ragazzi) ─────────────
/** Al massimo due giorni di fila tra forza gambe, esplosiva, salti e velocità; il terzo è altro (parte alta, tecnica, fascia). */
export const GAMBE_INTENSE_DI_FILA_MAX = 2;
const GAMBE_INTENSE: ReadonlySet<string> = new Set(['forza-parte-bassa', 'forza-esplosiva', 'pliometria-intensiva', 'velocita']);
/** Non sono giornate intense: il richiamo del giorno dopo la partita e il blocco pre partita di Ste. */
const GAMBE_LEGGERE_IDS: ReadonlySet<string> = new Set(['pb-richiamo', PRE_PARTITA_ID]);
export const giornataGambeIntensa = (blocchi: readonly { id: string; qualita: string }[]): boolean =>
  blocchi.some((b) => GAMBE_INTENSE.has(b.qualita) && !GAMBE_LEGGERE_IDS.has(b.id));
/** I giorni che allungano la fila oltre il massimo (dal terzo in poi), 1 = lunedì. */
export function giorniGambeDiTroppo(sedute: readonly { giorno: number; blocchi?: readonly { id: string; qualita: string }[] | null }[]): number[] {
  const giorni = new Set(sedute.filter((s) => giornataGambeIntensa(s.blocchi ?? [])).map((s) => Number(s.giorno)));
  const out: number[] = [];
  let fila = 0;
  for (let d = 1; d <= 7; d++) { fila = giorni.has(d) ? fila + 1 : 0; if (fila > GAMBE_INTENSE_DI_FILA_MAX) out.push(d); }
  return out;
}

/** Due giorni della settimana sono consecutivi (1 = lunedì … 7 = domenica, la settimana non gira). */
export const giorniConsecutivi = (a: number, b: number) => Math.abs(a - b) === 1;

/** Etichette per il prompt e per i messaggi del validatore. */
export const complementiTesto = (q: QualitaTetto) => COMPLEMENTI[q].join(', ');

/** La regola per il prompt del planner v2 (2d), con i tetti di QUESTO atleta. */
export function tettiTesto(c: ContestoTetti): string {
  const righe = QUALITA_TETTO.map((q) => `${TETTO_LABEL[q]} ${tettoGiornate(q, c)}${q === 'velocita' && tettoGiornate(q, c) > 1 ? ' (mai in giorni consecutivi, sprint massimali in tutta la settimana al massimo ' + sprintMaxSettimana(c.fase) + ', quelli fino a 15 m non contano)' : q === 'pliometria' ? ' (in giorni non consecutivi)' : ''} → poi ${complementiTesto(q)}`);
  return `2d. TETTO DI GIORNATE A SETTIMANA PER QUALITÀ (Ste; il validatore rifiuta oltre): ${righe.join(' · ')}. Salite 1, kettlebell 1 (regole 24 e 27), tecnica e fascia senza tetto. Quando un obiettivo ha raggiunto il suo tetto, le giornate che restano vanno ai suoi COMPLEMENTI nell'ordine indicato, non allo stesso obiettivo un'altra volta. In più, oltre alla giornata di velocità, può esserci UNA giornata di RAPIDITÀ (pliometria o esplosività con qualche scatto corto: il server lima a ${SCATTI_RAPIDITA_MAX} sprint, nessuno oltre i 30 m): non conta come velocità.${c.fase === 'off_season' && !c.senzaSquadra ? ' Off season con la squadra o le partite: resistenza al massimo 2.' : ''}`;
}
