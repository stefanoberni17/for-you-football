'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Move, Timer, X } from 'lucide-react';
import { Button, Chip } from '@/components/ui';
import { useWakeLock } from '@/lib/useWakeLock';
import { bloccaScroll } from '@/lib/scrollLock';
import { bip, parla, sblocca, zitto } from '@/lib/voce';
import { tempiTratti, type RisultatoCorsa, type TestCorsa } from '@/lib/corsaVideo';
import {
  aggiornaSfondo, Cronometro, grigio, LARGHEZZA_ANALISI, lineeIniziali, lineeValide, METRI_LANCIATA, METRI_PARTENZA_10,
  METRI_PARTENZA_20, metriDaLinee, migliore, nomeObiettivo, sfondoDa, trovaSagoma, valoreCorsa, type Linea, type Sfondo,
} from '@/lib/cronometroCorsa';

/**
 * Il cronometro della corsa dal vivo (20/12, Ste dal video di un'app per lo sprint: «3 centesimi sono
 * accettabilissimi»). Il telefono fermo e in orizzontale, le linee sull'anteprima dove stanno i cinesini, lo sfondo
 * con la corsia vuota, poi il telefono cerca il ragazzo da solo: Pronto, Via, il tempo appena passa l'ultima linea,
 * detto ad alta voce. Si corre più volte senza toccare niente e si usa la migliore. Il video non si registra: i conti
 * in `lib/cronometroCorsa.ts`.
 */

type Fase = 'chiuso' | 'apro' | 'linee' | 'sfondo' | 'attivo' | 'errore';
type Vivo = 'cerco' | 'pronto' | 'corsa';
interface Obiettivo { id: string; nome: string }

export interface CorsaFatta { risultato: RisultatoCorsa; metri: number[]; fps: number; obiettivo: string; corse: number }

const CHIAVE_FOTOCAMERA = 'corsa.fotocamera';
const chiaveLinee = (tipo: TestCorsa, metri: number[]) => `corsa.linee:${tipo}:${metri.join('-')}`;
/** I secondi per uscire dall'inquadratura prima di prendere lo sfondo */
const CONTO_SFONDO = 3;
/** I fotogrammi per lo sfondo */
const FOTOGRAMMI_SFONDO = 20;
/** Tanti fotogrammi di fila con troppe cose cambiate: lo sfondo si rifà */
const DISTURBI_PER_RIFARE = 20;

const sec = (t: number) => t.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kmh = (v: number) => (v * 3.6).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function leggi<T>(k: string): T | null { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : null; } catch { return null; } }
function scrivi(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* niente */ } }

/** Il tempo grande di una corsa e la riga sotto */
function tempoGrande(r: RisultatoCorsa): { grande: string; sotto: string } {
  if (r.tipo === 'lanciata') {
    return { grande: r.tempo == null ? '–' : sec(r.tempo), sotto: r.velocitaMedia == null ? '' : `${kmh(r.velocitaMedia)} km/h nei 10 m lanciati` };
  }
  const ultimo = r.passaggi[r.passaggi.length - 1];
  const tratti = tempiTratti(r.passaggi);
  return { grande: ultimo ? sec(ultimo.t) : '–', sotto: `${ultimo ? `${ultimo.m} m` : ''}${tratti.length > 1 ? ` · ${tratti.map((x) => `${x.da}-${x.a}: ${sec(x.t)}`).join(' · ')}` : ''}` };
}

export default function CronometroCorsa({ tipo, vLanciata, onUsa }: {
  tipo: TestCorsa;
  /** l'ultima lanciata (m/s), per stimare forza e potenza della partenza */
  vLanciata?: number | null;
  onUsa: (c: CorsaFatta) => void;
}) {
  const [fase, setFase] = useState<Fase>('chiuso');
  const [errore, setErrore] = useState('');
  const [fotocamere, setFotocamere] = useState<Obiettivo[]>([]);
  const [fotocamera, setFotocamera] = useState<string | null>(null);
  const [nomeCamera, setNomeCamera] = useState('');
  const [metri, setMetri] = useState<number[]>(tipo === 'lanciata' ? METRI_LANCIATA : METRI_PARTENZA_20);
  const [linee, setLinee] = useState<Linea[]>(() => lineeIniziali(tipo === 'lanciata' ? METRI_LANCIATA : METRI_PARTENZA_20));
  const [vivo, setVivo] = useState<Vivo>('cerco');
  const [conto, setConto] = useState(0);
  const [messaggio, setMessaggio] = useState('');
  const [corse, setCorse] = useState<RisultatoCorsa[]>([]);
  const [fps, setFps] = useState(0);
  const [verticale, setVerticale] = useState(false);
  const [quadro, setQuadro] = useState({ x: 0, y: 0, w: 0, h: 0 });

  const contenitore = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const segno = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const faseRef = useRef<Fase>('chiuso');
  const lineeRef = useRef<Linea[]>(linee);
  const metriRef = useRef(metri);
  const sfondoRef = useRef<Sfondo | null>(null);
  const raccolta = useRef<Uint8Array[]>([]);
  const cronoRef = useRef<Cronometro | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>[]>([]);
  const giroRef = useRef(0);
  const fpsRef = useRef<number[]>([]);
  const fpsMedio = useRef(0);
  const disturbi = useRef(0);
  const corseRef = useRef<RisultatoCorsa[]>([]);

  useEffect(() => { faseRef.current = fase; }, [fase]);
  useEffect(() => { lineeRef.current = linee; }, [linee]);
  useEffect(() => { metriRef.current = metri; }, [metri]);
  useWakeLock(fase !== 'chiuso' && fase !== 'errore');
  useEffect(() => (fase === 'chiuso' || fase === 'errore' ? undefined : bloccaScroll()), [fase]);

  const pulisciTimer = () => { timer.current.forEach(clearTimeout); timer.current = []; };
  const fermaCamera = useCallback(() => {
    giroRef.current++;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  useEffect(() => () => { pulisciTimer(); fermaCamera(); zitto(); }, [fermaCamera]);

  // dove sta l'immagine dentro lo schermo (object-contain), per le linee
  const misuraQuadro = useCallback(() => {
    const c = contenitore.current, v = videoRef.current;
    setVerticale(window.innerHeight > window.innerWidth);
    if (!c || !v || !v.videoWidth) return;
    const cw = c.clientWidth, ch = c.clientHeight, k = Math.min(cw / v.videoWidth, ch / v.videoHeight);
    const w = v.videoWidth * k, h = v.videoHeight * k;
    setQuadro({ x: (cw - w) / 2, y: (ch - h) / 2, w, h });
  }, []);
  useLayoutEffect(() => {
    if (fase === 'chiuso') return;
    misuraQuadro();
    window.addEventListener('resize', misuraQuadro);
    window.addEventListener('orientationchange', misuraQuadro);
    return () => { window.removeEventListener('resize', misuraQuadro); window.removeEventListener('orientationchange', misuraQuadro); };
  }, [fase, misuraQuadro]);

  const lineePer = (m: number[]) => leggi<Linea[]>(chiaveLinee(tipo, m))?.filter((l) => m.includes(l.m)) ?? lineeIniziali(m);
  const cambiaMetri = (m: number[]) => {
    setMetri(m);
    const l = lineePer(m);
    setLinee(l.length === m.length ? l : lineeIniziali(m));
  };

  // ——— Il giro sui fotogrammi ———
  const avviaGiro = useCallback(() => {
    const v = videoRef.current as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, m: { captureTime?: number }) => void) => number }) | null;
    if (!v) return;
    const giro = ++giroRef.current;
    const tela = document.createElement('canvas');
    const ctx = tela.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    let usaCattura: boolean | null = null, ultimoT = 0;

    const fotogramma = (now: number, meta?: { captureTime?: number }) => {
      if (giro !== giroRef.current) return;
      // il momento in cui la fotocamera ha preso l'immagine, se il browser lo dà; se no quando arriva
      if (usaCattura == null) usaCattura = typeof meta?.captureTime === 'number' && meta.captureTime > 0;
      const t = (usaCattura && meta?.captureTime ? meta.captureTime : now) / 1000;
      if (t > ultimoT && v.videoWidth && v.videoWidth >= v.videoHeight) {
        ultimoT = t;
        lavoraRef.current?.(t, v, tela, ctx);
      }
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(fotogramma);
      else requestAnimationFrame((n) => fotogramma(n));
    };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(fotogramma);
    else requestAnimationFrame((n) => fotogramma(n));
  }, []);

  const lavoraRef = useRef<((t: number, v: HTMLVideoElement, tela: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => void) | null>(null);
  // il giro chiama sempre la versione di adesso (tipo, vLanciata e le funzioni di questo render)
  useEffect(() => { lavoraRef.current = lavora; });
  const lavora = (t: number, v: HTMLVideoElement, tela: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => {
    const f = faseRef.current;
    // i fotogrammi al secondo, ogni secondo
    const q = fpsRef.current;
    q.push(t);
    while (q.length && q[0] < t - 1) q.shift();
    if (q.length > 2) fpsMedio.current = (q.length - 1) / (q[q.length - 1] - q[0]);
    if (f !== 'sfondo' && f !== 'attivo') return;
    const W = LARGHEZZA_ANALISI, H = Math.round((W * v.videoHeight) / v.videoWidth);
    if (tela.width !== W || tela.height !== H) {
      tela.width = W; tela.height = H;
      // l'immagine ha cambiato forma (il telefono si è girato): lo sfondo non vale più
      if (sfondoRef.current) { sfondoRef.current = null; if (f === 'attivo') rifaiSfondo('Il telefono si è girato: rifaccio lo sfondo.'); return; }
    }
    ctx.drawImage(v, 0, 0, W, H);
    const img = grigio(ctx.getImageData(0, 0, W, H).data);

    if (f === 'sfondo') {
      if (!raccogliendo.current) return;
      raccolta.current.push(img);
      if (raccolta.current.length < FOTOGRAMMI_SFONDO) return;
      const { sfondo, mosso } = sfondoDa(raccolta.current, W, H);
      raccolta.current = [];
      raccogliendo.current = false;
      if (mosso > 0.02) { rifaiSfondo('Qualcosa si muove nell\'inquadratura. Esci e stai fuori un attimo.'); return; }
      sfondoRef.current = sfondo;
      cronoRef.current = new Cronometro(tipo, metriRef.current, { vLanciata });
      disturbi.current = 0;
      setVivo('cerco'); setMessaggio(''); setFase('attivo');
      bip(120, 1320);
      parla(tipo === 'lanciata' ? 'Fatto. Vai alla rincorsa: quando la corsia è libera sono pronto.' : 'Fatto. Vai sulla linea dello zero e stai fermo un secondo.');
      return;
    }

    const sf = sfondoRef.current, crono = cronoRef.current;
    if (!sf || !crono) return;
    const { sagoma, disturbo } = trovaSagoma(img, sf);
    if (disturbo) {
      if (++disturbi.current >= DISTURBI_PER_RIFARE) rifaiSfondo('È cambiato tutto: il telefono si è mosso o la luce è diversa. Rifaccio lo sfondo.');
      return;
    }
    disturbi.current = 0;
    if (segno.current) {
      segno.current.style.opacity = sagoma ? '1' : '0';
      if (sagoma) segno.current.style.left = `${(sagoma.x / W) * 100}%`;
    }
    const s = sagoma ? metriDaLinee(lineeRef.current, W)(sagoma.x) : null;
    if (crono.stato !== 'corsa') aggiornaSfondo(sf, img, sagoma, 0.02);
    for (const e of crono.passo(t, s)) {
      if (e.tipo === 'pronto') {
        setVivo('pronto'); setMessaggio('');
        bip(150, 1320);
        parla(tipo === 'lanciata' ? 'Pronto.' : 'Pronto. Parti quando vuoi.');
      } else if (e.tipo === 'via') {
        setVivo('corsa'); bip(80, 990);
      } else if (e.tipo === 'annullato') {
        setVivo('cerco'); setMessaggio(e.motivo);
        parla('Questa non vale.');
      } else {
        const r = e.risultato;
        corseRef.current = [...corseRef.current, r];
        setCorse(corseRef.current);
        setVivo('cerco'); setMessaggio('');
        const g = tempoGrande(r);
        bip(200, 1320);
        parla(r.tipo === 'lanciata' && r.velocitaMedia != null ? `${g.grande}. ${kmh(r.velocitaMedia)} all'ora.` : g.grande);
      }
    }
  };

  // lo sfondo: si conta, chi è nell'inquadratura esce, poi si prendono i fotogrammi
  const raccogliendo = useRef(false);
  const rifaiSfondo = (frase: string) => {
    pulisciTimer();
    sfondoRef.current = null; cronoRef.current = null; raccolta.current = []; raccogliendo.current = false;
    setFase('sfondo'); setMessaggio('');
    parla(frase);
    for (let k = 0; k < CONTO_SFONDO; k++) timer.current.push(setTimeout(() => setConto(CONTO_SFONDO - k), 1500 + k * 1000));
    timer.current.push(setTimeout(() => { setConto(0); raccogliendo.current = true; }, 1500 + CONTO_SFONDO * 1000));
    setConto(CONTO_SFONDO);
  };

  // ——— La fotocamera ———
  const apri = async (deviceId?: string | null) => {
    setFase('apro'); setErrore('');
    fermaCamera();
    try {
      const base = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } };
      let stream: MediaStream;
      const conFacing = () => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...base, facingMode: { ideal: 'environment' } } });
      if (deviceId) {
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...base, deviceId: { exact: deviceId } } }); }
        catch (e) { if ((e as { name?: string })?.name === 'NotAllowedError') throw e; stream = await conFacing(); }
      } else stream = await conFacing();
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      setNomeCamera(track.label || '');
      setFotocamera(track.getSettings?.().deviceId ?? deviceId ?? null);
      // le fotocamere dietro (sugli iPhone più d'una): i nomi si leggono solo dopo il permesso
      let lista: Obiettivo[] = [];
      try {
        const tutte = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
        const dietro = tutte.filter((d) => /back|rear|posterior|retro|environment/i.test(d.label));
        lista = (dietro.length ? dietro : tutte).map((d, i) => ({ id: d.deviceId, nome: d.label ? nomeObiettivo(d.label) : `Fotocamera ${i + 1}` }));
      } catch { /* niente */ }
      setFotocamere(lista);
      // la prima volta, se c'è, lo 0,5×: si vedono più metri
      if (!deviceId && !leggi<string>(CHIAVE_FOTOCAMERA)) {
        const largo = lista.find((o) => o.nome === '0,5×');
        if (largo && nomeObiettivo(track.label || '') !== '0,5×') { scrivi(CHIAVE_FOTOCAMERA, largo.id); return apri(largo.id); }
      }
      const v = videoRef.current;
      if (!v) throw new Error('video');
      v.srcObject = stream;
      await v.play().catch(() => {});
      v.onloadedmetadata = () => misuraQuadro();
      v.onresize = () => misuraQuadro();
      misuraQuadro();
      setFase('linee');
      avviaGiro();
    } catch {
      setErrore('Non riesco ad aprire la fotocamera: controlla il permesso nelle impostazioni del browser.');
      setFase('errore');
    }
  };

  const scegliFotocamera = (id: string) => { scrivi(CHIAVE_FOTOCAMERA, id); apri(id); };

  const chiudi = () => {
    pulisciTimer(); zitto(); fermaCamera();
    sfondoRef.current = null; cronoRef.current = null;
    setFase('chiuso');
  };

  const lineeFatte = () => {
    sblocca();
    scrivi(chiaveLinee(tipo, metri), linee);
    rifaiSfondo('Esci dall\'inquadratura. Prendo lo sfondo.');
  };

  const usa = (k: number) => {
    const r = corseRef.current[k];
    if (!r) return;
    onUsa({ risultato: r, metri, fps: Math.round(fpsMedio.current), obiettivo: nomeObiettivo(nomeCamera), corse: corseRef.current.length });
    chiudi();
  };

  // le fps ogni secondo, per lo schermo
  useEffect(() => {
    if (fase !== 'attivo' && fase !== 'linee') return;
    const i = setInterval(() => setFps(Math.round(fpsMedio.current)), 1000);
    return () => clearInterval(i);
  }, [fase]);

  // ——— Le linee che si spostano ———
  const trascina = (m: number) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (fase !== 'linee') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const muovi = (ev: PointerEvent) => {
      const c = contenitore.current;
      if (!c || !quadro.w) return;
      const r = c.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (ev.clientX - r.left - quadro.x) / quadro.w));
      setLinee((l) => l.map((q) => (q.m === m ? { ...q, x } : q)));
    };
    const fine = () => { window.removeEventListener('pointermove', muovi); window.removeEventListener('pointerup', fine); window.removeEventListener('pointercancel', fine); };
    window.addEventListener('pointermove', muovi);
    window.addEventListener('pointerup', fine);
    window.addEventListener('pointercancel', fine);
  };

  if (fase === 'chiuso' || fase === 'errore') {
    return (
      <div className="space-y-2">
        <Button variant="primary" fullWidth icon={<Timer size={18} />} onClick={() => { sblocca(); setCorse([]); corseRef.current = []; cambiaMetri(metri); apri(leggi<string>(CHIAVE_FOTOCAMERA)); }}>
          Apri il cronometro
        </Button>
        {fase === 'errore' && <p className="text-body-sm text-danger">{errore}</p>}
      </div>
    );
  }

  const valide = lineeValide(linee);
  const best = migliore(corse);
  const ultima = corse[corse.length - 1];
  const pill = fase === 'linee' ? 'Metti le linee sui cinesini'
    : fase === 'sfondo' ? (conto > 0 ? `Esci dall'inquadratura… ${conto}` : 'Prendo lo sfondo, stai fuori…')
      : vivo === 'corsa' ? 'Via!'
        : vivo === 'pronto' ? (tipo === 'lanciata' ? 'Pronto: arriva lanciato' : 'Pronto: parti quando vuoi')
          : tipo === 'lanciata' ? 'Libera la corsia' : 'Mettiti fermo sulla linea dello 0';

  return (
    <div className="fixed inset-0 z-[70] bg-black text-white" ref={contenitore}>
      <video ref={videoRef} playsInline muted autoPlay className="absolute inset-0 h-full w-full object-contain" />

      {/* le linee, sopra l'immagine */}
      <div className="pointer-events-none absolute" style={{ left: quadro.x, top: quadro.y, width: quadro.w, height: quadro.h }}>
        {linee.map((l) => (
          <div key={l.m} onPointerDown={trascina(l.m)}
            className={`absolute top-0 h-full -translate-x-1/2 ${fase === 'linee' ? 'pointer-events-auto w-11 cursor-ew-resize touch-none' : 'w-1'}`}
            style={{ left: `${l.x * 100}%` }}>
            <div className={`mx-auto h-full ${fase === 'linee' ? 'w-1 bg-forest-400' : 'w-0.5 bg-white/60'}`} />
            <span className="absolute left-1/2 top-14 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-2 py-0.5 text-caption font-semibold">
              {fase === 'linee' && <Move size={12} className="mr-1 inline" />}{l.m} m
            </span>
          </div>
        ))}
        {/* dove ti vedo */}
        <div ref={segno} className="absolute bottom-3 h-3 w-3 -translate-x-1/2 rounded-full bg-warning opacity-0" />
      </div>

      {/* in cima: lo stato e la X */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <span className={`rounded-full px-3 py-1.5 text-body font-semibold ${vivo === 'pronto' && fase === 'attivo' ? 'bg-forest-500 text-white' : vivo === 'corsa' && fase === 'attivo' ? 'bg-warning text-black' : 'bg-black/70'}`}>
          {pill}
        </span>
        <div className="flex items-center gap-2">
          {fps > 0 && <span className="rounded-full bg-black/70 px-2 py-1 text-caption tabular-nums">{fps} immagini al secondo</span>}
          <button type="button" aria-label="Chiudi il cronometro" onClick={chiudi} className="tap flex items-center justify-center rounded-full bg-black/70"><X size={22} /></button>
        </div>
      </div>

      {/* in basso: cosa fare */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-3 pt-6" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
        {fase === 'apro' && <p className="text-body">Apro la fotocamera…</p>}

        {fase === 'linee' && (
          <div className="space-y-2">
            <p className="text-body-sm">Telefono fermo, di lato alla corsia. Trascina ogni linea sul suo cinesino: devi vedere tutte le linee, con un po&apos; di spazio prima dello 0{tipo === 'lanciata' ? ' per vederti arrivare' : ''}.</p>
            <div className="flex flex-wrap items-center gap-2">
              {fotocamere.length > 1 && fotocamere.map((o) => (
                <Chip key={o.id} selected={o.id === fotocamera} onClick={() => scegliFotocamera(o.id)}>{o.nome}</Chip>
              ))}
              {tipo === 'accelerazione' && (
                <>
                  <Chip selected={metri.length === 4} onClick={() => cambiaMetri(METRI_PARTENZA_20)}>Fino a 20 m</Chip>
                  <Chip selected={metri.length === 3} onClick={() => cambiaMetri(METRI_PARTENZA_10)}>Fino a 10 m</Chip>
                </>
              )}
            </div>
            {!valide && <p className="text-body-sm text-warning">Le linee devono essere in fila, una dopo l&apos;altra.</p>}
            <Button variant="primary" fullWidth icon={<Check size={18} />} disabled={!valide} onClick={lineeFatte}>Fatto: esci dall&apos;inquadratura</Button>
          </div>
        )}

        {fase === 'sfondo' && <p className="text-body">Esci dall&apos;inquadratura e resta fuori: il telefono si ricorda com&apos;è la corsia vuota.</p>}

        {fase === 'attivo' && (
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1">
              {messaggio && <p className="text-body-sm text-warning">{messaggio}</p>}
              {ultima ? (
                <>
                  <p className="font-display text-display font-bold tabular-nums leading-none">{tempoGrande(ultima).grande}</p>
                  <p className="text-body-sm text-white/80">{tempoGrande(ultima).sotto}</p>
                </>
              ) : !messaggio && (
                <p className="text-body-sm text-white/80">
                  {tipo === 'lanciata' ? 'Fai la rincorsa da fuori e passa la linea dello 0 già al massimo.' : 'Fermo un secondo sulla linea dello 0, poi parti quando vuoi, senza caricare all\'indietro.'} Il tempo te lo dico a voce.
                </p>
              )}
            </div>
            {corse.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {corse.map((r, i) => {
                  const v = valoreCorsa(r);
                  return (
                    <li key={i} className={`rounded-btn px-3 py-2 text-body-sm tabular-nums ${i === best ? 'bg-forest-500 font-semibold' : 'bg-white/15'}`}>
                      {i + 1}ª · {v == null ? '–' : r.tipo === 'lanciata' ? `${v.toLocaleString('it-IT')} km/h` : `10 m ${sec(v)} s`}{i === best ? ' · la migliore' : ''}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex w-full gap-2">
              {best >= 0 && <Button variant="primary" fullWidth icon={<Check size={18} />} onClick={() => usa(best)}>Usa la migliore</Button>}
              <Button variant="secondary" onClick={() => { pulisciTimer(); sfondoRef.current = null; cronoRef.current = null; setFase('linee'); }}>Sposta le linee</Button>
            </div>
          </div>
        )}
      </div>

      {verticale && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/90 p-6 text-center">
          <p className="font-display text-title-2 font-bold">Gira il telefono in orizzontale</p>
          <p className="text-body text-white/80">Il cronometro guarda la corsia per lungo: tienilo fermo, appoggiato o sul treppiede, di lato alla corsia.</p>
          <Button variant="secondary" onClick={chiudi}>Chiudi</Button>
        </div>
      )}
    </div>
  );
}
