/**
 * I test di velocità vicino alla partita, letti per oggi (21/12): per la pagina dei test dal video, che non legge lo
 * stato del Corpo. Stessa regola di `velocitaVicinoPartita` (lib/trainingRitest), con la partita della settimana (o
 * quella abituale del setup) e il resoconto per sapere se ha giocato. Fail-soft: senza dati nessun lucchetto.
 */
import { calendarioDellaSettimana } from './settimanaServer';
import { loadSquadraCompleta, oggiDowRome, todayRome } from './trainingPlanner';
import { loadResoconti } from './trainingResocontoServer';
import { addDays, quantoGiocata } from './trainingResoconto';
import { giorniPartita } from './trainingSquadra';
import { TEST_VELOCITA_CORTI, TEST_VELOCITA_LUNGHI, velocitaVicinoPartita } from './trainingRitest';

export async function loadVelocitaOggi(userId: string): Promise<Record<string, string | null>> {
  try {
    const [calendar, { squadra, partita }, resoconti] = await Promise.all([
      calendarioDellaSettimana(userId), loadSquadraCompleta(userId), loadResoconti(userId),
    ]);
    const matchDays = giorniPartita(calendar?.match_days || [], partita, calendar?.confermata);
    const oggi = todayRome();
    const giocata = (fa: number) => quantoGiocata(resoconti, addDays(oggi, -fa), squadra) !== 'poco';
    return Object.fromEntries([...TEST_VELOCITA_CORTI, ...TEST_VELOCITA_LUNGHI].map((id) => [id, velocitaVicinoPartita(id, oggiDowRome(), matchDays, { giocata })]));
  } catch (err) {
    console.error('loadVelocitaOggi:', err);
    return {};
  }
}
