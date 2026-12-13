'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, HeartPulse, RotateCcw } from 'lucide-react';
import { analizzaBattito, ditoSullaCamera, type Campione, type RisultatoBattito } from '@/lib/battito';
import { Banner, Button, Card, Chip, Testata } from '@/components/ui';

/**
 * Pagina di prova del battito e della variabilità del battito (13/12, Ste: «prepara la pagina di prova del battito»).
 * Il dito copre la fotocamera posteriore e la torcia; si legge il rosso medio dell'immagine a ogni fotogramma e
 * `lib/battito.ts` trova i battiti. Niente viene salvato: serve a vedere sul telefono di Ste se la torcia si accende
 * dal browser e se i numeri tengono contro un orologio o una fascia cardio, prima di metterlo nel check-in.
 * Non è linkata dall'app: si apre a mano su /prova/battito.
 */

type Fase = 'pronto' | 'avvio' | 'misura' | 'fine' | 'errore';
const DURATE = [30, 60, 90];
const ASSESTAMENTO_S = 5; // i primi secondi non contano: il dito si assesta e la fotocamera regola la luce

export default function ProvaBattitoPage() {
  const [fase, setFase] = useState<Fase>('pronto');
  const [durata, setDurata] = useState(60);
  const [errore, setErrore] = useState('');
  const [torcia, setTorcia] = useState<'accesa' | 'non disponibile' | null>(null);
  const [secondi, setSecondi] = useState(0);
  const [dito, setDito] = useState(true);
  const [live, setLive] = useState<number | null>(null);
  const [risultato, setRisultato] = useState<RisultatoBattito | null>(null);
  const [copiato, setCopiato] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const graficoRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const campioniRef = useRef<Campione[]>([]);
  const inizioRef = useRef<number | null>(null);
  const attivoRef = useRef(false);
  const ultimoLiveRef = useRef(0);
  const ditoRef = useRef(true);
  const secondiRef = useRef(0);

  const ferma = useCallback(() => {
    attivoRef.current = false;
    streamRef.current?.getTracks().forEach((t) => t.stop()); // fermare la traccia spegne anche la torcia
    streamRef.current = null;
  }, []);

  useEffect(() => () => ferma(), [ferma]);

  const disegna = useCallback(() => {
    const c = graficoRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);
    const tutti = campioniRef.current;
    if (tutti.length < 10) return;
    const fine = tutti[tutti.length - 1].t;
    const ultimi = tutti.filter((x) => x.t > fine - 6);
    const vals = ultimi.map((x) => -x.v);
    const min = Math.min(...vals), max = Math.max(...vals);
    const span = max - min || 1;
    ctx.strokeStyle = '#2dd17a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ultimi.forEach((x, i) => {
      const px = ((x.t - (fine - 6)) / 6) * w;
      const py = h - ((vals[i] - min) / span) * (h - 8) - 4;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }, []);

  const finisci = useCallback(() => {
    ferma();
    const campioni = campioniRef.current.filter((x) => x.t >= ASSESTAMENTO_S);
    setRisultato(analizzaBattito(campioni));
    setFase('fine');
  }, [ferma]);

  const inizia = useCallback(async () => {
    setErrore('');
    setRisultato(null);
    setLive(null);
    setSecondi(0);
    setCopiato(false);
    campioniRef.current = [];
    inizioRef.current = null;
    ditoRef.current = true;
    secondiRef.current = 0;
    setDito(true);
    setFase('avvio');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      // La torcia: Android Chrome da tempo, iPhone da poco e con qualche bug. Si prova e si dice com'è andata.
      let accesa = false;
      try {
        const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
        if (caps.torch) {
          await track.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] });
          accesa = true;
        }
      } catch { accesa = false; }
      setTorcia(accesa ? 'accesa' : 'non disponibile');

      const video = videoRef.current;
      if (!video) throw new Error('video');
      video.srcObject = stream;
      await video.play();

      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 30;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('canvas');

      attivoRef.current = true;
      setFase('misura');

      const leggi = (tempoS: number) => {
        if (!attivoRef.current) return;
        if (inizioRef.current == null) inizioRef.current = tempoS;
        const t = tempoS - inizioRef.current;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const { data } = ctx.getImageData(10, 7, 20, 16); // il centro dell'immagine
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
        const n = data.length / 4;
        r /= n; g /= n; b /= n;
        const ok = ditoSullaCamera(r, g, b);
        if (ok !== ditoRef.current) { ditoRef.current = ok; setDito(ok); }
        campioniRef.current.push({ t, v: r });
        if (Math.floor(t) !== secondiRef.current) { secondiRef.current = Math.floor(t); setSecondi(secondiRef.current); }
        if (t - ultimoLiveRef.current >= 1 && t > ASSESTAMENTO_S + 8) {
          ultimoLiveRef.current = t;
          const recenti = campioniRef.current.filter((x) => x.t > t - 10);
          setLive(analizzaBattito(recenti).bpm);
        }
        disegna();
        if (t >= durata + ASSESTAMENTO_S) { finisci(); return; }
        prossimo();
      };

      type ConCallback = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number };
      const v = video as ConCallback;
      const prossimo = () => {
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((_now, meta) => leggi(meta.mediaTime));
        else requestAnimationFrame((now) => leggi(now / 1000));
      };
      ultimoLiveRef.current = 0;
      prossimo();
    } catch (e) {
      ferma();
      const nome = (e as { name?: string })?.name;
      setErrore(nome === 'NotAllowedError'
        ? 'Il permesso per la fotocamera è stato negato. Dalle impostazioni del browser riattivalo per questo sito, poi riprova.'
        : 'Non sono riuscito ad aprire la fotocamera su questo telefono.');
      setFase('errore');
    }
  }, [durata, ferma, finisci, disegna]);

  const testoRisultato = (r: RisultatoBattito) => [
    `Prova battito For You Football, ${new Date().toLocaleString('it-IT')}`,
    `Battito: ${r.bpm ?? '-'} al minuto`,
    `Variabilità (RMSSD): ${r.rmssd ?? '-'} ms · SDNN: ${r.sdnn ?? '-'} ms`,
    `Battiti trovati: ${r.battiti} · intervalli tenuti: ${r.rr.length} · scartati: ${r.scartati} · qualità: ${r.qualita}`,
    `Durata: ${r.durata} s · fotogrammi al secondo: ${r.fps} · torcia: ${torcia ?? '-'}`,
    `Telefono: ${typeof navigator !== 'undefined' ? navigator.userAgent : ''}`,
    `Intervalli (ms): ${r.rr.join(' ')}`,
  ].join('\n');

  const copia = async () => {
    if (!risultato) return;
    try { await navigator.clipboard.writeText(testoRisultato(risultato)); setCopiato(true); } catch { setCopiato(false); }
  };

  const mancanti = Math.max(0, durata + ASSESTAMENTO_S - secondi);

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 pb-tabbar-lg pt-6">
      <Testata titolo="Battito dal dito" sopra="Pagina di prova" sotto="Niente viene salvato. Serve a vedere se funziona sul tuo telefono." />

      {/* Il video serve solo a leggere i colori: resta piccolo e coperto dal dito */}
      <video ref={videoRef} playsInline muted aria-hidden
        className={fase === 'avvio' || fase === 'misura' ? 'h-16 w-12 rounded-btn object-cover' : 'h-px w-px opacity-0'} />

      {(fase === 'pronto' || fase === 'errore') && (
        <>
          <Card>
            <ol className="list-decimal space-y-2 pl-5 text-body text-app">
              <li>Siediti e stai fermo, respira normale.</li>
              <li>Appoggia il polpastrello dell&apos;indice sulla fotocamera posteriore e sulla torcia, senza premere.</li>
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
          {fase === 'errore' && <Banner tone="danger" title="La fotocamera non si è aperta">{errore}</Banner>}
          <Button variant="primary" size="lg" fullWidth icon={<HeartPulse size={20} />} onClick={inizia}>Inizia la misura</Button>
        </>
      )}

      {(fase === 'avvio' || fase === 'misura') && (
        <>
          <Card variant="accent">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-body-sm text-muted">{secondi < ASSESTAMENTO_S ? 'Assestamento…' : 'Misura in corso'}</p>
                <p className="font-display text-display font-bold text-app">{live ?? '…'} <span className="text-title-3 font-semibold text-muted">al minuto</span></p>
              </div>
              <p className="text-title-2 font-semibold text-forest-300">{mancanti}&quot;</p>
            </div>
            <canvas ref={graficoRef} width={600} height={140} className="mt-3 h-24 w-full rounded-btn bg-surface-2" />
            <p className="mt-2 text-caption text-muted">Torcia: {torcia ?? '…'}</p>
          </Card>
          {!dito && fase === 'misura' && (
            <Banner tone="warn" title="Non vedo il dito">Copri bene la fotocamera e la torcia con il polpastrello, senza premere.</Banner>
          )}
          <Button variant="secondary" fullWidth onClick={finisci}>Ferma qui</Button>
        </>
      )}

      {fase === 'fine' && risultato && (
        <>
          {risultato.bpm == null ? (
            <Banner tone="warn" title="Segnale troppo debole">
              Non ho trovato abbastanza battiti puliti. Riprova tenendo il dito più fermo{torcia === 'non disponibile' ? ', vicino a una luce forte' : ''}.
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
              <p className="text-body-sm text-muted">{risultato.durata} secondi · {risultato.fps} fotogrammi al secondo · torcia {torcia}</p>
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
      )}
    </main>
  );
}
