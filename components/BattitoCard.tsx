'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { HeartPulse } from 'lucide-react';
import { authFetch } from '@/lib/authFetch';
import { Button, Card, Riquadro, SectionTitle, Sheet } from '@/components/ui';
import MisuraBattito from './MisuraBattito';
import {
  AVVISO_NON_MEDICO, fraseMisura, minutiItalia, misuraDaSalvare, momentoDi, oraTesto, orarioSolitoDi,
  type MisuraDelGiorno, type Momento,
} from '@/lib/battito';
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
 * Alla stessa ora (15/12, Ste: «allo stesso orario ogni mattina, e se vogliono anche alla sera»): si salva l'ora,
 * il confronto vale tra mattine alla stessa ora (`fraseMisura`), la card dice l'orario solito e invita a mettere
 * un promemoria sul telefono; dalle 13 la misura è quella della sera, in colonne sue (migration 045).
 */

export type MisuraGiorno = MisuraDelGiorno;

type Fase = 'attesa' | 'consenso' | 'pronto' | 'misura' | 'debole' | 'fatto' | 'errore';

export const CONSIGLIO_RESPIRO = 'Respira normale, come viene: non contare, non rallentare, non trattenere.';
export const CONSIGLIO_MOMENTO = 'Meglio al mattino appena sveglio, seduto o sdraiato e fermo, sempre nello stesso momento e prima del Reset: così i giorni si confrontano.';
export const CONSIGLIO_SERA = 'La sera è facoltativa: prima di andare a letto, seduto o sdraiato e fermo, sempre alla stessa ora. Per il recupero conta la misura del mattino.';
const PROMEMORIA = 'Metti una sveglia o un promemoria sul telefono a quell\'ora: così diventa un\'abitudine.';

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

type RigaBattito = {
  date: string;
  battito_bpm?: number | null; battito_rmssd?: number | null; battito_qualita?: string | null; battito_ora?: string | null;
  battito_sera_bpm?: number | null; battito_sera_rmssd?: number | null; battito_sera_qualita?: string | null; battito_sera_ora?: string | null;
};

/** Le righe dello storico → le misure del mattino o della sera (le misure scarse non contano). */
export function misureDaRighe(righe: RigaBattito[], momento: Momento = 'mattino'): MisuraGiorno[] {
  const sera = momento === 'sera';
  return righe.flatMap((c) => {
    const bpm = sera ? c.battito_sera_bpm : c.battito_bpm;
    const rmssd = sera ? c.battito_sera_rmssd : c.battito_rmssd;
    const qualita = sera ? c.battito_sera_qualita : c.battito_qualita;
    const ora = sera ? c.battito_sera_ora : c.battito_ora;
    if (typeof bpm !== 'number' || qualita === 'scarsa') return [];
    return [{ date: c.date, bpm, rmssd: typeof rmssd === 'number' ? rmssd : null, minuti: ora ? minutiItalia(new Date(ora)) : null }];
  });
}

const aggiungi = (prev: MisuraGiorno[], m: MisuraGiorno) =>
  [...prev.filter((x) => x.date !== m.date), m].sort((a, b) => a.date.localeCompare(b.date));

export function MisuraBattitoSheet({ open, onClose, misure, sere, onSalvata }: {
  open: boolean;
  onClose: () => void;
  /** Le misure già salvate del mattino e della sera, per la frase dell'andamento */
  misure: MisuraGiorno[];
  sere: MisuraGiorno[];
  onSalvata: (m: MisuraGiorno, momento: Momento) => void;
}) {
  const [fase, setFase] = useState<Fase | 'sera_non_attiva'>('attesa');
  // Mattino o sera si decide all'apertura (lo stesso confine del server, `momentoDi`)
  const [momento, setMomento] = useState<Momento>('mattino');
  const [consenso, setConsenso] = useState(false);
  const [ultima, setUltima] = useState<MisuraGiorno | null>(null);

  useEffect(() => {
    if (!open) return;
    let vivo = true;
    setFase('attesa');
    setMomento(momentoDi(new Date()));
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
      if (j?.skipped === 'migration_045') { setFase('sera_non_attiva'); return; }
      if (!j?.success) throw new Error('save');
      const quando: Momento = j.momento === 'sera' ? 'sera' : 'mattino';
      setMomento(quando);
      const salvata: MisuraGiorno = { date: todayItaly(), bpm: m.bpm, rmssd: m.rmssd, minuti: minutiItalia(new Date()) };
      setUltima(salvata);
      onSalvata(salvata, quando);
      setFase('fatto');
    } catch {
      setFase('errore');
    }
  }

  const storico = momento === 'sera' ? sere : misure;
  const frase = ultima ? fraseMisura(ultima, storico) : null;
  const solito = orarioSolitoDi(storico.filter((m) => m.date < todayItaly()));

  return (
    <Sheet open={open} onClose={fase === 'misura' ? undefined : onClose} title={momento === 'sera' ? 'Il battito della sera' : 'Il battito del mattino'}
      footer={fase === 'sera_non_attiva' ? (
        <Button fullWidth onClick={onClose}>Chiudi</Button>
      ) : fase === 'fatto' || fase === 'debole' || fase === 'errore' ? (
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
          <p className="text-body-sm text-muted">{momento === 'sera' ? CONSIGLIO_SERA : CONSIGLIO_MOMENTO}</p>
          {solito != null && (
            <p className="text-body-sm text-muted">Di solito misuri verso le {oraTesto(solito)}.</p>
          )}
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
      {fase === 'sera_non_attiva' && (
        <p className="text-body text-app">La misura della sera non è ancora attiva. Per adesso misura al mattino, prima del check-in.</p>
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
          <p className="text-caption text-faint">{momento === 'sera' ? 'Salvata per stasera' : 'Salvata per stamattina'}. Se la rifai, vale l&apos;ultima.</p>
        </div>
      )}
    </Sheet>
  );
}

/** Il riquadro della Home (15/12): la misura di adesso (mattino, o sera dalle 13) o «Misura», tocco → il foglio. */
export function BattitoRiquadro() {
  const ok = useFotocamera();
  const [misure, setMisure] = useState<MisuraGiorno[]>([]);
  const [sere, setSere] = useState<MisuraGiorno[]>([]);
  const [aperto, setAperto] = useState(false);

  useEffect(() => {
    if (!fotocameraDisponibile()) return;
    authFetch('/api/checkin/history?days=30&conBattito=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j?.checkins) return;
        setMisure(misureDaRighe(j.checkins, 'mattino'));
        setSere(misureDaRighe(j.checkins, 'sera'));
      })
      .catch(() => { /* senza storico il riquadro dice solo «Misura» */ });
  }, []);

  if (!ok) return null;
  const sera = momentoDi(new Date()) === 'sera';
  const diOggi = (sera ? sere : misure).find((m) => m.date === todayItaly()) ?? null;

  return (
    <>
      <Riquadro alto onClick={() => setAperto(true)} funzione="battito" etichetta={sera ? 'Sera' : 'Recupero'} titolo="Battito"
        valore={diOggi
          ? <>{diOggi.bpm}<span className="text-body text-muted"> bpm</span></>
          : <span className="text-body-sm font-semibold text-forest-300">Misura</span>}
        sotto={diOggi ? (diOggi.rmssd != null ? `Variabilità ${diOggi.rmssd}` : 'Misurato') : sera ? 'Facoltativa' : '1 minuto'} />
      <MisuraBattitoSheet open={aperto} onClose={() => setAperto(false)} misure={misure} sere={sere}
        onSalvata={(m, quando) => (quando === 'sera' ? setSere : setMisure)((prev) => aggiungi(prev, m))} />
    </>
  );
}

/** La card di I tuoi dati: il mattino di oggi con la frase, la sera, l'orario solito, le ultime sette misure. */
export default function BattitoCard({ misure, sere, onSalvata, apriSubito = false }: {
  /** Le misure del mattino salvate, dalla più vecchia alla più recente */
  misure: MisuraGiorno[];
  /** Le misure della sera (facoltative) */
  sere: MisuraGiorno[];
  onSalvata: (m: MisuraGiorno, momento: Momento) => void;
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
  const oggi = todayItaly();
  const sera = momentoDi(new Date()) === 'sera';
  const diOggi = misure.find((m) => m.date === oggi) ?? null;
  const seraOggi = sere.find((m) => m.date === oggi) ?? null;
  const frase = diOggi ? fraseMisura(diOggi, misure) : null;
  // Le mattine prima di oggi, come nella frase: una misura fuori orario oggi non sposta «di solito»
  const solito = orarioSolitoDi(misure.filter((m) => m.date < oggi));
  const seraPer = new Map(sere.map((m) => [m.date, m]));
  const date = [...new Set([...misure, ...sere].map((m) => m.date))].sort().reverse().slice(0, 7);
  const mattinoPer = new Map(misure.map((m) => [m.date, m]));
  const fatta = sera ? seraOggi : diOggi;

  return (
    <Card padding="md" as="section" aria-label="Battito">
      <SectionTitle title="Battito" subtitle="Un minuto con il dito sulla fotocamera dietro, respiro normale"
        icon={<HeartPulse size={18} aria-hidden="true" />} className="mb-3" />

      {diOggi ? (
        <div className="mb-3">
          <p className="text-body text-app">
            Stamattina <span className="font-display text-title-3 font-bold tabular-nums">{diOggi.bpm}</span> al minuto
            {diOggi.rmssd != null && <> · variabilità <span className="font-display text-title-3 font-bold tabular-nums">{diOggi.rmssd}</span></>}
          </p>
          {frase && <p className="mt-1 text-body-sm text-muted">{frase}</p>}
        </div>
      ) : (
        <p className="mb-3 text-body-sm text-muted">{CONSIGLIO_MOMENTO}</p>
      )}
      {seraOggi && (
        <p className="mb-3 text-body-sm text-app">
          Stasera {seraOggi.bpm} al minuto{seraOggi.rmssd != null && <> · variabilità {seraOggi.rmssd}</>}
        </p>
      )}
      <p className="mb-3 text-body-sm text-muted">
        {solito != null ? `Di solito misuri verso le ${oraTesto(solito)}. ` : 'Scegli un orario fisso per il mattino. '}{PROMEMORIA}
      </p>

      <Button variant={fatta ? 'secondary' : 'primary'} fullWidth onClick={() => setAperto(true)} disabled={!ok}>
        {sera ? (seraOggi ? 'Rifai la misura della sera' : 'Misura della sera') : (diOggi ? 'Rifai la misura' : 'Misura adesso')}
      </Button>

      {date.length > 0 && (
        <ul className="mt-4 divide-y divide-divider">
          {date.map((d) => {
            const m = mattinoPer.get(d);
            const s = seraPer.get(d);
            return (
              <li key={d} className="flex items-start justify-between gap-3 py-2 text-body-sm">
                <span className="text-muted capitalize">{giorno(d)}</span>
                <span className="text-right text-app tabular-nums">
                  {m ? <>{m.bpm} al minuto{m.rmssd != null && <span className="text-muted"> · var. {m.rmssd}</span>}{m.minuti != null && <span className="text-faint"> · {oraTesto(m.minuti)}</span>}</> : <span className="text-faint">mattino —</span>}
                  {s && <span className="block text-muted">sera {s.bpm}{s.rmssd != null && <> · var. {s.rmssd}</>}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 text-caption text-faint">
        Conta l&apos;andamento nel tempo contro il tuo solito, misurato alla stessa ora, non il numero di un giorno: non c&apos;è un numero giusto, ognuno ha i suoi. {AVVISO_NON_MEDICO}
      </p>
      <Button variant="ghost" fullWidth href="/esperimenti/respiro-cuore" className="mt-2">Prova: come il respiro cambia il battito</Button>

      <MisuraBattitoSheet open={aperto} onClose={() => setAperto(false)} misure={misure} sere={sere} onSalvata={onSalvata} />
    </Card>
  );
}
