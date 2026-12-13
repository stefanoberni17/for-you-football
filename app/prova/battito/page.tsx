'use client';

import { useState } from 'react';
import { Copy, HeartPulse, RotateCcw } from 'lucide-react';
import { CANALI } from '@/lib/battito';
import MisuraBattito, { type EsitoBattito } from '@/components/MisuraBattito';
import { Banner, Button, Card, Chip, Testata } from '@/components/ui';

/**
 * Pagina di prova del battito e della variabilità del battito (13/12, Ste: «prepara la pagina di prova del battito»).
 * La misura è `components/MisuraBattito.tsx`, la stessa del check-in del mattino; qui niente viene salvato e i numeri
 * si copiano con il segnale grezzo, per provare l'app su telefoni diversi. Non è linkata: si apre a mano su /prova/battito.
 */

type Fase = 'pronto' | 'misura' | 'fine';
const DURATE = [30, 60, 90];
/** Il segnale grezzo nei numeri copiati: lo stesso passo di MisuraBattito */
const GREZZO_HZ = 20;

export default function ProvaBattitoPage() {
  const [fase, setFase] = useState<Fase>('pronto');
  const [durata, setDurata] = useState(60);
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
          <Card>
            <ol className="list-decimal space-y-2 pl-5 text-body text-app">
              <li>Siediti e stai fermo, respira normale.</li>
              <li>Si apre la fotocamera: appoggia il dito sull&apos;obiettivo, senza premere, e guarda l&apos;immagine. Quando è tutta rossa e l&apos;onda pulsa regolare, premi «Il dito è a posto».</li>
              <li>Tieni il dito fermo fino alla fine. I primi 5 secondi non contano.</li>
              <li>Se hai un orologio o una fascia cardio, segna il loro battito e la loro variabilità nello stesso momento.</li>
            </ol>
          </Card>
          <div className="space-y-2">
            <p className="text-body-sm text-muted">Quanto dura la misura</p>
            <div className="flex gap-2">
              {DURATE.map((d) => <Chip key={d} selected={durata === d} onClick={() => setDurata(d)}>{d} secondi</Chip>)}
            </div>
          </div>
          <Button variant="primary" size="lg" fullWidth icon={<HeartPulse size={20} />} onClick={() => { setCopiato(false); setFase('misura'); }}>Apri la fotocamera</Button>
        </>
      )}

      {fase === 'misura' && (
        <MisuraBattito durata={durata} mostraDiagnosi
          onFine={(e) => { setEsito(e); setFase('fine'); }}
          onAnnulla={() => setFase('pronto')} />
      )}

      {fase === 'fine' && esito && (() => { const analisi = esito.analisi; const risultato = analisi.risultato; return (
        <>
          {risultato.bpm == null ? (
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
            <p className="text-body text-app">Confronta con l&apos;orologio o la fascia: il battito dovrebbe stare entro 2-3 al minuto. La variabilità cambia di più tra uno strumento e l&apos;altro: conta che vada nella stessa direzione.</p>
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
