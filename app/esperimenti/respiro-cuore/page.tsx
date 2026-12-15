'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { HeartPulse } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import MisuraBattito from '@/components/MisuraBattito';
import { ASSESTAMENTO_S } from '@/components/MisuraBattito';
import { Banner, Button, Card, Testata, TitoloGruppo } from '@/components/ui';
import type { Campione, RisultatoBattito } from '@/lib/battito';
import {
  analizzaNormale, analizzaRespiroCuore, ESPIRO_S, faseGuida, frasiRisultato, GUIDATO_S, INSPIRO_S, misuraBuona, NORMALE_S,
  RESPIRO_S, type PuntoIstante, type RisultatoRespiroCuore, type StatoGuida, type Tratto,
} from '@/lib/respiroCuore';

/**
 * «Respiro e cuore» (15/12, Ste: «facciamo solo 1 per ora; mettiamo come esempio che controllando respiro e pensieri
 * si controlla anche il battito in maniera indiretta»). Due misure staccate (Ste: «li terrei staccati i 2 tipi di
 * respiro»): un minuto di respiro normale, una pausa con il primo numero, poi un minuto e mezzo con il respiro del
 * Reset seguendo il cerchio; alla fine il confronto e due grafici battito per battito, sulla stessa scala. Calcoli in `lib/respiroCuore.ts`. Niente si salva.
 */

const nessunCambio = () => () => {};
const conFotocamera = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

type Passo = 'intro' | 'normale' | 'pausa' | 'guidato' | 'risultato';

export default function RespiroCuorePage() {
  const router = useRouter();
  const fotocamera = useSyncExternalStore(nessunCambio, conFotocamera, () => true);
  const [passo, setPasso] = useState<Passo>('intro');
  const [inizio, setInizio] = useState<number | null>(null);
  const [campioniNormale, setCampioniNormale] = useState<Campione[] | null>(null);
  const [primo, setPrimo] = useState<RisultatoBattito | null>(null);
  const [risultato, setRisultato] = useState<RisultatoRespiroCuore | null>(null);
  const [giro, setGiro] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { if (!session) router.push('/login'); });
  }, [router]);

  const vaiA = (p: Passo) => { setInizio(null); setGiro((g) => g + 1); setPasso(p); };
  const ricomincia = () => { setRisultato(null); setPrimo(null); setCampioniNormale(null); vaiA('normale'); };

  return (
    <main className="min-h-screen bg-app pt-safe px-4 pb-tabbar-lg">
      <div className="mx-auto max-w-xl space-y-4">
        <Testata indietro={{ back: '/strumenti', label: 'Palestra' }} sopra="Prova sul tuo corpo" titolo="Respiro e cuore"
          sotto="Il cuore non lo comandi. Il respiro sì." />

        {passo === 'intro' && (
          <>
            <Card>
              <p className="text-body text-app">
                Al cuore non puoi dire «rallenta». Al respiro sì: e il battito gli va dietro. Adesso lo vedi sul tuo cuore.
              </p>
              <ol className="mt-4 space-y-3">
                {[
                  'Siediti, il gomito appoggiato. Il polpastrello sulla fotocamera dietro, senza premere: la torcia si accende da sola.',
                  'Prima misura, un minuto: respira normale, come viene.',
                  `Poi una pausa. Quando sei pronto, seconda misura: un minuto e mezzo con il respiro del Reset, naso ${INSPIRO_S} secondi e bocca ${ESPIRO_S}. Segui il cerchio.`,
                  'Alla fine vedi la differenza.',
                ].map((x, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-500 text-label font-bold text-white tabular-nums" aria-hidden>{i + 1}</span>
                    <p className="text-body text-app leading-relaxed">{x}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-caption text-muted">Due misure, una alla volta. Non salviamo niente: l&apos;immagine resta sul telefono.</p>
            </Card>
            {fotocamera ? (
              <Button variant="primary" size="lg" fullWidth icon={<HeartPulse size={20} />} onClick={() => vaiA('normale')}>Inizia la prima misura</Button>
            ) : (
              <Banner tone="warn" title="Serve la fotocamera">Questo browser non dà accesso alla fotocamera. Prova dal telefono, con l&apos;app aperta.</Banner>
            )}
          </>
        )}

        {passo === 'normale' && (
          <MisuraBattito key={giro} durata={NORMALE_S} compatto
            onAvvio={(ora) => setInizio(ora)}
            sopra={inizio != null ? <GuidaRespiro inizio={inizio} tratto="normale" /> : null}
            onAnnulla={() => vaiA('intro')}
            onFine={(esito) => {
              setCampioniNormale(esito.campioni);
              setPrimo(analizzaNormale(esito.campioni, ASSESTAMENTO_S));
              setPasso('pausa');
            }} />
        )}

        {passo === 'pausa' && primo && (
          misuraBuona(primo) ? (
            <>
              <Card variant="accent">
                <p className="text-caption text-muted">Prima misura · respiro normale</p>
                <div className="mt-2 flex items-baseline gap-6">
                  <p><span className="font-display text-display font-bold tabular-nums text-app">{primo.bpm}</span> <span className="text-body-sm text-muted">al minuto</span></p>
                  <p><span className="font-display text-title-1 font-bold tabular-nums text-app">{primo.rmssd}</span> <span className="text-body-sm text-muted">variabilità</span></p>
                </div>
              </Card>
              <Card>
                <p className="text-title-3 font-semibold text-app">Adesso il respiro del Reset</p>
                <p className="mt-2 text-body text-app">
                  Un minuto e mezzo: naso {INSPIRO_S} secondi, bocca {ESPIRO_S}. Il cerchio si gonfia quando inspiri e si sgonfia quando espiri: vai con lui, senza forzare.
                </p>
                <p className="mt-2 text-body-sm text-muted">Rimetti il dito sulla fotocamera e parti quando sei pronto.</p>
              </Card>
              <Button variant="primary" size="lg" fullWidth icon={<HeartPulse size={20} />} onClick={() => vaiA('guidato')}>Inizia il respiro del Reset</Button>
              <Button variant="ghost" fullWidth onClick={() => vaiA('normale')}>Rifai la prima misura</Button>
            </>
          ) : (
            <>
              <Banner tone="warn" title="Il segnale non era abbastanza pulito">
                Per il confronto serve una prima misura pulita. Appoggia il dito senza premere e tieni la mano ferma, magari con il gomito sul tavolo.
              </Banner>
              <Button variant="primary" size="lg" fullWidth onClick={() => vaiA('normale')}>Rifai la prima misura</Button>
            </>
          )
        )}

        {passo === 'guidato' && (
          <MisuraBattito key={giro} durata={GUIDATO_S} compatto
            onAvvio={(ora) => setInizio(ora)}
            sopra={inizio != null ? <GuidaRespiro inizio={inizio} tratto="guidato" /> : null}
            onAnnulla={() => { setInizio(null); setPasso('pausa'); }}
            onFine={(esito) => {
              setRisultato(analizzaRespiroCuore(campioniNormale ?? [], esito.campioni, ASSESTAMENTO_S));
              setPasso('risultato');
            }} />
        )}

        {passo === 'risultato' && risultato && <Risultato r={risultato} onRifai={ricomincia} />}
      </div>
    </main>
  );
}

/** La guida durante una misura: «respira normale» con i secondi, oppure il cerchio che si gonfia in 4" e si sgonfia in 6". */
function GuidaRespiro({ inizio, tratto }: { inizio: number; tratto: Tratto }) {
  const [stato, setStato] = useState<StatoGuida>(() => faseGuida(0, ASSESTAMENTO_S, tratto));
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = faseGuida((performance.now() - inizio) / 1000, ASSESTAMENTO_S, tratto);
      setStato((p) => (p.fase === s.fase && p.restano === s.restano ? p : s));
    }, 100);
    return () => window.clearInterval(id);
  }, [inizio, tratto]);

  const guidato = stato.fase === 'inspira' || stato.fase === 'espira';
  const scala = stato.fase === 'inspira' ? 1 : 0.55;
  const durata = stato.fase === 'inspira' ? INSPIRO_S : ESPIRO_S;
  return (
    <Card className="text-center">
      {stato.fase === 'assestamento' && (
        <>
          <p className="text-title-3 font-semibold text-app">Tieni il dito fermo…</p>
          {tratto === 'guidato' && <p className="mt-1 text-body-sm text-muted">Al via segui il cerchio: naso {INSPIRO_S}, bocca {ESPIRO_S}</p>}
        </>
      )}
      {stato.fase === 'normale' && (
        <>
          <p className="text-title-2 font-bold text-app">Respira normale, come viene</p>
          <p className="mt-1 text-body-sm text-muted tabular-nums">Ancora {stato.restano}&quot;</p>
        </>
      )}
      {tratto === 'guidato' && stato.fase !== 'fine' && (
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

      {r.punti.normale.length > 20 && r.punti.guidato.length > 20 && <Grafici r={r} />}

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

/** I due grafici, uno per misura, sulla stessa scala del battito: così l'onda del 4-6 si confronta a occhio. */
function Grafici({ r }: { r: RisultatoRespiroCuore }) {
  const bpm = [...r.punti.normale, ...r.punti.guidato].map((p) => p.bpm);
  const min = Math.floor(Math.min(...bpm) - 2), max = Math.ceil(Math.max(...bpm) + 2);
  return (
    <Card>
      <p className="text-body-sm font-semibold text-app">Il tuo battito, battito per battito</p>
      <p className="mt-3 text-caption text-muted">Respiro normale</p>
      <GraficoBattito punti={r.punti.normale} durata={NORMALE_S} min={min} max={max} colore="var(--color-text-muted)"
        etichetta="Il battito battito per battito con il respiro normale" />
      <p className="mt-3 text-caption text-muted">Respiro del Reset, 4-6</p>
      <GraficoBattito punti={r.punti.guidato} durata={GUIDATO_S} min={min} max={max} colore="var(--color-mente)" inspiri
        etichetta="Il battito battito per battito con il respiro 4-6: sale e scende a ogni respiro" />
      <p className="mt-2 text-caption text-muted">Stessa scala per tutti e due. Le fasce chiare sono gli inspiri: lì il battito sale, nell&apos;espiro scende.</p>
    </Card>
  );
}

/** Un grafico in SVG: battito per battito di una misura, con le fasce degli inspiri se è il 4-6. La larghezza segue la durata. */
function GraficoBattito({ punti, durata, min, max, colore, inspiri, etichetta }: {
  punti: PuntoIstante[]; durata: number; min: number; max: number; colore: string; inspiri?: boolean; etichetta: string;
}) {
  const H = 160, P = 8, PX_S = 6;
  const W = durata * PX_S + 2 * P;
  const x = (t: number) => P + t * PX_S;
  const y = (v: number) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const linea = punti.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.bpm).toFixed(1)}`).join(' ');
  const fasce: number[] = [];
  if (inspiri) for (let t = 0; t < durata; t += RESPIRO_S) fasce.push(t);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-auto" style={{ width: `${(W / (GUIDATO_S * PX_S + 2 * P)) * 100}%` }} role="img" aria-label={etichetta}>
      {fasce.map((t) => (
        <rect key={t} x={x(t)} y={P} width={INSPIRO_S * PX_S} height={H - 2 * P} fill="var(--color-mente)" opacity={0.12} />
      ))}
      <line x1={P} x2={W - P} y1={H - P} y2={H - P} stroke="var(--color-divider)" />
      <path d={linea} fill="none" stroke={colore} strokeWidth={2.5} />
      <text x={W - P} y={P + 14} fontSize={14} textAnchor="end" fill="var(--color-text-muted)">{max}</text>
      <text x={W - P} y={H - P - 4} fontSize={14} textAnchor="end" fill="var(--color-text-muted)">{min}</text>
    </svg>
  );
}
