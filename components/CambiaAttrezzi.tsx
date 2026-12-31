'use client';

import { useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { authFetch } from '@/lib/authFetch';
import { ATTREZZO_BREVE, fraseAttrezzi, type Attrezzo } from '@/lib/attrezziOggi';
import { ATTREZZATURA_OPZIONI } from '@/lib/trainingSetup';
import { Button, Card, Chip, Sheet } from '@/components/ui';

/**
 * «Oggi non hai i tuoi attrezzi?» (Ste, 31/12): sceglie quello che ha sotto mano e la seduta cambia versione. Solo questa:
 * setup e resto della settimana restano come sono, e si torna indietro con un tocco.
 */
export default function CambiaAttrezzi({ planId, giorno, setup, cambio, onCambiata }: {
  planId: string; giorno: number; setup: string[];
  cambio?: { attrezzi: string[]; righe: string[] }; onCambiata: () => Promise<void> | void;
}) {
  const [aperto, setAperto] = useState(false);
  const [scelti, setScelti] = useState<string[]>([]);
  const [busy, setBusy] = useState<'cambia' | 'indietro' | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [vaGiaBene, setVaGiaBene] = useState(false);
  const opzioni = ATTREZZATURA_OPZIONI.filter((a) => a !== 'headball' || setup.includes(a));

  const manda = async (attrezzatura: string[] | null) => {
    setBusy(attrezzatura ? 'cambia' : 'indietro'); setErrore(null); setVaGiaBene(false);
    try {
      const r = await authFetch('/api/training/plan/attrezzi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_id: planId, giorno, attrezzatura }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErrore(d.error && d.error !== 'internal' ? d.error : 'Non ci sono riuscito. Riprova tra poco.'); return; }
      if (d.invariata) { setVaGiaBene(true); return; }
      await onCambiata();
      setAperto(false);
    } catch { setErrore('Non ci sono riuscito. Controlla la connessione e riprova.'); }
    finally { setBusy(null); }
  };
  const apri = () => { setScelti(cambio?.attrezzi ?? setup); setErrore(null); setVaGiaBene(false); setAperto(true); };

  return (
    <>
      {cambio ? (
        <Card variant="accent" padding="sm" className="mb-4">
          <p className="text-body-sm font-semibold text-forest-300 flex items-center gap-2"><Dumbbell size={16} className="shrink-0" aria-hidden /> Versione con {fraseAttrezzi(cambio.attrezzi)}</p>
          {cambio.righe.length > 0 && <ul className="mt-1.5 text-body-sm text-app leading-snug space-y-0.5">{cambio.righe.map((r) => <li key={r}>{r}</li>)}</ul>}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" loading={busy === 'indietro'} disabled={!!busy} onClick={() => manda(null)}>Torna com&apos;era</Button>
            <Button variant="ghost" size="sm" disabled={!!busy} onClick={apri}>Cambia attrezzi</Button>
          </div>
          {errore && !aperto && <p className="mt-2 text-body-sm text-warning" role="alert">{errore}</p>}
        </Card>
      ) : (
        <Card padding="sm" className="mb-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-body-sm font-semibold text-app">Non hai i soliti attrezzi?</p>
            <Button variant="secondary" size="sm" className="shrink-0" onClick={apri}>Cambia attrezzi</Button>
          </div>
        </Card>
      )}
      <Sheet open={aperto} onClose={busy ? undefined : () => setAperto(false)} title="Cos'hai con te?" subtitle="Cambia solo questa seduta. Il tuo setup resta com'è."
        footer={<Button size="lg" fullWidth loading={busy === 'cambia'} onClick={() => manda(scelti)}>{scelti.length ? 'Adatta la seduta' : 'Falla a corpo libero'}</Button>}>
        <div className="flex flex-wrap gap-2">
          <Chip selected={!scelti.length} onClick={() => { setScelti([]); setVaGiaBene(false); }}>Niente, solo il corpo</Chip>
          {opzioni.map((a: Attrezzo) => {
            const on = scelti.includes(a);
            return <Chip key={a} selected={on} onClick={() => { setScelti(on ? scelti.filter((x) => x !== a) : [...scelti, a]); setVaGiaBene(false); }}>{ATTREZZO_BREVE[a]}</Chip>;
          })}
        </div>
        {vaGiaBene && <p className="mt-4 text-body-sm text-forest-300" role="status">Con quello che hai questa seduta va già bene così.</p>}
        {errore && <p className="mt-4 text-body-sm text-warning" role="alert">{errore}</p>}
      </Sheet>
    </>
  );
}
