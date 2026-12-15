'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { HeartPulse } from 'lucide-react';
import { authFetch } from '@/lib/authFetch';
import { Button, Card, Riquadro, SectionTitle, Sheet } from '@/components/ui';
import MisuraBattito from './MisuraBattito';
import { andamentoVariabilita, AVVISO_NON_MEDICO, fraseAndamento, misuraDaSalvare } from '@/lib/battito';
import { todayItaly } from '@/lib/dateItaly';

/**
 * Il battito FUORI dal check-in (15/12, Ste: «aggiungilo fuori check in»; «lo metterei nella home con un quadratino nuovo»).
 * Stessa misura del check-in (un minuto con il dito sulla fotocamera dietro, `MisuraBattito`),
 * salvata sulla riga di oggi con `PATCH /api/checkin`: una misura al giorno, se rifai vale l'ultima.
 * - `BattitoRiquadro`: il riquadro della Home, si legge le misure da solo e apre il foglio.
 * - `BattitoCard`: la card di I tuoi dati, con le ultime misure.
 * - `MisuraBattitoSheet`: il foglio con consenso, consiglio sul respiro, misura, salvataggio ed esito.
 * Respiro naturale (Ste, 15/12: «dovrebbe essere una respirazione naturale non forzata vero?»): sì. Il respiro
 * lento guidato alza la variabilità da solo e i giorni non si confrontano più; per lo stesso motivo la misura va
 * prima del Reset, non dopo.
 */

export interface MisuraGiorno { date: string; bpm: number; rmssd: number | null }

type Fase = 'attesa' | 'consenso' | 'pronto' | 'misura' | 'debole' | 'fatto' | 'errore';

export const CONSIGLIO_RESPIRO = 'Respira normale, come viene: non contare, non rallentare, non trattenere.';
export const CONSIGLIO_MOMENTO = 'Meglio al mattino appena sveglio, seduto o sdraiato e fermo, sempre nello stesso momento e prima del Reset: così i giorni si confrontano.';

function fotocameraDisponibile(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}
const nessunCambio = () => () => {};
/** La fotocamera c'è? Sul server no (niente riquadro), sul telefono si legge al primo render senza effetti. */
function useFotocamera(): boolean {
  return useSyncExternalStore(nessunCambio, fotocameraDisponibile, () => false);
}

function giorno(date: string): string {
  if (date === todayItaly()) return 'Oggi';
  return new Date(date + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** La frase dell'andamento di una misura contro quelle dei giorni prima. */
function fraseDi(m: MisuraGiorno | null, misure: MisuraGiorno[]): string | null {
  if (!m || m.rmssd == null) return null;
  const precedenti = misure.filter((x) => x.date < m.date && x.rmssd != null).map((x) => x.rmssd as number);
  return fraseAndamento(andamentoVariabilita(m.rmssd, precedenti));
}

/** Le righe dello storico con il battito → misure (le misure scarse non contano). */
export function misureDaRighe(righe: { date: string; battito_bpm?: number | null; battito_rmssd?: number | null; battito_qualita?: string | null }[]): MisuraGiorno[] {
  return righe
    .filter((c) => typeof c.battito_bpm === 'number' && c.battito_qualita !== 'scarsa')
    .map((c) => ({ date: c.date, bpm: c.battito_bpm as number, rmssd: typeof c.battito_rmssd === 'number' ? c.battito_rmssd : null }));
}

const aggiungi = (prev: MisuraGiorno[], m: MisuraGiorno) =>
  [...prev.filter((x) => x.date !== m.date), m].sort((a, b) => a.date.localeCompare(b.date));

export function MisuraBattitoSheet({ open, onClose, misure, onSalvata }: {
  open: boolean;
  onClose: () => void;
  /** Le misure già salvate, per la frase dell'andamento */
  misure: MisuraGiorno[];
  onSalvata: (m: MisuraGiorno) => void;
}) {
  const [fase, setFase] = useState<Fase>('attesa');
  const [consenso, setConsenso] = useState(false);
  const [ultima, setUltima] = useState<MisuraGiorno | null>(null);

  useEffect(() => {
    if (!open) return;
    let vivo = true;
    setFase('attesa');
    // Dato sulla salute: chi non ha ancora dato il consenso (lo chiede anche il check-in) lo dà qui, una volta
    (async () => {
      try {
        const r = await authFetch('/api/consent');
        if (r.ok) {
          const c = await r.json();
          if (vivo && c && c.health_data === false) { setFase('consenso'); return; }
        }
      } catch { /* in dubbio non si blocca */ }
      if (vivo) setFase('pronto');
    })();
    return () => { vivo = false; };
  }, [open]);

  async function continuaConConsenso() {
    try {
      const rc = await authFetch('/api/consent', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: 'health_data', channel: 'checkin' }),
      });
      if (!rc.ok) throw new Error('consent');
      setFase('pronto');
    } catch {
      setFase('errore');
    }
  }

  async function salva(m: { bpm: number; rmssd: number | null; qualita: 'buona' | 'media' | 'scarsa' }) {
    try {
      const r = await authFetch('/api/checkin', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ battito: m }),
      });
      const j = r.ok ? await r.json() : null;
      if (!j?.success) throw new Error('save');
      const salvata = { date: todayItaly(), bpm: m.bpm, rmssd: m.rmssd };
      setUltima(salvata);
      onSalvata(salvata);
      setFase('fatto');
    } catch {
      setFase('errore');
    }
  }

  const frase = fraseDi(ultima, misure);

  return (
    <Sheet open={open} onClose={fase === 'misura' ? undefined : onClose} title="Il battito"
      footer={fase === 'fatto' || fase === 'debole' || fase === 'errore' ? (
        <>
          {fase !== 'fatto' && <Button fullWidth onClick={() => setFase('pronto')}>Riprova</Button>}
          <Button variant={fase === 'fatto' ? 'primary' : 'ghost'} fullWidth onClick={onClose}>{fase === 'fatto' ? 'Fatto' : 'Chiudi'}</Button>
        </>
      ) : fase === 'consenso' ? (
        <Button fullWidth disabled={!consenso} onClick={continuaConConsenso}>Continua</Button>
      ) : fase === 'pronto' ? (
        <Button fullWidth onClick={() => setFase('misura')}>Inizia</Button>
      ) : undefined}>
      {fase === 'attesa' && <p className="text-body-sm text-muted">Un attimo…</p>}
      {fase === 'consenso' && (
        <label className="flex items-start gap-3 min-h-[44px] py-2 text-body-sm text-app leading-relaxed cursor-pointer">
          <input type="checkbox" checked={consenso} onChange={(e) => setConsenso(e.target.checked)}
            className="mt-0.5 w-6 h-6 accent-forest-500 shrink-0" />
          <span>Acconsento a salvare questi dati sulla salute (come sto, sonno, recupero, battito se lo misuro). Servono solo a regolare il percorso. Lo chiediamo una volta sola.</span>
        </label>
      )}
      {fase === 'pronto' && (
        <div className="space-y-3">
          <p className="text-body text-app">Un minuto con il polpastrello sulla fotocamera dietro, appoggiato senza premere.</p>
          <p className="text-body text-app">{CONSIGLIO_RESPIRO}</p>
          <p className="text-body-sm text-muted">{CONSIGLIO_MOMENTO}</p>
          <p className="text-caption text-faint">{AVVISO_NON_MEDICO}</p>
        </div>
      )}
      {fase === 'misura' && (
        <MisuraBattito durata={60}
          onAnnulla={() => setFase('pronto')}
          onFine={(esito) => {
            const m = misuraDaSalvare(esito.analisi.risultato);
            if (!m) { setFase('debole'); return; }
            salva(m);
          }} />
      )}
      {fase === 'debole' && (
        <p className="text-body text-app">Segnale troppo debole: riprova tenendo il dito più fermo, appoggiato senza premere, con la torcia accesa.</p>
      )}
      {fase === 'errore' && (
        <p className="text-body text-app">Non sono riuscito a salvare. Controlla la connessione e riprova.</p>
      )}
      {fase === 'fatto' && ultima && (
        <div className="space-y-2">
          <p className="text-body text-app">
            <span className="font-display text-display font-bold tabular-nums">{ultima.bpm}</span> al minuto
          </p>
          {ultima.rmssd != null && <p className="text-body text-app">Variabilità <span className="font-display font-bold tabular-nums">{ultima.rmssd}</span></p>}
          {frase && <p className="text-body-sm text-muted">{frase}</p>}
          <p className="text-caption text-faint">Salvata per oggi. Se la rifai, vale l&apos;ultima.</p>
        </div>
      )}
    </Sheet>
  );
}

/** Il riquadro della Home (15/12): il battito di oggi o «Misura», tocco → il foglio. */
export function BattitoRiquadro() {
  const ok = useFotocamera();
  const [misure, setMisure] = useState<MisuraGiorno[]>([]);
  const [aperto, setAperto] = useState(false);

  useEffect(() => {
    if (!fotocameraDisponibile()) return;
    authFetch('/api/checkin/history?days=30&conBattito=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j?.checkins) setMisure(misureDaRighe(j.checkins)); })
      .catch(() => { /* senza storico il riquadro dice solo «Misura» */ });
  }, []);

  if (!ok) return null;
  const diOggi = misure.find((m) => m.date === todayItaly()) ?? null;

  return (
    <>
      <Riquadro alto onClick={() => setAperto(true)} funzione="battito" etichetta="Recupero" titolo="Battito"
        valore={diOggi
          ? <>{diOggi.bpm}<span className="text-body text-muted"> bpm</span></>
          : <span className="text-body-sm font-semibold text-forest-300">Misura</span>}
        sotto={diOggi ? (diOggi.rmssd != null ? `Variabilità ${diOggi.rmssd}` : 'Misurato oggi') : '1 minuto'} />
      <MisuraBattitoSheet open={aperto} onClose={() => setAperto(false)} misure={misure}
        onSalvata={(m) => setMisure((prev) => aggiungi(prev, m))} />
    </>
  );
}

/** La card di I tuoi dati: oggi, la frase dell'andamento, le ultime sette misure. */
export default function BattitoCard({ misure, onSalvata, apriSubito = false }: {
  /** Le misure salvate, dalla più vecchia alla più recente */
  misure: MisuraGiorno[];
  onSalvata: (m: MisuraGiorno) => void;
  /** Da Profilo → «Misura il battito» (?battito=1): il foglio si apre subito */
  apriSubito?: boolean;
}) {
  const ok = useFotocamera();
  const [apertoAMano, setApertoAMano] = useState(false);
  const [chiuso, setChiuso] = useState(false);
  // Da Profilo il foglio si apre subito, finché non lo chiude
  const aperto = ok && (apertoAMano || (apriSubito && !chiuso));
  const setAperto = (v: boolean) => { setApertoAMano(v); if (!v) setChiuso(true); };

  if (!ok) return null;
  const diOggi = misure.find((m) => m.date === todayItaly()) ?? null;
  const frase = fraseDi(diOggi, misure);
  const recenti = [...misure].reverse().slice(0, 7);

  return (
    <Card padding="md" as="section" aria-label="Battito">
      <SectionTitle title="Battito" subtitle="Un minuto con il dito sulla fotocamera dietro, respiro normale"
        icon={<HeartPulse size={18} aria-hidden="true" />} className="mb-3" />

      {diOggi ? (
        <div className="mb-3">
          <p className="text-body text-app">
            Oggi <span className="font-display text-title-3 font-bold tabular-nums">{diOggi.bpm}</span> al minuto
            {diOggi.rmssd != null && <> · variabilità <span className="font-display text-title-3 font-bold tabular-nums">{diOggi.rmssd}</span></>}
          </p>
          {frase && <p className="mt-1 text-body-sm text-muted">{frase}</p>}
        </div>
      ) : (
        <p className="mb-3 text-body-sm text-muted">{CONSIGLIO_MOMENTO}</p>
      )}

      <Button variant={diOggi ? 'secondary' : 'primary'} fullWidth onClick={() => setAperto(true)} disabled={!ok}>
        {diOggi ? 'Rifai la misura' : 'Misura adesso'}
      </Button>

      {recenti.length > 0 && (
        <ul className="mt-4 divide-y divide-divider">
          {recenti.map((m) => (
            <li key={m.date} className="flex items-center justify-between py-2 text-body-sm">
              <span className="text-muted capitalize">{giorno(m.date)}</span>
              <span className="text-app tabular-nums">
                {m.bpm} al minuto{m.rmssd != null && <span className="text-muted"> · variabilità {m.rmssd}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-caption text-faint">
        Conta l&apos;andamento nel tempo contro il tuo solito, non il numero di un giorno: non c&apos;è un numero giusto, ognuno ha i suoi. {AVVISO_NON_MEDICO}
      </p>
      <Button variant="ghost" fullWidth href="/esperimenti/respiro-cuore" className="mt-2">Prova: come il respiro cambia il battito</Button>

      <MisuraBattitoSheet open={aperto} onClose={() => setAperto(false)} misure={misure} onSalvata={onSalvata} />
    </Card>
  );
}
