'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { HeartPulse } from 'lucide-react';
import { ampiezzaSegnale, CANALI, ditoSullaCamera, migliorCanale, ricampiona, type Campione, type Canale } from '@/lib/battito';
import { Banner, Button, Card, Chip } from '@/components/ui';

/**
 * La misura del battito dal dito sulla fotocamera (13/12): apre la fotocamera dietro con la torcia, fa sistemare il dito
 * guardando l'immagine e l'onda, poi misura per `durata` secondi più 5 di assestamento e chiama `onFine`.
 * I conti stanno in `lib/battito.ts`. La usano il check-in del mattino (`DailyCheckinModal`) e la pagina di prova
 * `/prova/battito`. La fotocamera scelta resta sul telefono (`battito.fotocamera`).
 */

const CHIAVE_FOTOCAMERA = 'battito.fotocamera';

type Fase = 'avvio' | 'posiziona' | 'misura' | 'errore';
type Fotocamera = { id: string; nome: string };
/** Un fotogramma: l'ora del telefono, l'ora del fotogramma secondo la fotocamera, i tre colori medi. */
type Fotogramma = { tMuro: number; tCam: number | null; r: number; g: number; b: number };
export type Analisi = ReturnType<typeof migliorCanale> & { orologio: 'fotocamera' | 'telefono'; grezzo: string };
/** Il segnale grezzo nei numeri copiati: 20 valori al secondo, scarto dalla media con un decimale. */
const GREZZO_HZ = 20;
const NOMI_CANALE: Record<Canale, string> = { rosso: 'R', verde: 'G', blu: 'B' };
export const ASSESTAMENTO_S = 5; // i primi secondi non contano: il dito si assesta e la fotocamera regola la luce

// L'ora del fotogramma data dalla fotocamera è più precisa, ma su alcuni telefoni resta ferma o salta:
// si usa solo se scorre come l'orologio del telefono.
function canaliDa(fotogrammi: Fotogramma[]) {
  const cam = fotogrammi.filter((f) => f.tCam != null);
  let orologio: Analisi['orologio'] = 'telefono';
  if (cam.length === fotogrammi.length && fotogrammi.length > 20) {
    const spanMuro = fotogrammi[fotogrammi.length - 1].tMuro - fotogrammi[0].tMuro;
    const spanCam = (cam[cam.length - 1].tCam as number) - (cam[0].tCam as number);
    let crescente = 0;
    for (let i = 1; i < cam.length; i++) if ((cam[i].tCam as number) > (cam[i - 1].tCam as number)) crescente++;
    if (spanMuro > 0 && Math.abs(spanCam / spanMuro - 1) < 0.1 && crescente >= 0.9 * (cam.length - 1)) orologio = 'fotocamera';
  }
  const t = (f: Fotogramma) => (orologio === 'fotocamera' ? (f.tCam as number) : f.tMuro);
  const canali: Record<Canale, Campione[]> = {
    rosso: fotogrammi.map((f) => ({ t: t(f), v: f.r })),
    verde: fotogrammi.map((f) => ({ t: t(f), v: f.g })),
    blu: fotogrammi.map((f) => ({ t: t(f), v: f.b })),
  };
  return { canali, orologio };
}

function descriviSegnale(fotogrammi: Fotogramma[]) {
  if (fotogrammi.length < 30) return '';
  const { canali } = canaliDa(fotogrammi);
  const medie = CANALI.map((c) => `${NOMI_CANALE[c]} ${Math.round(canali[c].reduce((a, x) => a + x.v, 0) / canali[c].length)}`).join(' ');
  const onde = CANALI.map((c) => `${NOMI_CANALE[c]} ${ampiezzaSegnale(canali[c]).toFixed(2)}`).join(' ');
  return `colori ${medie} · battito visibile ${onde}`;
}

export interface EsitoBattito {
  analisi: Analisi;
  /** I campioni del colore usato, con l'orologio scelto (per seguire il battito nel tempo) */
  campioni: Campione[];
  /** Secondi da quando si è aperta la fotocamera a quando è partita la misura */
  ritardoS: number;
  torcia: 'accesa' | 'non disponibile' | null;
  fotocamera: string;
  diagnosi: string;
}

export default function MisuraBattito({ durata = 60, onFine, onAnnulla, mostraDiagnosi = false, compatto = false, assestamento = ASSESTAMENTO_S, avvioAutomatico = false, onAvvio, sopra }: {
  durata?: number;
  /** Secondi iniziali che non contano (il dito si assesta, la fotocamera regola la luce) */
  assestamento?: number;
  /** Dopo lo sforzo non c'è tempo: la misura parte da sola appena vede il dito per 2 secondi */
  avvioAutomatico?: boolean;
  onFine: (esito: EsitoBattito) => void;
  onAnnulla: () => void;
  /** I colori e quanto pulsa ciascuno: per la pagina di prova */
  mostraDiagnosi?: boolean;
  /** Il consiglio su dove mettere il dito chiuso (check-in) */
  compatto?: boolean;
  /** Quando parte la misura (ora di `performance.now()`): l'esperimento «Respiro e cuore» ci aggancia la guida del respiro */
  onAvvio?: (ora: number) => void;
  /** Mostrato sopra il battito durante la misura (la guida del respiro) */
  sopra?: ReactNode;
}) {
  const [fase, setFase] = useState<Fase>('avvio');
  const [errore, setErrore] = useState('');
  const [torcia, setTorcia] = useState<'accesa' | 'non disponibile' | null>(null);
  const [secondi, setSecondi] = useState(0);
  const [dito, setDito] = useState(true);
  const [live, setLive] = useState<number | null>(null);
  const [diagnosi, setDiagnosi] = useState('');
  const [fotocamere, setFotocamere] = useState<Fotocamera[]>([]);
  const [fotocamera, setFotocamera] = useState<string | null>(null); // deviceId scelto
  const [nomeFotocamera, setNomeFotocamera] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const graficoRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const campioniRef = useRef<Fotogramma[]>([]);
  const canaleRef = useRef<Canale>('rosso');
  const inizioRef = useRef<number | null>(null);
  const attivoRef = useRef(false);
  const ultimoLiveRef = useRef(0);
  const ditoRef = useRef(true);
  const secondiRef = useRef(0);
  const misuraRef = useRef(false); // false = si sistema il dito, true = si misura
  const torciaRef = useRef<EsitoBattito['torcia']>(null);
  const nomeRef = useRef('');
  const apertaRef = useRef(0);      // quando si è aperta la fotocamera (ms)
  const ritardoRef = useRef(0);
  const ditoDaRef = useRef<number | null>(null); // da quando vede il dito, per l'avvio automatico
  const onFineRef = useRef(onFine);
  onFineRef.current = onFine;
  const onAvvioRef = useRef(onAvvio);
  onAvvioRef.current = onAvvio;

  // Ogni apertura ha il suo numero: se nel frattempo ne parte un'altra (o si chiude), quella vecchia si ritira
  const giroRef = useRef(0);

  const ferma = useCallback(() => {
    giroRef.current++;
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
    const fine = tutti[tutti.length - 1].tMuro;
    const ultimi = tutti.filter((x) => x.tMuro > fine - 6);
    const k = canaleRef.current === 'rosso' ? 'r' : canaleRef.current === 'verde' ? 'g' : 'b';
    const vals = ultimi.map((x) => -x[k]);
    const min = Math.min(...vals), max = Math.max(...vals);
    const span = max - min || 1;
    ctx.strokeStyle = '#2dd17a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ultimi.forEach((x, i) => {
      const px = ((x.tMuro - (fine - 6)) / 6) * w;
      const py = h - ((vals[i] - min) / span) * (h - 8) - 4;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }, []);

  const finisci = useCallback(() => {
    ferma();
    const fotogrammi = campioniRef.current.filter((x) => x.tMuro >= assestamento);
    const { canali, orologio } = canaliDa(fotogrammi);
    const scelta = migliorCanale(canali);
    const { y } = ricampiona(canali[scelta.canale], GREZZO_HZ);
    const media = y.length ? y.reduce((a, b) => a + b, 0) / y.length : 0;
    const grezzo = y.map((v) => (v - media).toFixed(1)).join(' ');
    onFineRef.current({
      analisi: { ...scelta, orologio, grezzo }, campioni: canali[scelta.canale], ritardoS: ritardoRef.current,
      torcia: torciaRef.current, fotocamera: nomeRef.current, diagnosi: descriviSegnale(fotogrammi),
    });
  }, [ferma, assestamento]);

  // Apre la fotocamera e mostra l'immagine e l'onda: si sistema il dito con calma, la misura parte dopo.
  const apri = useCallback(async (deviceId?: string | null) => {
    ferma();
    const giro = giroRef.current;
    const superata = () => giro !== giroRef.current;
    setErrore('');
    setDiagnosi('');
    setLive(null);
    setSecondi(0);
    campioniRef.current = [];
    inizioRef.current = null;
    misuraRef.current = false;
    canaleRef.current = 'rosso';
    ditoRef.current = true;
    secondiRef.current = 0;
    setDito(true);
    setFase('avvio');
    apertaRef.current = performance.now();
    ditoDaRef.current = null;
    try {
      const base = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } };
      const conFacing = () => navigator.mediaDevices.getUserMedia({ video: { ...base, facingMode: { ideal: 'environment' } }, audio: false });
      let stream: MediaStream;
      if (deviceId) {
        // La fotocamera scelta l'ultima volta: se non c'è più (id cambiato, altro telefono) si riparte da quella dietro
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { ...base, deviceId: { exact: deviceId } }, audio: false }); }
        catch (e) {
          if ((e as { name?: string })?.name === 'NotAllowedError') throw e;
          try { localStorage.removeItem(CHIAVE_FOTOCAMERA); } catch { /* niente */ }
          stream = await conFacing();
        }
      } else stream = await conFacing();
      if (superata()) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      setNomeFotocamera(track.label || '');
      nomeRef.current = track.label || '';
      setFotocamera(track.getSettings?.().deviceId ?? deviceId ?? null);
      // Le fotocamere posteriori (su iPhone Pro sono più d'una): i nomi si leggono solo dopo il permesso.
      try {
        const tutte = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
        const dietro = tutte.filter((d) => /back|rear|posterior|retro|environment/i.test(d.label));
        setFotocamere((dietro.length ? dietro : tutte).map((d, i) => ({ id: d.deviceId, nome: d.label || `Fotocamera ${i + 1}` })));
      } catch { setFotocamere([]); }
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
      torciaRef.current = accesa ? 'accesa' : 'non disponibile';

      const video = videoRef.current;
      if (!video) throw new Error('video');
      video.srcObject = stream;
      await video.play();
      if (superata()) return;

      const canvas = document.createElement('canvas');
      canvas.width = 40;
      canvas.height = 30;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('canvas');

      attivoRef.current = true;
      setFase('posiziona');

      const inizioCam = { v: null as number | null };
      const leggi = (oraS: number, camS: number | null) => {
        if (!attivoRef.current) return;
        if (inizioRef.current == null) { inizioRef.current = oraS; inizioCam.v = camS; }
        const t = oraS - inizioRef.current;
        const tCam = camS != null && inizioCam.v != null ? camS - inizioCam.v : null;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height); // tutta l'immagine: più pixel, meno rumore
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; }
        const n = data.length / 4;
        r /= n; g /= n; b /= n;
        const ok = ditoSullaCamera(r, g, b);
        if (ok !== ditoRef.current) { ditoRef.current = ok; setDito(ok); }
        campioniRef.current.push({ tMuro: t, tCam, r, g, b });
        if (t - ultimoLiveRef.current >= 1) {
          // Ogni secondo: quale colore pulsa di più negli ultimi secondi (per l'onda) e il battito
          ultimoLiveRef.current = t;
          const recenti = campioniRef.current.filter((x) => x.tMuro > t - 10);
          const { canali } = canaliDa(recenti);
          let meglio: Canale = canaleRef.current;
          for (const c of CANALI) if (ampiezzaSegnale(canali[c]) > ampiezzaSegnale(canali[meglio]) * 1.2) meglio = c;
          canaleRef.current = meglio;
          setDiagnosi(descriviSegnale(recenti));
          if (misuraRef.current && t > assestamento + 8) setLive(migliorCanale(canali).risultato.bpm);
        }
        if (!misuraRef.current && avvioAutomatico) {
          if (!ok) ditoDaRef.current = null;
          else if (ditoDaRef.current == null) ditoDaRef.current = t;
          else if (t - ditoDaRef.current >= 2) { avviaMisuraRef.current(); prossimo(); return; }
        }
        if (!misuraRef.current) {
          // Mentre si sistema il dito si tengono solo gli ultimi secondi, per l'onda
          if (campioniRef.current.length > 900) campioniRef.current = campioniRef.current.filter((x) => x.tMuro > t - 12);
          disegna();
          prossimo();
          return;
        }
        if (Math.floor(t) !== secondiRef.current) { secondiRef.current = Math.floor(t); setSecondi(secondiRef.current); }
        disegna();
        if (t >= durata + assestamento) { finisci(); return; }
        prossimo();
      };

      type Meta = { mediaTime?: number; captureTime?: number };
      type ConCallback = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: Meta) => void) => number };
      const v = video as ConCallback;
      const prossimo = () => {
        if (v.requestVideoFrameCallback) {
          v.requestVideoFrameCallback((now, meta) => {
            const cam = typeof meta.captureTime === 'number' ? meta.captureTime / 1000 : typeof meta.mediaTime === 'number' ? meta.mediaTime : null;
            leggi(now / 1000, cam);
          });
        } else requestAnimationFrame((now) => leggi(now / 1000, null));
      };
      ultimoLiveRef.current = 0;
      prossimo();
    } catch (e) {
      if (superata()) return;
      ferma();
      const nome = (e as { name?: string })?.name;
      setErrore(nome === 'NotAllowedError'
        ? 'Il permesso per la fotocamera è stato negato. Dalle impostazioni del browser riattivalo per questo sito, poi riprova.'
        : 'Non sono riuscito ad aprire la fotocamera su questo telefono.');
      setFase('errore');
    }
  }, [durata, ferma, finisci, disegna, assestamento, avvioAutomatico]);

  // Si apre da sola: chi monta il componente ha già premuto il bottone
  useEffect(() => {
    let id: string | null = null;
    try { id = localStorage.getItem(CHIAVE_FOTOCAMERA); } catch { /* niente */ }
    apri(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scegliFotocamera = (id: string) => {
    try { localStorage.setItem(CHIAVE_FOTOCAMERA, id); } catch { /* niente */ }
    apri(id);
  };

  const avviaMisura = () => {
    campioniRef.current = [];
    inizioRef.current = null;
    secondiRef.current = 0;
    ultimoLiveRef.current = 0;
    setSecondi(0);
    setLive(null);
    misuraRef.current = true;
    ritardoRef.current = Math.round((performance.now() - apertaRef.current) / 1000);
    setFase('misura');
    onAvvioRef.current?.(performance.now());
  };
  const avviaMisuraRef = useRef(avviaMisura);
  avviaMisuraRef.current = avviaMisura;

  const mancanti = Math.max(0, durata + assestamento - secondi);

  return (
    <div className="space-y-4">
      {/* Il video serve a leggere i colori: grande mentre si sistema il dito, piccolo durante la misura */}
      <video ref={videoRef} playsInline muted aria-hidden
        className={fase === 'avvio' || fase === 'posiziona' ? 'h-48 w-full rounded-card object-cover'
          : fase === 'misura' ? 'h-16 w-12 rounded-btn object-cover' : 'h-px w-px opacity-0'} />

      {fase === 'errore' && (
        <>
          <Banner tone="danger" title="La fotocamera non si è aperta">{errore}</Banner>
          <Button variant="primary" fullWidth onClick={() => apri(fotocamera)}>Riprova</Button>
          <Button variant="ghost" fullWidth onClick={() => { ferma(); onAnnulla(); }}>Annulla</Button>
        </>
      )}

      {(fase === 'avvio' || fase === 'posiziona') && (
        <>
          <Card>
            <p className="text-body text-app">
              {dito ? 'Ti vedo il dito. ' : 'Non vedo ancora il dito. '}
              {avvioAutomatico
                ? 'La misura parte da sola appena vede il dito fermo per 2 secondi.'
                : <>L&apos;immagine deve essere tutta rossa e l&apos;onda qui sotto deve salire e scendere a ogni battito.</>}
            </p>
            <canvas ref={graficoRef} width={600} height={140} className="mt-3 h-24 w-full rounded-btn bg-surface-2" />
            <p className="mt-2 text-caption text-muted">Torcia: {torcia ?? '…'} · {nomeFotocamera || 'fotocamera…'}</p>
            {mostraDiagnosi && diagnosi && <p className="text-caption text-muted">{diagnosi}</p>}
          </Card>
          <details className="rounded-card bg-surface px-4 py-3" open={!compatto}>
            <summary className="min-h-[44px] cursor-pointer py-2 text-body-sm font-semibold text-app">Dove metto il dito?</summary>
            <ul className="list-disc space-y-2 pl-5 pb-1 text-body-sm text-app">
              <li>Il dito va sull&apos;obiettivo che si sta usando: se l&apos;immagine resta nera o normale, prova un altro obiettivo o cambia fotocamera qui sotto.</li>
              <li>Se torcia e obiettivo sono lontani, stendi il dito di traverso: il polpastrello sull&apos;obiettivo, il resto del dito sopra la torcia. La luce passa dentro il dito.</li>
              <li>Se la torcia non si accende, tieni il telefono con la fotocamera verso una lampada forte o una finestra: la luce attraversa il dito da dietro.</li>
            </ul>
          </details>
          {fotocamere.length > 1 && (
            <div className="space-y-2">
              <p className="text-body-sm text-muted">Fotocamera</p>
              <div className="flex flex-wrap gap-2">
                {fotocamere.map((f) => (
                  <Chip key={f.id} selected={fotocamera === f.id} onClick={() => scegliFotocamera(f.id)}>{f.nome}</Chip>
                ))}
              </div>
            </div>
          )}
          <Button variant="primary" size="lg" fullWidth icon={<HeartPulse size={20} />} disabled={fase !== 'posiziona'} onClick={avviaMisura}>Il dito è a posto: misura</Button>
          <Button variant="ghost" fullWidth onClick={() => { ferma(); onAnnulla(); }}>Annulla</Button>
        </>
      )}

      {fase === 'misura' && (
        <>
          {sopra}
          <Card variant="accent">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-body-sm text-muted">{secondi < assestamento ? 'Assestamento…' : 'Misura in corso'}</p>
                <p className="font-display text-display font-bold text-app">{live ?? '…'} <span className="text-title-3 font-semibold text-muted">al minuto</span></p>
              </div>
              <p className="text-title-2 font-semibold text-forest-300">{mancanti}&quot;</p>
            </div>
            <canvas ref={graficoRef} width={600} height={140} className="mt-3 h-24 w-full rounded-btn bg-surface-2" />
            <p className="mt-2 text-caption text-muted">Torcia: {torcia ?? '…'}</p>
            {mostraDiagnosi && diagnosi && <p className="text-caption text-muted">{diagnosi}</p>}
          </Card>
          {!dito && fase === 'misura' && (
            <Banner tone="warn" title="Non vedo il dito">Copri bene la fotocamera e la torcia con il polpastrello, senza premere.</Banner>
          )}
          <Button variant="secondary" fullWidth onClick={() => { ferma(); onAnnulla(); }}>Annulla la misura</Button>
        </>
      )}

    </div>
  );
}
