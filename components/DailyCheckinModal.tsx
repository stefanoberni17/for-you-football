'use client';

import { useEffect, useState } from 'react';
import { authFetch } from '@/lib/authFetch';
import SaveErrorBanner from './SaveErrorBanner';
import { Button, Card, Sheet } from '@/components/ui';
import MisuraBattito from './MisuraBattito';
import { fraseMisura, minutiItalia, misuraDaSalvare, momentoDi } from '@/lib/battito';
import { misureDaRighe } from './BattitoCard';
import { todayItaly } from '@/lib/dateItaly';
import { basePrecompilata, haBattito, haCheckin, type RigaCheckinStorico } from '@/lib/checkinRighe';
import { useCorpoAperto } from './ParteSwitch';
import { giaSpiegato, segnaSpiegato, SpiegazioneBattito, SpiegazioneCheckin } from './SpiegazioniPrimaVolta';

type BattitoOggi = { bpm: number; rmssd: number | null; qualita: 'buona' | 'media' | 'scarsa' };

interface DailyCheckinModalProps {
  userId: string;
  onComplete: () => void | Promise<void>;
  onSkip: () => void;
  /** Il battito già misurato oggi fuori dal check-in (I tuoi dati, 15/12). */
  battitoIniziale?: BattitoOggi | null;
}

// Label per i punti chiave degli slider 0-10
const PHYSICAL_LABELS: Record<number, string> = {
  0: 'Senza energie', 3: 'Stanchezza', 5: 'Nella media', 7: 'Bene', 10: 'Al top',
};
const RECOVERY_LABELS: Record<number, string> = {
  0: 'Senza energie', 3: 'Stanchezza', 5: 'Normale', 7: 'In forma', 10: 'Gambe nuove',
};
const MENTAL_LABELS: Record<number, string> = {
  0: 'Testa altrove', 3: 'Un po\' giù', 5: 'Normale', 7: 'Concentrazione', 10: 'Lucidità piena',
};
// Presenza di ieri (Ste, 29/9): al posto del check del giorno prima nella pagina giorno
const PRESENCE_LABELS: Record<number, string> = {
  0: 'Mai', 3: 'Qualche volta', 5: 'A momenti', 7: 'Spesso', 10: 'Quasi sempre',
};

// Gambe indolenzite (24/12, solo a chi usa il Corpo): qui 0 è il voto buono, i colori sono al contrario
const LEGS_LABELS: Record<number, string> = {
  0: 'Per niente', 3: 'Un po\'', 5: 'Si sentono', 7: 'Parecchio', 10: 'Faccio fatica a scendere le scale',
};

function getSliderLabel(value: number, labels: Record<number, string>): string {
  // Trova la label più vicina
  const keys = Object.keys(labels).map(Number).sort((a, b) => a - b);
  let closest = keys[0];
  for (const k of keys) {
    if (Math.abs(k - value) < Math.abs(closest - value)) closest = k;
  }
  return labels[closest];
}

function getSliderColor(value: number): string {
  if (value <= 3) return 'text-danger';
  if (value <= 5) return 'text-warning';
  if (value <= 7) return 'text-forest-400';
  return 'text-accent-glow';
}

export default function DailyCheckinModal({ userId, onComplete, onSkip, battitoIniziale = null }: DailyCheckinModalProps) {
  const [physicalState, setPhysicalState] = useState<number>(5);
  const [sleepHours, setSleepHours] = useState<number>(7);
  const [recoveryQuality, setRecoveryQuality] = useState<number>(5);
  const [mentalState, setMentalState] = useState<number>(5);
  const [presenceYesterday, setPresenceYesterday] = useState<number>(5);
  const [gambe, setGambe] = useState<number>(2);
  const corpoAperto = useCorpoAperto();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // Il battito dal dito (13/12, facoltativo): un minuto con il polpastrello sulla fotocamera dietro
  const [misuraAperta, setMisuraAperta] = useState(false);
  const [battito, setBattito] = useState<BattitoOggi | null>(battitoIniziale);
  const [battitoDebole, setBattitoDebole] = useState(false);
  const [andamento, setAndamento] = useState<string | null>(null);
  const [fotocameraOk, setFotocameraOk] = useState(false);
  // 19/12: i voti dell'ultimo check-in come base (Ste) e le spiegazioni della prima volta (check-in e battito)
  const [baseDa, setBaseDa] = useState<string | null>(null);
  const [spiegaCheckin, setSpiegaCheckin] = useState(false);
  const [battitoMai, setBattitoMai] = useState(false);
  const [spiegaBattito, setSpiegaBattito] = useState(false);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const r = await authFetch('/api/checkin/history?days=120&conBattito=1');
        if (!r.ok) return;
        const { checkins } = await r.json() as { checkins?: RigaCheckinStorico[] };
        if (!vivo) return;
        const righe = checkins ?? [];
        const base = basePrecompilata(righe, todayItaly());
        if (base) {
          setPhysicalState(base.physicalState); setSleepHours(base.sleepHours); setRecoveryQuality(base.recoveryQuality);
          setMentalState(base.mentalState); setPresenceYesterday(base.presenceYesterday); setGambe(base.gambe); setBaseDa(base.date);
        }
        if (!haCheckin(righe) && !giaSpiegato('checkin')) setSpiegaCheckin(true);
        if (!haBattito(righe) && !giaSpiegato('battito')) setBattitoMai(true);
      } catch { /* senza storico: i valori di sempre */ }
    })();
    return () => { vivo = false; };
  }, []);
  const ieri = (() => { const d = new Date(`${todayItaly()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); })();
  const apriMisura = () => { if (battitoMai) setSpiegaBattito(true); else setMisuraAperta(true); };
  useEffect(() => {
    // Il battito nel check-in è la misura del mattino (15/12): dalle 13 non si propone, la sera c'è il riquadro in Home
    setFotocameraOk(typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && momentoDi(new Date()) === 'mattino');
  }, []);
  // Consenso esplicito ai dati sulla salute (migration 021): chi si è registrato prima lo dà qui, una volta
  const [needsHealthConsent, setNeedsHealthConsent] = useState(false);
  const [healthConsent, setHealthConsent] = useState(false);
  useEffect(() => {
    authFetch('/api/consent').then(async (r) => {
      if (!r.ok) return;
      const c = await r.json();
      if (c && c.health_data === false) setNeedsHealthConsent(true);
    }).catch(() => { /* no-op: in dubbio non si blocca il check-in */ });
  }, []);

  const handleSave = async () => {
    if (needsHealthConsent && !healthConsent) return;
    setSaving(true);
    setSaveError(false);
    try {
      if (needsHealthConsent) {
        const rc = await authFetch('/api/consent', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document: 'health_data', channel: 'checkin' }),
        });
        if (!rc.ok) throw new Error('consent failed');
        setNeedsHealthConsent(false);
      }
      const res = await authFetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          physicalState,
          sleepHours,
          recoveryQuality,
          mentalState,
          presenceYesterday,
          ...(corpoAperto ? { gambeIndolenzite: gambe } : {}),
          ...(battito ? { battito } : {}),
        }),
      });
      if (!res.ok) throw new Error('checkin failed');
      await onComplete(); // il bottone resta in attesa finché non c'è la schermata dopo
    } catch {
      // Il check-in NON è stato salvato: dirlo, non chiudere come se lo fosse.
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  // La variabilità di oggi contro il SUO solito: le mattine prima di oggi alla stessa ora (ultimi 30 giorni)
  const calcolaAndamento = async (bpm: number, rmssd: number) => {
    try {
      const r = await authFetch('/api/checkin/history?days=30&conBattito=1');
      if (!r.ok) return;
      const { checkins } = await r.json();
      const oggi = todayItaly();
      const storico = misureDaRighe(checkins ?? [], 'mattino').filter((m) => m.date < oggi);
      setAndamento(fraseMisura({ date: oggi, bpm, rmssd, minuti: minutiItalia(new Date()) }, storico));
    } catch { /* senza storico niente frase */ }
  };

  // Ogni cursore in una card bassa (Ste, 12/10: i cinque box devono stare in una schermata senza scrollare):
  // UNA riga con nome, descrizione e valore, poi lo slider. Niente riga con gli estremi: la descrizione dice già dove sei.
  const sliderCard = (
    id: string,
    title: string,
    display: React.ReactNode,
    description: string,
    valueColor: string,
    input: React.ReactNode,
  ) => (
    <Card variant="raised" padding="none" className={`px-4 ${corpoAperto ? 'py-1.5' : 'py-2'}`}>
      <div className="flex items-baseline gap-2">
        <label htmlFor={id} className="text-label font-semibold text-muted uppercase tracking-wide shrink-0">{title}</label>
        <span className="text-body-sm text-app truncate flex-1 min-w-0">{description}</span>
        <span className={`font-display text-title-3 font-bold tabular-nums shrink-0 ${valueColor}`}>{display}</span>
      </div>
      {/* lo slider resta alto 44 px (tap), ma entra nel padding della card: la card è più bassa */}
      {/* con il Corpo i cursori sono sei (24/12): card ancora più basse, così il foglio resta in una schermata */}
      <div className={corpoAperto ? '-my-2.5' : '-my-1.5'}>{input}</div>
    </Card>
  );

  const slider = (id: string, value: number, setValue: (v: number) => void) => (
    <input
      id={id}
      type="range"
      min={0}
      max={10}
      step={1}
      value={value}
      onChange={e => setValue(parseInt(e.target.value))}
      className="w-full cursor-pointer"
    />
  );

  return (
    <Sheet
      open
      title={misuraAperta || spiegaBattito ? 'Il battito' : 'Come stai oggi?'}
      subtitle={misuraAperta ? 'Un minuto, seduto, respiro normale.' : spiegaBattito ? 'La prima volta, in breve.' : baseDa ? (baseDa === ieri ? 'Partiamo dai voti di ieri: cambia solo quello che è diverso.' : 'Partiamo dai voti dell\'ultima volta: cambia solo quello che è diverso.') : '20 secondi. Poi si va in campo.'}
      footer={misuraAperta || spiegaBattito ? undefined :
        <>
          {saveError && (
            <SaveErrorBanner
              message="Check-in non salvato. Riprova o salta per oggi."
              onRetry={handleSave}
            />
          )}
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleSave}
            loading={saving}
            disabled={needsHealthConsent && !healthConsent}
          >
            Salva
          </Button>
          <Button variant="ghost" fullWidth onClick={onSkip}>
            Salta per oggi
          </Button>
        </>
      }
    >
      {spiegaBattito ? (
        <div className="space-y-3">
          <SpiegazioneBattito onCapito={() => { segnaSpiegato('battito'); setBattitoMai(false); setSpiegaBattito(false); setMisuraAperta(true); }} />
          <Button variant="ghost" fullWidth onClick={() => setSpiegaBattito(false)}>Non adesso</Button>
        </div>
      ) : misuraAperta ? (
        <MisuraBattito durata={60} compatto
          onAnnulla={() => setMisuraAperta(false)}
          onFine={(esito) => {
            setMisuraAperta(false);
            const m = misuraDaSalvare(esito.analisi.risultato);
            setBattito(m);
            setBattitoDebole(!m);
            setAndamento(null);
            if (m?.rmssd != null) calcolaAndamento(m.bpm, m.rmssd);
          }} />
      ) : (
      <div className={corpoAperto ? 'space-y-1.5' : 'space-y-2'}>
        {spiegaCheckin && <SpiegazioneCheckin onCapito={() => { segnaSpiegato('checkin'); setSpiegaCheckin(false); }} />}
        {fotocameraOk && (
          <Card variant="raised" padding="none" className="px-4 py-3">
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-label font-semibold text-muted uppercase tracking-wide">Battito <span className="normal-case font-normal">· facoltativo, prima degli altri</span></p>
                {battito ? (
                  <p className="text-body text-app">
                    <span className="font-display font-bold tabular-nums">{battito.bpm}</span> al minuto
                    {battito.rmssd != null && <> · variabilità <span className="font-display font-bold tabular-nums">{battito.rmssd}</span></>}
                  </p>
                ) : (
                  <p className="text-body-sm text-app">{battitoDebole ? 'Segnale troppo debole: riprova tenendo il dito più fermo.' : '1 minuto con il dito sulla fotocamera dietro, respiro normale.'}</p>
                )}
              </div>
              <Button variant="secondary" size="sm" onClick={apriMisura}>{battito || battitoDebole ? 'Rifai' : 'Misura'}</Button>
            </div>
            {battito && andamento && <p className="mt-1 text-body-sm text-muted">{andamento}</p>}
          </Card>
        )}

        {sliderCard(
          'checkin-fisico', 'Fisico',
          <>{physicalState}<span className="text-caption font-semibold text-muted">/10</span></>,
          getSliderLabel(physicalState, PHYSICAL_LABELS), getSliderColor(physicalState),
          slider('checkin-fisico', physicalState, setPhysicalState),
        )}

        {sliderCard(
          'checkin-sonno', 'Sonno',
          <>{sleepHours}<span className="text-caption font-semibold text-muted">h</span></>,
          sleepHours < 6 ? 'Poco' : sleepHours >= 8 ? 'Ottimo' : 'Nella norma',
          sleepHours < 6 ? 'text-warning' : sleepHours >= 8 ? 'text-accent-glow' : 'text-forest-400',
          <input
            id="checkin-sonno"
            type="range"
            min={4}
            max={12}
            step={0.5}
            value={sleepHours}
            onChange={e => setSleepHours(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
          />,
        )}

        {sliderCard(
          'checkin-recupero', 'Recupero',
          <>{recoveryQuality}<span className="text-caption font-semibold text-muted">/10</span></>,
          getSliderLabel(recoveryQuality, RECOVERY_LABELS), getSliderColor(recoveryQuality),
          slider('checkin-recupero', recoveryQuality, setRecoveryQuality),
        )}

        {corpoAperto && sliderCard(
          'checkin-gambe', 'Gambe dure',
          <>{gambe}<span className="text-caption font-semibold text-muted">/10</span></>,
          getSliderLabel(gambe, LEGS_LABELS), getSliderColor(10 - gambe),
          slider('checkin-gambe', gambe, setGambe),
        )}

        {sliderCard(
          'checkin-mentale', 'Testa',
          <>{mentalState}<span className="text-caption font-semibold text-muted">/10</span></>,
          getSliderLabel(mentalState, MENTAL_LABELS), getSliderColor(mentalState),
          slider('checkin-mentale', mentalState, setMentalState),
        )}

        {sliderCard(
          'checkin-presenza', 'Presente ieri',
          <>{presenceYesterday}<span className="text-caption font-semibold text-muted">/10</span></>,
          getSliderLabel(presenceYesterday, PRESENCE_LABELS), getSliderColor(presenceYesterday),
          slider('checkin-presenza', presenceYesterday, setPresenceYesterday),
        )}

        {needsHealthConsent && (
          <label className="flex items-start gap-3 min-h-[44px] py-2 text-body-sm text-app leading-relaxed cursor-pointer">
            <input type="checkbox" checked={healthConsent} onChange={(e) => setHealthConsent(e.target.checked)}
              className="mt-0.5 w-6 h-6 accent-forest-500 shrink-0" />
            <span>Acconsento a salvare questi dati sulla salute (come sto, sonno, recupero, battito se lo misuro). Servono solo a regolare il percorso. Lo chiediamo una volta sola.</span>
          </label>
        )}
      </div>
      )}
    </Sheet>
  );
}
