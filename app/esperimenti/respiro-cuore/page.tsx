'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { HeartPulse } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import MisuraBattito from '@/components/MisuraBattito';
import { ASSESTAMENTO_S } from '@/components/MisuraBattito';
import { Banner, Button, Card, Testata, TitoloGruppo } from '@/components/ui';
import {
  analizzaRespiroCuore, DURATA_S, ESPIRO_S, faseGuida, frasiRisultato, GUIDATO_S, INSPIRO_S, NORMALE_S, RESPIRO_S,
  type RisultatoRespiroCuore, type StatoGuida,
} from '@/lib/respiroCuore';

/**
 * «Respiro e cuore» (15/12, Ste: «facciamo solo 1 per ora; mettiamo come esempio che controllando respiro e pensieri
 * si controlla anche il battito in maniera indiretta»). Un minuto di respiro normale e un minuto e mezzo con il
 * respiro del Reset, il dito sulla fotocamera dietro e gli occhi sul cerchio; alla fine il confronto e il battito
 * battito per battito, con le fasce degli inspiri. Calcoli in `lib/respiroCuore.ts`. Niente si salva.
 */

const nessunCambio = () => () => {};
const conFotocamera = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export default function RespiroCuorePage() {
  const router = useRouter();
  const fotocamera = useSyncExternalStore(nessunCambio, conFotocamera, () => true);
  const [fase, setFase] = useState<'intro' | 'misura' | 'risultato'>('intro');
  const [inizio, setInizio] = useState<number | null>(null);
  const [risultato, setRisultato] = useState<RisultatoRespiroCuore | null>(null);
  const [giro, setGiro] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { if (!session) router.push('/login'); });
  }, [router]);

  const ricomincia = () => { setRisultato(null); setInizio(null); setGiro((g) => g + 1); setFase('misura'); };

  return (
    <main className="min-h-screen bg-app pt-safe px-4 pb-tabbar-lg">
      <div className="mx-auto max-w-xl space-y-4">
        <Testata indietro={{ back: '/strumenti', label: 'Palestra' }} sopra="Prova sul tuo corpo" titolo="Respiro e cuore"
          sotto="Il cuore non lo comandi. Il respiro sì." />

        {fase === 'intro' && (
          <>
            <Card>
              <p className="text-body text-app">
                Al cuore non puoi dire «rallenta». Al respiro sì: e il battito gli va dietro. Adesso lo vedi sul tuo cuore.
              </p>
              <ol className="mt-4 space-y-3">
                {[
                  'Siediti, il gomito appoggiato. Il polpastrello sulla fotocamera dietro, senza premere: la torcia si accende da sola.',
                  `Primo minuto: respira normale, come viene.`,
                  `Poi un minuto e mezzo con il respiro del Reset: naso ${INSPIRO_S} secondi, bocca ${ESPIRO_S}. Segui il cerchio.`,
                  'Alla fine vedi la differenza.',
                ].map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-500 text-label font-bold text-white tabular-nums" aria-hidden>{i + 1}</span>
                    <p className="text-body text-app leading-relaxed">{s}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-caption text-muted">Due minuti e mezzo. Non salviamo niente: l&apos;immagine resta sul telefono.</p>
            </Card>
            {fotocamera ? (
              <Button variant="primary" size="lg" fullWidth icon={<HeartPulse size={20} />} onClick={() => setFase('misura')}>Inizia</Button>
            ) : (
              <Banner tone="warn" title="Serve la fotocamera">Questo browser non dà accesso alla fotocamera. Prova dal telefono, con l&apos;app aperta.</Banner>
            )}
          </>
        )}

        {fase === 'misura' && (
          <MisuraBattito key={giro} durata={DURATA_S} compatto
            onAvvio={(ora) => setInizio(ora)}
            sopra={inizio != null ? <GuidaRespiro inizio={inizio} /> : null}
            onAnnulla={() => { setInizio(null); setFase('intro'); }}
            onFine={(esito) => {
              setRisultato(analizzaRespiroCuore(esito.campioni, ASSESTAMENTO_S));
              setFase('risultato');
            }} />
        )}

        {fase === 'risultato' && risultato && <Risultato r={risultato} onRifai={ricomincia} />}
      </div>
    </main>
  );
}

/** La guida durante la misura: respira normale, poi il cerchio che si gonfia in 4" e si sgonfia in 6". */
function GuidaRespiro({ inizio }: { inizio: number }) {
  const [stato, setStato] = useState<StatoGuida>(() => faseGuida(0, ASSESTAMENTO_S));
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = faseGuida((performance.now() - inizio) / 1000, ASSESTAMENTO_S);
      setStato((p) => (p.fase === s.fase && p.restano === s.restano ? p : s));
    }, 100);
    return () => window.clearInterval(id);
  }, [inizio]);

  const guidato = stato.fase === 'inspira' || stato.fase === 'espira';
  const scala = stato.fase === 'inspira' ? 1 : 0.55;
  const durata = stato.fase === 'inspira' ? INSPIRO_S : ESPIRO_S;
  return (
    <Card className="text-center">
      {stato.fase === 'assestamento' && <p className="text-title-3 font-semibold text-app">Tieni il dito fermo…</p>}
      {stato.fase === 'normale' && (
        <>
          <p className="text-title-2 font-bold text-app">Respira normale, come viene</p>
          <p className="mt-1 text-body-sm text-muted">Tra {stato.restano}&quot; il respiro del Reset</p>
        </>
      )}
      {stato.fase === 'avviso' && (
        <>
          <p className="text-title-2 font-bold text-app">Tra {stato.restano}&quot;: segui il cerchio</p>
          <p className="mt-1 text-body-sm text-muted">Naso {INSPIRO_S} secondi, bocca {ESPIRO_S}</p>
        </>
      )}
      {(guidato || stato.fase === 'avviso') && (
        <div className="mx-auto my-4 flex h-40 w-40 items-center justify-center">
          <div className="h-40 w-40 rounded-full bg-forest-500/25 ring-2 ring-forest-400"
            style={{ transform: `scale(${guidato ? scala : 0.55})`, transition: guidato ? `transform ${durata}s ease-in-out` : 'none' }} />
        </div>
      )}
      {guidato && (
        <p className="text-title-2 font-bold text-app">
          {stato.fase === 'inspira' ? 'Inspira dal naso' : 'Espira dalla bocca'} <span className="tabular-nums text-forest-300">{stato.restano}</span>
        </p>
      )}
      {stato.fase === 'fine' && <p className="text-title-3 font-semibold text-app">Fatto, tieni il dito ancora un attimo…</p>}
    </Card>
  );
}

function Risultato({ r, onRifai }: { r: RisultatoRespiroCuore; onRifai: () => void }) {
  const f = frasiRisultato(r);
  return (
    <>
      <Card variant={r.confrontabile ? 'accent' : 'warn'}>
        <p className="font-display text-title-2 font-bold text-app">{f.titolo}</p>
        {r.confrontabile && (
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <span />
            <span className="text-caption text-muted">Respiro normale</span>
            <span className="text-caption text-muted">Respiro 4-6</span>
            <span className="text-left text-body-sm text-muted">Battito</span>
            <span className="font-display text-title-2 font-bold tabular-nums text-app">{r.normale.bpm}</span>
            <span className="font-display text-title-2 font-bold tabular-nums text-app">{r.guidato.bpm}</span>
            <span className="text-left text-body-sm text-muted">Variabilità</span>
            <span className="font-display text-title-2 font-bold tabular-nums text-app">{r.normale.rmssd}</span>
            <span className="font-display text-title-2 font-bold tabular-nums text-forest-300">{r.guidato.rmssd}</span>
          </div>
        )}
        <div className="mt-3 space-y-2">
          {f.righe.map((x) => <p key={x} className="text-body text-app">{x}</p>)}
        </div>
      </Card>

      {r.punti.length > 20 && (
        <Card>
          <p className="text-body-sm font-semibold text-app">Il tuo battito, battito per battito</p>
          <GraficoBattito r={r} />
          <p className="mt-2 text-caption text-muted">Le fasce chiare sono gli inspiri: lì il battito sale, nell&apos;espiro scende.</p>
        </Card>
      )}

      <TitoloGruppo className="pt-2">Cosa vuol dire</TitoloGruppo>
      <Card>
        <div className="space-y-3 text-body text-app">
          <p>Il cuore non lo comandi: non puoi decidere il battito. Il respiro sì. Quando inspiri il cuore accelera un poco, quando espiri rallenta: lo fa da solo, ed è un segno che il corpo funziona bene.</p>
          <p>Respirando lento quell&apos;onda diventa grande e la variabilità sale: è il freno del corpo che lavora. Così, passando dal respiro, arrivi al battito.</p>
          <p>Con i pensieri succede lo stesso: un pensiero sotto pressione alza il battito anche da fermo, e tornare al respiro aiuta a riportarlo giù. È per questo che il Reset funziona anche in campo.</p>
        </div>
      </Card>

      <Button variant="secondary" fullWidth onClick={onRifai}>Rifallo</Button>
      <Button variant="ghost" fullWidth href="/strumenti">Torna alla Palestra</Button>
    </>
  );
}

/** Il grafico in SVG: battito per battito, il tratto normale in grigio, il 4-6 in verde con le fasce degli inspiri. */
function GraficoBattito({ r }: { r: RisultatoRespiroCuore }) {
  const W = 600, H = 220, P = 8;
  const da = r.inizioGuidato - NORMALE_S, a = r.inizioGuidato + GUIDATO_S;
  const bpm = r.punti.map((p) => p.bpm);
  const min = Math.floor(Math.min(...bpm) - 2), max = Math.ceil(Math.max(...bpm) + 2);
  const x = (t: number) => P + ((t - da) / (a - da)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const linea = (pts: typeof r.punti) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.bpm).toFixed(1)}`).join(' ');
  const inspiri: number[] = [];
  for (let t = r.inizioGuidato; t < a; t += RESPIRO_S) inspiri.push(t);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-48 w-full" role="img" aria-label="Il battito battito per battito: con il respiro 4-6 sale e scende a ogni respiro">
      {inspiri.map((t) => (
        <rect key={t} x={x(t)} y={P} width={x(t + INSPIRO_S) - x(t)} height={H - 2 * P} fill="var(--color-mente)" opacity={0.12} />
      ))}
      <line x1={x(r.inizioGuidato)} x2={x(r.inizioGuidato)} y1={P} y2={H - P} stroke="var(--color-divider)" strokeDasharray="4 4" />
      <path d={linea(r.punti.filter((p) => p.t < r.inizioGuidato))} fill="none" stroke="var(--color-text-muted)" strokeWidth={2} />
      <path d={linea(r.punti.filter((p) => p.t >= r.inizioGuidato))} fill="none" stroke="var(--color-mente)" strokeWidth={2.5} />
      <text x={x(da) + 4} y={H - P - 4} fontSize={18} fill="var(--color-text-muted)">normale</text>
      <text x={x(r.inizioGuidato) + 6} y={H - P - 4} fontSize={18} fill="var(--color-text-muted)">4-6</text>
      <text x={W - P} y={P + 16} fontSize={16} textAnchor="end" fill="var(--color-text-muted)">{max}</text>
      <text x={W - P} y={H - P - 4} fontSize={16} textAnchor="end" fill="var(--color-text-muted)">{min}</text>
    </svg>
  );
}
