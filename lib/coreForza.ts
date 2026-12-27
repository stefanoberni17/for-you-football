/**
 * Gli esercizi CORE della forza (Ste, 27/12: docs/forza-core.md): quelli su cui si guarda se il ragazzo sta salendo o scendendo.
 * Gambe davanti, gambe dietro, spinta in avanti, spinta in alto, tirata in alto, tirata in avanti. Tutto il resto è potenza o contorno.
 */
import { esercizioById } from './trainingCatalog';

export type ParteCore = 'gambe' | 'alta';

/** Le catene a gradini che sono core (v1). Core e lombari restano contorno. */
const AREE_CORE: Record<string, ParteCore> = { spinta: 'alta', tirata: 'alta', squat: 'gambe', affondi: 'gambe', rdl: 'gambe', bridge: 'gambe' };

const CORE_V2: Record<ParteCore, readonly string[]> = {
  gambe: [
    'fpb-squat', 'fpb-front-squat', 'fpb-max-squat-90gradi', 'fpb-goblet-squat', 'fpb-squat-bulgaro', 'fpb-atg-split-squat', 'fpb-leg-press',
    'fpb-body-weight-bulgarian-split-squat', 'fpb-body-weight-pistol-squat', 'fpb-bodyweight-squat',
    'fpb-stacco-da-terra-con-bilanciere', 'fpb-stacco-rumeno', 'fpb-hip-thrust', 'fpb-nordic', 'fpb-nordic-hamstring',
    'fpb-elevated-hamstring-bridge-single-leg', 'fpb-eccentric-elevated-hamstring-single-leg',
  ],
  alta: [
    'fpa-panca-piana-con-bilanciere', 'fpa-panca-piana-con-bulanciere-gambe-in-aria', 'fpa-panca-inclinata-con-bilanciere', 'fpa-incline-dumbbell-flyes',
    'fpa-piegamenti-fyf-kettlebell', 'fpa-archer-pushup', 'fpa-one-arm-push-up', 'fpa-one-arm-pushup', 'fpa-one-arm-push-up-deep-pro', 'fpa-one-arm-push-up-incline', 'fpa-one-arm-push-up-decline',
    'fpa-overhead-press-con-bilanciere', 'fpa-overhead-press-con-manubri', 'fpa-overhead-press-con-manubri-in-piedi', 'fpa-kettlebell-clean-to-push',
    'fpa-pike-push-up', 'fpa-pike-push-up-piedi-rialzati', 'fpa-eccentric-handstand-push-up', 'fpa-handstand-push-up',
    'fpa-trazioni', 'fpa-archer-pullup', 'fpa-pull-up-around-the-world', 'fpa-trazioni-australiane',
    'fpa-rematore-con-bilanciere', 'fpa-gorilla-row', 'fpa-rematore-sotto-al-tavolo',
  ],
};
const PARTE_V2 = new Map<string, ParteCore>((Object.keys(CORE_V2) as ParteCore[]).flatMap((p) => CORE_V2[p].map((id) => [id, p] as const)));

/** La parte del corpo di un esercizio core, o null se non è un core. */
export function parteCore(esercizioId: string): ParteCore | null {
  const v2 = PARTE_V2.get(esercizioId);
  if (v2) return v2;
  const v1 = esercizioById(esercizioId);
  return v1 ? AREE_CORE[v1.area] ?? null : null;
}
export const isCore = (esercizioId: string): boolean => parteCore(esercizioId) !== null;
/** Tutti gli id v2 dell'elenco, per il test che controlla che esistano nel catalogo. */
export const CORE_V2_IDS: readonly string[] = [...PARTE_V2.keys()];
