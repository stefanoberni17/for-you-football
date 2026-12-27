import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { accessoCampo } from '@/lib/trainingAccess';
import { logEvent } from '@/lib/events';
import { letturaDiOggi, salvaRisposta } from '@/lib/letturaServer';
import { COSA_E_CAMBIATO, TIPI_STANCHEZZA, type Cambiato, type MotivoDomanda, type TipoStanchezza } from '@/lib/letturaRagazzo';

export const dynamic = 'force-dynamic';

const MOTIVI: readonly MotivoDomanda[] = ['due_giorni_molto', 'quattro_su_cinque', 'core_scendono'];

/** GET: dopo il check-in, la domanda sulla stanchezza o l'avviso sulla seduta di oggi (docs/lettura-360.md). Vuoto per chi non ha il Corpo. */
export async function GET(request: NextRequest) {
  const userId = await getAuthUser(request);
  if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  const vuoto = { avviso: null, giorno: null, domanda: null };
  try {
    const a = await accessoCampo(userId);
    if (!a || a.inPausa) return NextResponse.json(vuoto);
    return NextResponse.json(await letturaDiOggi(userId, a.manuale || a.regole.feedback));
  } catch (e) {
    console.error('training/lettura:', e);
    return NextResponse.json(vuoto); // il rituale del mattino non si ferma mai per questo
  }
}

/** POST { motivo, tipo | null, cambiato | null } → { azione, testo }. `tipo` null = ha chiuso senza rispondere. */
export async function POST(request: NextRequest) {
  const userId = await getAuthUser(request);
  if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  try {
    const a = await accessoCampo(userId);
    if (!a || a.inPausa) return NextResponse.json({ error: 'no_access' }, { status: 403 });
    const b = await request.json().catch(() => ({}));
    const motivo = MOTIVI.find((m) => m === b.motivo);
    const tipo: TipoStanchezza | null = TIPI_STANCHEZZA.find((t) => t.id === b.tipo)?.id ?? null;
    const cambiato: Cambiato | null = COSA_E_CAMBIATO.find((c) => c.id === b.cambiato)?.id ?? null;
    if (!motivo) return NextResponse.json({ error: 'motivo non valido' }, { status: 400 });
    const esito = await salvaRisposta(userId, { motivo, tipo, cambiato });
    logEvent(userId, 'stanchezza_risposta', { motivo, tipo, cambiato, azione: esito?.azione ?? null });
    return NextResponse.json(esito ?? { azione: null, testo: null });
  } catch (e) {
    console.error('training/lettura POST:', e);
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}
