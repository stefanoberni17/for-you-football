'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Circle, Square } from 'lucide-react';
import { Banner, Button, Card, Chip } from '@/components/ui';
import { controlloInquadratura, type Inquadratura, type SpazioSalto } from '@/lib/testVideo';

/**
 * La fotocamera dell'app (13/12, Ste: «per l'app non è meglio registrare direttamente in app?»). Chiede al browser
 * più fotogrammi possibile e dice quanti ne dà davvero: serve a sapere se registrare dentro l'app basta per i tempi
 * a terra, o se per drop jump e pogo resta il Rallentatore del telefono. Poi il video registrato va all'analisi.
 */
const CONTO_SECONDI = 5;
/** Il controllo dell'inquadratura sull'anteprima, ogni tanto (ms) */
const CONTROLLO_OGNI_MS = 600;
/** La guida a voce (14/12, Ste: «uno mentre posiziona il telefono non guarda lo schermo»): ti vede bene per così (ms)
 *  di fila → parte il conto alla rovescia da solo */
const GUIDA_OK_MS = 2000;
/** Quante volte di fila il controllo deve vedere la stessa cosa prima che la voce la dica */
const GUIDA_CONFERME = 2;
/** La stessa indicazione si ripete dopo così (ms), una nuova si dice subito */
const GUIDA_RIPETI_MS = 4500;
/** Dopo così (ms) senza mai vederti bene la guida si ferma e lo dice */
const GUIDA_MAX_MS = 90000;
/** Se il controllo non risponde (il modello non si carica) dopo così (ms) si parte lo stesso */
const GUIDA_SENZA_CONTROLLO_MS = 12000;

/** Una frase ad alta voce, in italiano. Una correzione interrompe quella prima; con `coda` aspetta che finisca
 *  (la frase d'inizio non va tagliata da «Ti vedo») */
function parla(testo: string, coda = false) {
  try {
    const s = window.speechSynthesis;
    if (!s) return;
    if (!coda) s.cancel();
    const u = new SpeechSynthesisUtterance(testo);
    u.lang = 'it-IT';
    u.rate = 1.05;
    const voce = s.getVoices().find((v) => v.lang?.toLowerCase().startsWith('it'));
    if (voce) u.voice = voce;
    s.speak(u);
  } catch { /* senza voce */ }
}

export default function RegistraVideo({ onVideo, secondi = 10, vista, spazio, prova = false, etichetta, istruzioni }: {
  onVideo: (f: File, nota: string) => void;
  /** quanto dura la registrazione: si ferma da sola */
  secondi?: number;
  /** con la vista il telefono controlla prima di partire che il corpo sia tutto dentro, di lato o di fronte */
  vista?: 'lato' | 'fronte';
  /** nei salti lo spazio da lasciare sopra la testa e sotto i piedi (`TestVideo.spazio`) */
  spazio?: SpazioSalto;
  /** senza la guida: come mettere il telefono, al posto della frase sul corpo intero (la caviglia si gira da vicino) */
  istruzioni?: string;
  /** la pagina di prova: fotogrammi, risoluzione e conteggi a vista */
  prova?: boolean;
  etichetta?: string;
}) {
  const REGISTRAZIONE_SECONDI = secondi;
  const [stato, setStato] = useState<'chiusa' | 'apro' | 'pronta' | 'guida' | 'conto' | 'registro' | 'errore'>('chiusa');
  const [conto, setConto] = useState(0);
  const [torcia, setTorcia] = useState(false);
  const [restano, setRestano] = useState(0);
  // risoluzione bassa: meno lavoro per il telefono, può tenere 60 regolari (13/12, Ste: «non ci sono soluzioni migliori?»)
  const [bassa, setBassa] = useState(false);
  // i fotogrammi dell'anteprima contati per 2 secondi: dicono se la fotocamera è regolare prima di registrare
  const [anteprima, setAnteprima] = useState<{ fps: number; ritardi: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [info, setInfo] = useState<{ fps: number | null; max: number | null; w: number | null; h: number | null } | null>(null);
  const [messaggio, setMessaggio] = useState('');
  const [inquadratura, setInquadratura] = useState<Inquadratura | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const pezzi = useRef<Blob[]>([]);

  const chiudi = useCallback(() => {
    timer.current.forEach(clearTimeout); timer.current = [];
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStato('chiusa');
  }, []);
  useEffect(() => () => { timer.current.forEach(clearTimeout); streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  // il controllo dell'inquadratura sull'anteprima (14/12): corpo tutto dentro, di lato o di fronte. Anche durante il
  // conto alla rovescia, così chi si sta mettendo in posizione sente se va bene
  useEffect(() => {
    if (!vista || (stato !== 'pronta' && stato !== 'guida' && stato !== 'conto')) return;
    let vivo = true, giro: ReturnType<typeof setTimeout> | null = null;
    const controlla = async () => {
      const v = videoRef.current;
      try {
        const mod = await import('@/lib/tracciamentoVideo');
        if (!vivo || !v) return;
        const p = await mod.posaDalVivo(v);
        if (vivo && v.videoWidth) setInquadratura(controlloInquadratura(p, v.videoWidth, v.videoHeight, vista, spazio));
      } catch { /* senza controllo */ }
      if (vivo) giro = setTimeout(controlla, CONTROLLO_OGNI_MS);
    };
    controlla();
    return () => { vivo = false; if (giro) clearTimeout(giro); };
  }, [stato, vista, spazio]);

  // La guida a voce: dice cosa sistemare (dal punto di vista di chi è lontano), accende la luce del flash quando ti
  // vede bene (la fotocamera dietro guarda te, quindi la luce la vedi) e dopo 2 secondi buoni parte da sola
  // `ultima`/`volte`: una cosa si dice (e la partenza si annulla) solo se il controllo la vede due volte di fila, così un
  // fotogramma letto male non fa cambiare idea alla voce
  const guida = useRef({ da: 0, okDa: null as number | null, detto: '', quando: 0, luce: false, ultima: '', volte: 0 });
  const luce = (accesa: boolean) => {
    const g = guida.current, track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torcia || g.luce === accesa) return;
    g.luce = accesa;
    track.applyConstraints({ advanced: [{ torch: accesa } as MediaTrackConstraintSet] }).catch(() => {});
  };
  useEffect(() => {
    if (stato !== 'guida') return;
    const g = guida.current, ora = Date.now();
    if (!inquadratura) {
      if (ora - g.da > GUIDA_SENZA_CONTROLLO_MS) { parla('Parto lo stesso.'); luce(false); avviaConto(); }
      return;
    }
    const chiave = inquadratura.ok ? 'ok' : inquadratura.voce;
    if (chiave === g.ultima) g.volte++; else { g.ultima = chiave; g.volte = 1; }
    const stabile = g.volte >= GUIDA_CONFERME;
    if (inquadratura.ok) {
      if (g.okDa == null) {
        if (!stabile) return;
        g.okDa = ora;
        luce(true);
        bip(90, 1320); setTimeout(() => bip(90, 1320), 160);
        parla(inquadratura.voce, true); g.detto = inquadratura.voce; g.quando = ora;
      } else if (ora - g.okDa >= GUIDA_OK_MS) { luce(false); parla(`Perfetto. Parto tra ${CONTO_SECONDI}.`, true); avviaConto(); }
      return;
    }
    if (ora - g.da > GUIDA_MAX_MS) { parla('Non ti vedo bene. Torna al telefono.'); luce(false); setStato('pronta'); return; }
    if (!stabile) return;
    g.okDa = null;
    luce(false);
    if (inquadratura.voce !== g.detto || ora - g.quando > GUIDA_RIPETI_MS) { parla(inquadratura.voce); g.detto = inquadratura.voce; g.quando = ora; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inquadratura, stato]);
  // se la guida non riceve controlli (il modello non si carica) si parte lo stesso dopo un po'
  const ultimaInq = useRef<Inquadratura | null>(null);
  useEffect(() => { ultimaInq.current = inquadratura; }, [inquadratura]);
  useEffect(() => {
    if (stato !== 'guida') return;
    const t = setTimeout(() => { if (!ultimaInq.current) { parla('Parto lo stesso.'); avviaConto(); } }, GUIDA_SENZA_CONTROLLO_MS + 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stato]);

  /** Il tocco su «Avvia» con la guida: sblocca suono e voce (iPhone vuole un gesto), poi metti giù il telefono */
  const avviaGuida = () => {
    try { audio.current = audio.current ?? new AudioContext(); audio.current.resume().catch(() => {}); } catch { /* senza suono */ }
    guida.current = { da: Date.now(), okDa: null, detto: '', quando: 0, luce: false, ultima: '', volte: 0 };
    setInquadratura(null);
    parla('Metti giù il telefono e vai in posizione. Ti dico io cosa sistemare.');
    setStato('guida');
  };

  const apri = async (bassaRis = bassa) => {
    setStato('apro'); setMessaggio(''); setAnteprima(null);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, frameRate: { ideal: 240 }, width: { ideal: bassaRis ? 640 : 1280 }, height: { ideal: bassaRis ? 480 : 720 } },
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as { frameRate?: { max?: number } };
      const max = caps.frameRate?.max ?? null;
      // se la fotocamera dice di poter andare più veloce, si chiede il massimo
      // almeno 60 se la fotocamera li ha: con poca luce l'iPhone scende da solo a 30 (13/12, il drop jump in casa la sera)
      if (max && (track.getSettings().frameRate ?? 0) < max) {
        try { await track.applyConstraints({ frameRate: { min: Math.min(60, max), ideal: max } }); }
        catch { try { await track.applyConstraints({ frameRate: { ideal: max } }); } catch { /* resta quello che c'è */ } }
      }
      const capsT = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
      setTorcia(!!capsT.torch);
      const st = track.getSettings();
      setInfo({ fps: st.frameRate ?? null, max, w: st.width ?? null, h: st.height ?? null });
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}); }
      setStato('pronta');
      misuraAnteprima();
    } catch {
      setMessaggio('Non riesco ad aprire la fotocamera: controlla il permesso nelle impostazioni del browser.');
      setStato('errore');
    }
  };

  const misuraAnteprima = () => {
    const v = videoRef.current as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (n: number, m: { presentedFrames: number }) => void) => number }) | null;
    if (!v?.requestVideoFrameCallback) return;
    const tempi: number[] = [];
    let primo: { t: number; f: number } | null = null;
    const giro = (now: number, m: { presentedFrames: number }) => {
      if (!streamRef.current) return;
      if (!primo) primo = { t: now, f: m.presentedFrames };
      tempi.push(now);
      if (now - primo.t < 2000) { v.requestVideoFrameCallback!(giro); return; }
      const fps = ((m.presentedFrames - primo.f) / (now - primo.t)) * 1000;
      const d = tempi.slice(1).map((t, i) => t - tempi[i]).sort((a, b) => a - b);
      const med = d[Math.floor(d.length / 2)] ?? 0;
      const ritardi = d.length ? Math.round((d.filter((x) => x > med * 1.6).length / d.length) * 100) : 0;
      setAnteprima({ fps: Math.round(fps), ritardi });
    };
    // mezzo secondo per assestarsi, poi 2 secondi di conto
    timer.current.push(setTimeout(() => v.requestVideoFrameCallback!(giro), 500));
  };

  // il flash e il bip del conto alla rovescia (13/12, Ste: «il timer che parte dopo 5 secondi, con il flash che dà
  // il conteggio e l'inizio»): un lampo corto a ogni secondo, uno lungo quando parte la registrazione
  const lampo = (ms: number) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torcia) return;
    track.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }).catch(() => {});
    timer.current.push(setTimeout(() => { track.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet] }).catch(() => {}); }, ms));
  };
  const audio = useRef<AudioContext | null>(null);
  const bip = (ms: number, hz: number) => {
    try {
      const ctx = audio.current; if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz; g.gain.value = 0.3; o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + ms / 1000);
    } catch { /* senza suono */ }
  };

  const avviaConto = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') { setMessaggio('Questo browser non sa registrare il video.'); setStato('errore'); return; }
    try { audio.current = audio.current ?? new AudioContext(); audio.current.resume().catch(() => {}); } catch { /* senza suono */ }
    setStato('conto');
    for (let k = 0; k < CONTO_SECONDI; k++) {
      timer.current.push(setTimeout(() => { setConto(CONTO_SECONDI - k); lampo(150); bip(120, 880); }, k * 1000));
    }
    timer.current.push(setTimeout(() => { lampo(700); bip(500, 1320); registra(); }, CONTO_SECONDI * 1000));
  };

  /** Conta i fotogrammi dell'anteprima da adesso: la funzione che torna dice quanti al secondo e quanti in ritardo */
  const contaFotogrammi = () => {
    const v = videoRef.current as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (n: number, m: { presentedFrames: number }) => void) => number }) | null;
    const tempi: number[] = [];
    let primo: number | null = null, ultimo = 0, attivo = true;
    const giro = (now: number, m: { presentedFrames: number }) => {
      if (!attivo) return;
      if (primo == null) primo = m.presentedFrames;
      ultimo = m.presentedFrames; tempi.push(now);
      v?.requestVideoFrameCallback?.(giro);
    };
    v?.requestVideoFrameCallback?.(giro);
    return () => {
      attivo = false;
      if (tempi.length < 10 || primo == null) return null;
      const durata = tempi[tempi.length - 1] - tempi[0];
      const d = tempi.slice(1).map((t, i) => t - tempi[i]).sort((a, b) => a - b);
      const med = d[Math.floor(d.length / 2)];
      return { fps: Math.round(((ultimo - primo) / durata) * 1000), ritardi: Math.round((d.filter((x) => x > med * 1.6).length / d.length) * 100) };
    };
  };

  const registra = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const tipo = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported?.(t));
    // qualità più bassa: meno lavoro per il telefono (13/12: l'anteprima era a 60 regolari, il video registrato no)
    const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo, videoBitsPerSecond: 2_500_000 } : undefined);
    // i fotogrammi che la fotocamera dà mentre si registra, contati sull'anteprima
    const conti = contaFotogrammi();
    pezzi.current = [];
    rec.ondataavailable = (e) => { if (e.data.size) pezzi.current.push(e.data); };
    rec.onstop = () => {
      const mime = rec.mimeType || tipo || 'video/mp4';
      const blob = new Blob(pezzi.current, { type: mime });
      chiudi();
      const c = conti();
      const nota = c ? `durante la registrazione la fotocamera dava ${c.fps} al secondo, ${c.ritardi <= 5 ? 'regolari' : `irregolari (${c.ritardi} % in ritardo)`}; ${mime}, ${(blob.size / 1e6).toFixed(1)} MB` : `${mime}, ${(blob.size / 1e6).toFixed(1)} MB`;
      onVideo(new File([blob], `registrato.${mime.includes('mp4') ? 'mp4' : 'webm'}`, { type: mime }), nota);
    };
    recRef.current = rec;
    rec.start();
    setStato('registro');
    if (vista) setTimeout(() => parla('Via.'), 50);
    // si ferma da sola: chi fa il test è lontano dal telefono
    for (let k = 0; k <= REGISTRAZIONE_SECONDI; k++) {
      timer.current.push(setTimeout(() => setRestano(REGISTRAZIONE_SECONDI - k), k * 1000));
    }
    timer.current.push(setTimeout(() => { if (rec.state === 'recording') { lampo(150); bip(300, 660); rec.stop(); if (vista) parla('Fatto. Puoi tornare al telefono.'); } }, REGISTRAZIONE_SECONDI * 1000));
  };

  if (stato === 'chiusa' || stato === 'errore') {
    return (
      <>
        <Button variant={prova ? 'secondary' : 'primary'} fullWidth icon={<Camera size={18} />} onClick={() => apri()}>{etichetta ?? 'Registra qui, con la fotocamera dell\'app'}</Button>
        {stato === 'errore' && <Banner tone="danger" title="Fotocamera">{messaggio}</Banner>}
      </>
    );
  }
  return (
    <Card>
      <video ref={videoRef} playsInline muted autoPlay className="w-full rounded-btn bg-black" />
      {stato === 'guida' && (
        <p className="mt-2 rounded-btn bg-surface-2 px-3 py-2 text-body text-app">
          Ti guido a voce. Quando ti vedo bene {torcia ? 'si accende la luce del flash, ' : ''}senti due bip e dopo 2 secondi parte il conto alla rovescia.
        </p>
      )}
      {vista && stato !== 'apro' && stato !== 'registro' && (
        <p className={`mt-2 rounded-btn px-3 py-2 text-body font-semibold ${inquadratura?.ok ? 'bg-forest-500/15 text-forest-300' : 'bg-warning/15 text-warning'}`}>
          {inquadratura?.frase ?? 'Controllo l\'inquadratura…'}
        </p>
      )}
      {prova && <p className="mt-2 text-body text-app">
        {stato === 'apro' || !info ? 'Apro la fotocamera…'
          : `La fotocamera dell'app dà ${info.fps ? Math.round(info.fps) : '?'} fotogrammi al secondo${info.max ? ` (al massimo ${Math.round(info.max)})` : ''}${info.w && info.h ? ` · ${info.w}×${info.h}` : ''}.`}
      </p>}
      {prova && stato !== 'apro' && (
        <p className="text-body-sm text-muted">
          {anteprima ? `Contati nell'anteprima: ${anteprima.fps} al secondo, ${anteprima.ritardi <= 5 ? 'regolari' : `irregolari (${anteprima.ritardi} % in ritardo)`}.` : 'Conto i fotogrammi dell\'anteprima…'}
        </p>
      )}
      {prova && (stato === 'pronta' || stato === 'apro') && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip selected={!bassa} onClick={() => { if (!bassa) return; setBassa(false); apri(false); }}>Risoluzione alta</Chip>
          <Chip selected={bassa} onClick={() => { if (bassa) return; setBassa(true); apri(true); }}>Bassa (640×480)</Chip>
        </div>
      )}
      {stato === 'conto' && <p className="mt-2 text-center font-display text-display font-bold tabular-nums text-app">{conto}</p>}
      <p className="mt-1 text-caption text-muted">
        {vista
          ? <>Premi Avvia, appoggia il telefono e vai in posizione: ti dico a voce cosa sistemare (tieni la suoneria attiva e il volume alto). Quando ti vedo bene parte da solo, con {torcia ? 'un lampo' : 'un bip'} a ogni secondo e {torcia ? 'uno lungo' : 'uno lungo'} quando registra. Si ferma dopo {REGISTRAZIONE_SECONDI} secondi e il video va all&apos;analisi.</>
          : <>{istruzioni ?? 'Telefono fermo e appoggiato, tutto il corpo e i piedi dentro, tanta luce (con poca luce il telefono rallenta).'} Premi Avvia e
            mettiti in posizione: {torcia ? 'il flash lampeggia' : 'un bip suona'} a ogni secondo, {torcia ? 'un lampo lungo' : 'un bip lungo'} quando parte.
            Si ferma da sola dopo {REGISTRAZIONE_SECONDI} secondi (o quando premi Ferma) e il video va all&apos;analisi.</>}
      </p>
      <div className="mt-3 flex gap-2">
        {stato === 'registro'
          ? <Button variant="primary" fullWidth icon={<Square size={18} />} onClick={() => recRef.current?.stop()}>Ferma e analizza ({restano}&quot;)</Button>
          : vista
            ? <Button variant="primary" fullWidth icon={<Circle size={18} />} disabled={stato !== 'pronta'} onClick={avviaGuida}>
                {stato === 'conto' ? `Parte tra ${conto}…` : stato === 'guida' ? 'Ti sto guardando…' : 'Avvia, ti guido a voce'}
              </Button>
            : <Button variant="primary" fullWidth icon={<Circle size={18} />} disabled={stato !== 'pronta'} onClick={avviaConto}>
                {stato === 'conto' ? `Parte tra ${conto}…` : `Avvia (parte tra ${CONTO_SECONDI} secondi)`}
              </Button>}
        <Button variant="ghost" onClick={() => { try { window.speechSynthesis?.cancel(); } catch { /* niente */ } luce(false); if (recRef.current?.state === 'recording') { recRef.current.onstop = null; recRef.current.stop(); } setStato('chiusa'); chiudi(); }}>Chiudi</Button>
      </div>
    </Card>
  );
}
