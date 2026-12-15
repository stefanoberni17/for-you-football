'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { HeartPulse } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import MisuraBattito from '@/components/MisuraBattito';
import { AVVISO_NON_MEDICO } from '@/lib/battito';
import { ASSESTAMENTO_S } from '@/components/MisuraBattito';
import { Banner, Button, Card, Testata, TitoloGruppo } from '@/components/ui';
import {
  analizzaTratto, confronta, ESPIRO_S, faseGuida, frasiRisultato, frasiTratto, GUIDATO_S, INSPIRO_S, NORMALE_S, RESPIRO_S,
  type MisuraTratto, type PuntoIstante, type RisultatoRespiroCuore, type StatoGuida, type Tratto,
} from '@/lib/respiroCuore';

/**
 * «Respiro e cuore» (15/12, Ste: «facciamo solo 1 per ora; mettiamo come esempio che controllando respiro e pensieri
 * si controlla anche il battito in maniera indiretta»). Due misure staccate, che si fanno anche separate e in
 * qualunque ordine (Ste: «li terrei staccati i 2 tipi di respiro… che si possono anche fare separati»): un minuto di
 * respiro normale, un minuto e mezzo con il respiro del Reset seguendo il cerchio. Ogni misura ha il suo risultato;
 * con tutte e due il confronto e due grafici battito per battito, sulla stessa scala. Restano solo nella pagina. Calcoli in `lib/respiroCuore.ts`. Niente si salva.
 */

const nessunCambio = () => () => {};
const conFotocamera = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

const MISURE: { tratto: Tratto; titolo: string; durata: string; testo: string }[] = [
  { tratto: 'normale', titolo: 'Respiro normale', durata: '1 minuto', testo: 'Respira come viene: non contare, non rallentare.' },
  { tratto: 'guidato', titolo: 'Respiro del Reset', durata: '1 minuto e mezzo', testo: `Naso ${INSPIRO_S} secondi, bocca ${ESPIRO_S}, seguendo il cerchio.` },
];

export default function RespiroCuorePage() {
  const router = useRouter();
  const fotocamera = useSyncExternalStore(nessunCambio, conFotocamera, () => true);
  const [inMisura, setInMisura] = useState<Tratto | null>(null);
  const [inizio, setInizio] = useState<number | null>(null);
  const [fatte, setFatte] = useState<Partial<Record<Tratto, MisuraTratto>>>({});
  const [giro, setGiro] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { if (!session) router.push('/login'); });
  }, [router]);

  const misura = (t: Tratto) => { setInizio(null); setGiro((g) => g + 1); setInMisura(t); window.scrollTo(0, 0); };
  const n = fatte.normale, g = fatte.guidato;
  const confronto = n && g ? confronta(n, g) : null;

  return (
    <main className="min-h-screen bg-app pt-safe px-4 pb-tabbar-lg">
      <div className="mx-auto max-w-xl space-y-4">
        <Testata indietro={{ back: '/strumenti', label: 'Palestra' }} sopra="Prova sul tuo corpo" titolo="Respiro e cuore"
          sotto="Il cuore non lo comandi. Il respiro sì." />

        {inMisura ? (
          <MisuraBattito key={giro} durata={inMisura === 'normale' ? NORMALE_S : GUIDATO_S} compatto
            onAvvio={(ora) => setInizio(ora)}
            sopra={inizio != null ? <GuidaRespiro inizio={inizio} tratto={inMisura} /> : null}
            onAnnulla={() => { setInizio(null); setInMisura(null); }}
            onFine={(esito) => {
              const m = analizzaTratto(esito.campioni, ASSESTAMENTO_S, inMisura);
              setFatte((f) => ({ ...f, [inMisura]: m }));
              setInMisura(null);
              window.scrollTo(0, 0);
            }} />
        ) : (
          <>
            {!n && !g && (
              <Card>
                <p className="text-body text-app">
                  Al cuore non puoi dire «rallenta». Al respiro sì: e il battito gli va dietro. Adesso lo vedi sul tuo cuore.
                </p>
                <p className="mt-3 text-body text-app">
                  Siediti, il gomito appoggiato, il polpastrello sulla fotocamera dietro senza premere: la torcia si accende da sola.
                  Le due misure le fai quando vuoi, anche una sola.
                </p>
                <p className="mt-3 text-body text-app">
                  È solo un esempio, per vedere con i tuoi occhi che il respiro agisce sul corpo. Non c&apos;è un numero giusto da fare: ognuno ha i suoi, conta come cambiano quando cambi il respiro.
                </p>
                <p className="mt-3 text-caption text-muted">Per vedere la differenza fanne una dopo l&apos;altra, prima il respiro normale. Non salviamo niente: l&apos;immagine resta sul telefono.</p>
                <p className="mt-2 text-caption text-faint">{AVVISO_NON_MEDICO}</p>
              </Card>
            )}

            {confronto && <Confronto r={confronto} />}

            {!fotocamera && (
              <Banner tone="warn" title="Serve la fotocamera">Questo browser non dà accesso alla fotocamera. Prova dal telefono, con l&apos;app aperta.</Banner>
            )}

            {MISURE.map((x) => (
              <SchedaMisura key={x.tratto} {...x} fatta={fatte[x.tratto]} conConfronto={!!confronto}
                primaria={!fatte[x.tratto] && (x.tratto === 'normale' || !!n)}
                disabilitata={!fotocamera} onMisura={() => misura(x.tratto)} />
            ))}

            {(n || g) && <CosaVuolDire />}
            {(n || g) && <Button variant="ghost" fullWidth href="/strumenti">Torna alla Palestra</Button>}
          </>
        )}
      </div>
    </main>
  );
}

/** Una misura: cosa fare, il bottone, e quando è fatta il suo risultato (con il grafico se non c'è il confronto). */
function SchedaMisura({ tratto, titolo, durata, testo, fatta, conConfronto, primaria, disabilitata, onMisura }: {
  tratto: Tratto; titolo: string; durata: string; testo: string; fatta?: MisuraTratto; conConfronto: boolean; primaria: boolean;
  disabilitata: boolean; onMisura: () => void;
}) {
  const f = fatta ? frasiTratto(fatta) : null;
  return (
    <Card variant={fatta && !fatta.buona ? 'warn' : 'default'}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-title-3 font-semibold text-app">{titolo}</p>
        <p className="text-caption text-muted">{durata}</p>
      </div>
      {!fatta && <p className="mt-1 text-body-sm text-muted">{testo}</p>}
      {fatta && f && (
        <>
          {fatta.buona ? (
            <div className="mt-2 flex items-baseline gap-6">
              <p><span className="font-display text-title-1 font-bold tabular-nums text-app">{fatta.battito.bpm}</span> <span className="text-body-sm text-muted">al minuto</span></p>
              <p><span className="font-display text-title-1 font-bold tabular-nums text-app">{fatta.battito.rmssd}</span> <span className="text-body-sm text-muted">variabilità</span></p>
            </div>
          ) : (
            <p className="mt-1 text-body-sm font-semibold text-app">{f.titolo}</p>
          )}
          {!conConfronto && f.righe.map((x) => <p key={x} className="mt-2 text-body-sm text-app">{x}</p>)}
          {!conConfronto && fatta.buona && fatta.punti.length > 20 && (
            <GraficoBattito punti={fatta.punti} durata={tratto === 'normale' ? NORMALE_S : GUIDATO_S}
              min={Math.floor(Math.min(...fatta.punti.map((p) => p.bpm)) - 2)} max={Math.ceil(Math.max(...fatta.punti.map((p) => p.bpm)) + 2)}
              colore={tratto === 'normale' ? 'var(--color-text-muted)' : 'var(--color-mente)'} inspiri={tratto === 'guidato'} pieno
              etichetta={`Il battito battito per battito: ${titolo.toLowerCase()}`} />
          )}
        </>
      )}
      <div className="mt-3">
        <Button variant={primaria ? 'primary' : 'secondary'} fullWidth icon={<HeartPulse size={18} />} disabled={disabilitata} onClick={onMisura}>
          {fatta ? 'Rifalla' : 'Misura'}
        </Button>
      </div>
    </Card>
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

/** Con tutte e due le misure: il confronto e i due grafici sulla stessa scala. */
function Confronto({ r }: { r: RisultatoRespiroCuore }) {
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
      {r.confrontabile && r.punti.normale.length > 20 && r.punti.guidato.length > 20 && <Grafici r={r} />}
    </>
  );
}

function CosaVuolDire() {
  return (
    <>
      <TitoloGruppo className="pt-2">Cosa vuol dire</TitoloGruppo>
      <Card>
        <div className="space-y-3 text-body text-app">
          <p>Il cuore non lo comandi: non puoi decidere il battito. Il respiro sì. Quando inspiri il cuore accelera un poco, quando espiri rallenta: lo fa da solo, ed è un segno che il corpo funziona bene.</p>
          <p>Respirando lento quell&apos;onda diventa grande e la variabilità sale: è il freno del corpo che lavora. Così, passando dal respiro, arrivi al battito.</p>
          <p>Con i pensieri succede lo stesso: un pensiero sotto pressione alza il battito anche da fermo, e tornare al respiro aiuta a riportarlo giù. È per questo che il Reset funziona anche in campo.</p>
          <p>Questi numeri non sono un voto: non c&apos;è un battito giusto né una variabilità giusta, ognuno ha i suoi e cambiano da un giorno all&apos;altro. Qui servono solo a vedere che il respiro arriva al cuore.</p>
          <p>Misurata al mattino, sempre allo stesso modo e con il respiro normale, la variabilità racconta anche come recuperi: dopo giorni pesanti o poco sonno tende a scendere sotto il tuo solito. Per questo c&apos;è la misura del battito in Home: conta l&apos;andamento nel tempo, non il numero di un giorno.</p>
        </div>
        <p className="mt-4 text-caption text-faint">È solo un esempio. {AVVISO_NON_MEDICO}</p>
      </Card>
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
function GraficoBattito({ punti, durata, min, max, colore, inspiri, pieno, etichetta }: {
  punti: PuntoIstante[]; durata: number; min: number; max: number; colore: string; inspiri?: boolean; pieno?: boolean; etichetta: string;
}) {
  const H = 160, P = 8, PX_S = 6;
  const W = durata * PX_S + 2 * P;
  const x = (t: number) => P + t * PX_S;
  const y = (v: number) => H - P - ((v - min) / (max - min || 1)) * (H - 2 * P);
  const linea = punti.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.bpm).toFixed(1)}`).join(' ');
  const fasce: number[] = [];
  if (inspiri) for (let t = 0; t < durata; t += RESPIRO_S) fasce.push(t);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-auto" style={{ width: pieno ? '100%' : `${(W / (GUIDATO_S * PX_S + 2 * P)) * 100}%` }} role="img" aria-label={etichetta}>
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
