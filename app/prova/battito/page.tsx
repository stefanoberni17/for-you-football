'use client';

import { useState } from 'react';
import { Copy, HeartPulse, RotateCcw } from 'lucide-react';
import { battitoA, battitoNelTempo, CANALI, spostaPunti, type PuntoBattito } from '@/lib/battito';
import MisuraBattito, { type EsitoBattito } from '@/components/MisuraBattito';
import { Banner, Button, Card, Chip, Testata } from '@/components/ui';

/**
 * Pagina di prova del battito e della variabilità del battito (13/12, Ste: «prepara la pagina di prova del battito»).
 * La misura è `components/MisuraBattito.tsx`, la stessa del check-in del mattino; qui niente viene salvato e i numeri
 * si copiano con il segnale grezzo, per provare l'app su telefoni diversi. Non è linkata: si apre a mano su /prova/battito.
 */

type Fase = 'pronto' | 'misura' | 'fine';
type Modo = 'riposo' | 'recupero';
const DURATE: Record<Modo, number[]> = { riposo: [30, 60, 90], recupero: [90, 120] };
/** Dopo lo sforzo il battito cambia subito: due soli secondi di assestamento */
const ASSESTAMENTO_RECUPERO = 2;
/** Il segnale grezzo nei numeri copiati: lo stesso passo di MisuraBattito */
const GREZZO_HZ = 20;

/** Il battito ogni 5 secondi, una linea semplice (asse dal minimo al massimo della misura) */
function CurvaBattito({ punti }: { punti: PuntoBattito[] }) {
  if (punti.length < 2) return null;
  const w = 600, h = 140, pad = 8;
  const t0 = punti[0].t, t1 = punti[punti.length - 1].t;
  const min = Math.min(...punti.map((p) => p.bpm)), max = Math.max(...punti.map((p) => p.bpm));
  const x = (t: number) => pad + ((t - t0) / Math.max(1, t1 - t0)) * (w - 2 * pad);
  const y = (b: number) => h - pad - ((b - min) / Math.max(1, max - min)) * (h - 2 * pad);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-3 h-24 w-full rounded-btn bg-surface-2" role="img" aria-label="Il battito nel recupero">
      <polyline fill="none" stroke="#2dd17a" strokeWidth={3} points={punti.map((p) => `${x(p.t)},${y(p.bpm)}`).join(' ')} />
      <text x={pad + 4} y={18} fill="currentColor" className="text-muted" fontSize={20}>{max}</text>
      <text x={pad + 4} y={h - 12} fill="currentColor" className="text-muted" fontSize={20}>{min}</text>
    </svg>
  );
}

export default function ProvaBattitoPage() {
  const [fase, setFase] = useState<Fase>('pronto');
  const [modo, setModo] = useState<Modo>('riposo');
  const [durata, setDurata] = useState(60);
  const [curva, setCurva] = useState<PuntoBattito[]>([]);
  const [esito, setEsito] = useState<EsitoBattito | null>(null);
  const [copiato, setCopiato] = useState(false);

  const testoRisultato = (e: EsitoBattito) => { const a = e.analisi; const r = a.risultato; return [
    `Prova battito For You Football, ${new Date().toLocaleString('it-IT')}`,
    `Battito: ${r.bpm ?? '-'} al minuto`,
    `Variabilità (RMSSD): ${r.rmssd ?? '-'} ms · SDNN: ${r.sdnn ?? '-'} ms`,
    `Battiti trovati: ${r.battiti} · intervalli tenuti: ${r.rr.length} · scartati: ${r.scartati} · qualità: ${r.qualita}`,
    `Durata: ${r.durata} s · fotogrammi al secondo: ${r.fps} · torcia: ${e.torcia ?? '-'}`,
    `Fotocamera: ${e.fotocamera || '-'} · colore usato: ${a.canale} · orologio: ${a.orologio}`,
    `Per colore: ${CANALI.map((c) => `${c} ${a.tutti[c].bpm ?? '-'} bpm (${a.tutti[c].rr.length} tenuti, ${a.tutti[c].scartati} scartati, ${a.tutti[c].battiti} picchi)`).join(' · ')}`,
    `Segnale: ${e.diagnosi || '-'}`,
    `Telefono: ${typeof navigator !== 'undefined' ? navigator.userAgent : ''}`,
    ...(modo === 'recupero' ? [
      `Recupero: misura partita ${e.ritardoS} s dopo l'apertura della fotocamera; i secondi sotto sono dall'apertura (= fine dello sforzo)`,
      `Battito ogni 5 s (secondi: battito): ${curva.map((p) => `${p.t}: ${p.bpm}`).join(' · ')}`,
      `A 60 s: ${battitoA(curva, 60) ?? '-'} · a 90 s: ${battitoA(curva, 90) ?? '-'}`,
    ] : []),
    `Intervalli (ms): ${r.rr.join(' ')}`,
    `Segnale ${a.canale}, ${GREZZO_HZ} al secondo: ${a.grezzo}`,
  ].join('\n'); };

  const copia = async () => {
    if (!esito) return;
    try { await navigator.clipboard.writeText(testoRisultato(esito)); setCopiato(true); } catch { setCopiato(false); }
  };

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 pb-tabbar-lg pt-6">
      <Testata titolo="Battito dal dito" sopra="Pagina di prova" sotto="Niente viene salvato. Serve a vedere se funziona sul tuo telefono." />

      {fase === 'pronto' && (
        <>
          <div className="flex gap-2">
            <Chip selected={modo === 'riposo'} onClick={() => { setModo('riposo'); setDurata(60); }}>A riposo</Chip>
            <Chip selected={modo === 'recupero'} onClick={() => { setModo('recupero'); setDurata(90); }}>Recupero dopo lo sforzo</Chip>
          </div>
          {modo === 'recupero' ? (
          <Card>
            <ol className="list-decimal space-y-2 pl-5 text-body text-app">
              <li>Prima della serie apri questa pagina e tienila pronta. Se la prima volta hai scelto l&apos;obiettivo, lo ricorda.</li>
              <li>Appena finisci la serie premi «Apri la fotocamera» (da lì contano i secondi) e metti subito il dito: la misura parte da sola appena lo vede fermo.</li>
              <li>Resta fermo, seduto o in piedi, e respira come ti viene. Il dito appoggiato, senza premere: dopo lo sforzo la mano trema, fai del tuo meglio.</li>
              <li>Se hai un orologio o una fascia, guarda il battito all&apos;inizio e alla fine.</li>
            </ol>
          </Card>
          ) : (
          <Card>
            <ol className="list-decimal space-y-2 pl-5 text-body text-app">
              <li>Siediti e stai fermo, respira normale.</li>
              <li>Si apre la fotocamera: appoggia il dito sull&apos;obiettivo, senza premere, e guarda l&apos;immagine. Quando è tutta rossa e l&apos;onda pulsa regolare, premi «Il dito è a posto».</li>
              <li>Tieni il dito fermo fino alla fine. I primi 5 secondi non contano.</li>
              <li>Se hai un orologio o una fascia cardio, segna il loro battito e la loro variabilità nello stesso momento.</li>
            </ol>
          </Card>
          )}
          <div className="space-y-2">
            <p className="text-body-sm text-muted">Quanto dura la misura</p>
            <div className="flex gap-2">
              {DURATE[modo].map((d) => <Chip key={d} selected={durata === d} onClick={() => setDurata(d)}>{d} secondi</Chip>)}
            </div>
          </div>
          <Button variant="primary" size="lg" fullWidth icon={<HeartPulse size={20} />} onClick={() => { setCopiato(false); setFase('misura'); }}>Apri la fotocamera</Button>
        </>
      )}

      {fase === 'misura' && (
        <MisuraBattito durata={durata} mostraDiagnosi
          {...(modo === 'recupero' ? { assestamento: ASSESTAMENTO_RECUPERO, avvioAutomatico: true } : {})}
          onFine={(e) => { setEsito(e); setCurva(modo === 'recupero' ? spostaPunti(battitoNelTempo(e.campioni), e.ritardoS) : []); setFase('fine'); }}
          onAnnulla={() => setFase('pronto')} />
      )}

      {fase === 'fine' && esito && (() => { const analisi = esito.analisi; const risultato = analisi.risultato; return (
        <>
          {modo === 'recupero' && curva.length > 0 ? (() => {
            const primo = curva[0];
            const valori = [
              { v: primo.bpm, l: `il primo, a ${primo.t}"` },
              ...[60, 90].map((t) => { const b = battitoA(curva, t); return { v: b, l: `a ${t === 60 ? '1\'' : '1\'30"'}${b != null ? ` (${b <= primo.bpm ? '−' : '+'}${Math.abs(primo.bpm - b)})` : ''}` }; }),
            ];
            return (
            <Card variant="accent">
              <p className="text-body-sm text-muted">Recupero, dalla fine dello sforzo</p>
              <div className="mt-1 grid grid-cols-3 gap-3">
                {valori.map((x) => (
                  <div key={x.l}>
                    <p className="font-display text-title-1 font-bold text-app tabular-nums">{x.v ?? '–'}</p>
                    <p className="text-caption text-muted">{x.l}</p>
                  </div>
                ))}
              </div>
              <CurvaBattito punti={curva} />
              <p className="mt-2 text-body-sm text-muted">
                I secondi contano da quando hai premuto «Apri la fotocamera»: il dito era a posto dopo {esito.ritardoS}&quot;. Prima lo metti, prima c&apos;è il primo valore. · {risultato.fps} fotogrammi al secondo · torcia {esito.torcia}
              </p>
            </Card>
          ); })() : risultato.bpm == null ? (
            <Banner tone="warn" title="Segnale troppo debole">
              Non ho trovato abbastanza battiti puliti. Riprova tenendo il dito più fermo{esito.torcia === 'non disponibile' ? ', vicino a una luce forte' : ''}. Premi anche «Copia i numeri» e incollali a Claude: dicono cosa ha visto la fotocamera.
            </Banner>
          ) : (
            <Card variant="accent">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-body-sm text-muted">Battito</p>
                  <p className="font-display text-display font-bold text-app">{risultato.bpm}</p>
                  <p className="text-caption text-muted">al minuto</p>
                </div>
                <div>
                  <p className="text-body-sm text-muted">Variabilità (RMSSD)</p>
                  <p className="font-display text-display font-bold text-app">{risultato.rmssd ?? '–'}</p>
                  <p className="text-caption text-muted">millisecondi</p>
                </div>
              </div>
              <p className="mt-3 text-body-sm text-muted">
                Qualità {risultato.qualita} · {risultato.rr.length} intervalli tenuti, {risultato.scartati} scartati · SDNN {risultato.sdnn ?? '–'} ms
              </p>
              <p className="text-body-sm text-muted">{risultato.durata} secondi · {risultato.fps} fotogrammi al secondo · torcia {esito.torcia} · colore {analisi.canale}</p>
            </Card>
          )}
          <Card>
            <p className="text-body text-app">{modo === 'recupero'
              ? 'Confronta con l\'orologio o la fascia il battito all\'inizio e alla fine: dovrebbero stare entro 3-4 al minuto.'
              : <>Confronta con l&apos;orologio o la fascia: il battito dovrebbe stare entro 2-3 al minuto. La variabilità cambia di più tra uno strumento e l&apos;altro: conta che vada nella stessa direzione.</>}</p>
          </Card>
          <div className="flex gap-2">
            <Button variant="primary" fullWidth icon={<RotateCcw size={18} />} onClick={() => setFase('pronto')}>Rifai</Button>
            <Button variant="secondary" fullWidth icon={<Copy size={18} />} onClick={copia}>{copiato ? 'Copiato' : 'Copia i numeri'}</Button>
          </div>
        </>
      ); })()}
    </main>
  );
}
