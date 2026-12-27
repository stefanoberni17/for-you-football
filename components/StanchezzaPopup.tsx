'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authFetch } from '@/lib/authFetch';
import { COSA_E_CAMBIATO, TIPI_STANCHEZZA, type Cambiato, type MotivoDomanda, type TipoStanchezza } from '@/lib/letturaRagazzo';
import { Button, Chip, Sheet } from '@/components/ui';

export interface LetturaMattino { avviso: { testo: string } | null; giorno: number | null; domanda: MotivoDomanda | null }

/**
 * Subito dopo il check-in, solo quando serve (Ste, 27/12; docs/lettura-360.md): un avviso sulla seduta pesante di oggi, oppure due
 * domande per capire se è la stanchezza giusta. Non cambia mai la seduta da solo: sceglie il ragazzo quando la apre.
 */
export default function StanchezzaPopup({ lettura, onClose }: { lettura: LetturaMattino; onClose: () => void }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<TipoStanchezza | null>(null);
  const [cambiato, setCambiato] = useState<Cambiato | null>(null);
  const [esito, setEsito] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const manda = async (t: TipoStanchezza | null) => {
    setBusy(true);
    try {
      const res = await authFetch('/api/training/lettura', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ motivo: lettura.domanda, tipo: t, cambiato: t ? cambiato : null }) });
      const d = res.ok ? await res.json() : null;
      if (t && d?.testo) { setEsito(d.testo); return; }
    } catch { /* il mattino non si ferma */ } finally { setBusy(false); }
    onClose();
  };

  if (!lettura.domanda) {
    return (
      <Sheet open onClose={onClose} title="La seduta di oggi" footer={
        <div className="space-y-1">
          <Button size="lg" fullWidth onClick={onClose}>Ho capito</Button>
          {lettura.giorno && <Button variant="ghost" fullWidth onClick={() => { onClose(); router.push(`/allenamento/sessione/${lettura.giorno}`); }}>Vedi la seduta</Button>}
        </div>
      }>
        <p className="text-body-lg text-app leading-relaxed">{lettura.avviso?.testo}</p>
      </Sheet>
    );
  }
  if (esito) {
    return (
      <Sheet open onClose={onClose} title="Ok, ho capito" footer={<Button size="lg" fullWidth onClick={onClose}>Continua</Button>}>
        <p className="text-body-lg text-app leading-relaxed">{esito}</p>
      </Sheet>
    );
  }
  return (
    <Sheet open onClose={() => manda(null)} title="Che tipo di stanchezza è?" footer={<Button size="lg" fullWidth loading={busy} disabled={!tipo || !cambiato} onClick={() => manda(tipo)}>Fatto</Button>}>
      <p className="text-body text-muted leading-relaxed mb-4">
        {lettura.domanda === 'core_scendono' ? 'Negli ultimi giorni gli esercizi importanti ti costano più del solito. Come ti senti?' : 'Negli ultimi giorni hai segnalato più stanchezza del solito.'}
      </p>
      <div className="space-y-2 mb-6">
        {TIPI_STANCHEZZA.map((t) => (
          <button key={t.id} type="button" aria-pressed={tipo === t.id} onClick={() => setTipo(t.id)}
            className={`w-full text-left rounded-card border px-4 py-3 min-h-[60px] ${tipo === t.id ? 'border-forest-400 bg-forest-500/15' : 'border-divider bg-surface-2'}`}>
            <span className="block text-body font-semibold text-app">{t.label}</span>
            <span className="block text-body-sm text-muted">{t.sotto}</span>
          </button>
        ))}
      </div>
      <p className="text-label font-semibold text-app mb-2">È cambiato qualcosa?</p>
      <div className="flex flex-wrap gap-2 mb-5">
        {COSA_E_CAMBIATO.map((c) => <Chip key={c.id} selected={cambiato === c.id} onClick={() => setCambiato(c.id)}>{c.label}</Chip>)}
      </div>
      <button type="button" className="tap text-body-sm text-muted underline text-left" onClick={async () => { await manda(null); router.push('/allenamento'); }}>
        È un dolore preciso? Segnalalo nel Corpo
      </button>
    </Sheet>
  );
}
