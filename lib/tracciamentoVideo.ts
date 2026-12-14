/**
 * Il tracciamento della posa su un video, nel browser (13/12, pagina di prova `/prova/test-video`).
 *
 * MediaPipe Pose Landmarker gira sul telefono: il video non lascia il telefono. Dalla rete arrivano solo il motore
 * (WebAssembly, da jsDelivr) e il modello (da Google), uguali per tutti. Il video si riproduce e a ogni fotogramma
 * decodificato (`requestVideoFrameCallback`) si ferma, si legge la posa con il suo tempo vero (`mediaTime`) e riparte:
 * i tempi sono quelli del video. Sull'iPhone a 60 al secondo se ne perdono lo stesso (13/12, il primo drop jump
 * registrato in app sembrava: passi di 17, 33 e 50 ms). Era il video: registrato dal browser l'iPhone va a 30 con
 * tratti a 60 (con poca luce allunga l'esposizione); rallentando l'analisi fino a 0,07 i passi restavano di 33 ms.
 *
 * Solo client: si importa dinamicamente dalla pagina.
 */
import type { Fotogramma, Punto } from './analisiSalti';

export const VERSIONE_MEDIAPIPE = '1.2.3';
export const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSIONE_MEDIAPIPE}/wasm`;
export const MODELLO_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
/** Il modello grande (~30 MB): nella rilettura attorno ai salti, dove si misurano gli angoli (14/12, video di lato di
 *  Ste: il tremolio della caviglia da un fotogramma all'altro scende da 1,7-4,9° a 1,3-2,1°, il ginocchio sotto 1°) */
export const MODELLO_HEAVY_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task';
export type Modello = 'full' | 'heavy';
/** Velocità di riproduzione durante l'analisi (il video si ferma comunque su ogni fotogramma finché la posa non è letta) */
export const VELOCITA_ANALISI = 0.25;
/** La più bassa: sotto 1/16 i browser rifiutano la velocità */
export const VELOCITA_MIN = 0.07;
/** Nella rilettura dei tratti si parte così prima e quei fotogrammi non si tengono: dopo il salto indietro MediaPipe
 *  ritrova la posa in qualche fotogramma (14/12: senza, la discesa dal box usciva sporca e il drop jump spariva) */
export const ASSESTAMENTO_S = 0.25;
/** Il lato più lungo dell'immagine data a MediaPipe (il modello lavora comunque a 256 pixel) */
export const LATO_MAX = 960;
/** Nella rilettura attorno ai salti il fotogramma intero: con il modello grande un po' meglio sulla caviglia */
export const LATO_MAX_PRECISO = 1920;
const FPS_STANDARD = [24, 25, 30, 48, 50, 60, 90, 120, 240];

export interface VideoTracciato {
  fotogrammi: Fotogramma[];
  larghezza: number;
  altezza: number;
  durata: number;
  /** fotogrammi al secondo del video (dai tempi dei fotogrammi letti) */
  fps: number;
  /** fotogrammi persi durante l'analisi (il telefono non ha fatto in tempo) */
  persi: number;
  /** se il video ha la frequenza variabile: i fotogrammi al secondo dei tratti veloci (null se è regolare) */
  fpsPicco: number | null;
  /** la velocità di riproduzione usata nell'analisi (più bassa per i video con tanti fotogrammi al secondo) */
  velocita: number;
}

type Landmarker = {
  detectForVideo: (v: HTMLVideoElement | HTMLCanvasElement, ts: number) => { landmarks: { x: number; y: number; visibility?: number }[][] };
  close: () => void;
};

const landmarkers: Partial<Record<Modello, Promise<Landmarker>>> = {};

/** Il motore e il modello: si scaricano una volta per pagina. Se il modello grande non si carica si usa il normale */
export function caricaLandmarker(modello: Modello = 'full'): Promise<Landmarker> {
  let landmarker = landmarkers[modello];
  if (!landmarker) {
    landmarker = landmarkers[modello] = (async () => {
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      const crea = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: modello === 'heavy' ? MODELLO_HEAVY_URL : MODELLO_URL, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.4,
        minPosePresenceConfidence: 0.4,
        minTrackingConfidence: 0.4,
      });
      try { return (await crea('GPU')) as unknown as Landmarker; } catch { return (await crea('CPU')) as unknown as Landmarker; }
    })();
    landmarker.catch(() => { delete landmarkers[modello]; });
  }
  return modello === 'heavy' ? landmarker.catch(() => caricaLandmarker('full')) : landmarker;
}

type ConCallback = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number; presentedFrames?: number }) => void) => number;
};

/**
 * Analizza il video già caricato nell'elemento `video` (muto, playsInline). Chiama `progresso` con la frazione fatta.
 * Il video torna all'inizio, in pausa, alla fine.
 */
/** L'ultimo tempo dato a MediaPipe: il landmarker è uno solo per la pagina e vuole tempi sempre crescenti, anche tra
 *  un'analisi e l'altra (13/12: la rilettura attorno ai salti e «Un altro video» ricominciavano da zero e fallivano) */
let ultimoTs = -1;

export async function tracciaVideo(
  video: HTMLVideoElement, progresso: (f: number) => void, annulla: { fermo: boolean },
  /** il browser non fa partire il video da solo (Risparmio energetico dell'iPhone): la pagina chiede un tocco */
  serveTocco: (serve: boolean) => void = () => {},
  opzioni: {
    /** solo questi tratti del video ([da, a] in secondi), riprodotti alla velocità più bassa: la rilettura attorno ai
     *  salti dei video con più fotogrammi di quelli che Safari consegna (14/12, IMG_1822 a 120). Prima si saltava a
     *  ogni fotogramma, ma Safari dopo un salto mostra a volte quello prima o quello dopo dicendo il tempo giusto */
    tratti?: [number, number][];
    /** false: alla velocità di analisi fissa, senza rallentare per i video con tanti fotogrammi */
    rallenta?: boolean;
    /** il modello grande e il fotogramma intero: per la rilettura attorno ai salti */
    preciso?: boolean;
    /** i video lunghi e lenti (equilibrio 60", caviglia, 14/12): non più di così fotogrammi letti al secondo, con il
     *  video che scorre più veloce (`velocita`). Gli altri fotogrammi passano senza fermarsi */
    fpsMax?: number;
    velocita?: number;
  } = {},
): Promise<VideoTracciato> {
  const lm = await caricaLandmarker(opzioni.preciso ? 'heavy' : 'full');
  if (video.readyState < 1) await new Promise<void>((ok, ko) => { video.onloadedmetadata = () => ok(); video.onerror = () => ko(new Error('video')); });
  const W = video.videoWidth, H = video.videoHeight, durata = video.duration;
  const v = video as ConCallback;
  const fotogrammi: Fotogramma[] = [];

  // Ogni fotogramma si copia in un'immagine normale e più piccola prima di MediaPipe (13/12, IMG_1822: il
  // Rallentatore dell'iPhone è HEVC a 10 bit in HDR, e il browser non è riuscito ad analizzarlo). La posa esce in
  // coordinate da 0 a 1, quindi si riporta alla misura vera del video.
  const scala = Math.min(1, (opzioni.preciso ? LATO_MAX_PRECISO : LATO_MAX) / Math.max(W, H));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(W * scala)); tela.height = Math.max(1, Math.round(H * scala));
  const ctx = tela.getContext('2d', { willReadFrequently: false });
  // MediaPipe vuole tempi crescenti e li usa per ammorbidire la posa tra un fotogramma e l'altro: i tempi gli arrivano
  // con le distanze vere, e quando il tempo torna indietro (un'altra analisi, la rilettura attorno ai salti) si
  // riparte un secondo dopo l'ultimo. Con tempi a un millesimo l'uno dall'altro ripeteva la posa di prima (13/12)
  let spostamento = 0, tLetto: number | null = null;
  const leggi = (t: number, tieni = true) => {
    if (tLetto == null || t <= tLetto) spostamento = Math.max(0, ultimoTs + 1000 - t * 1000);
    tLetto = t;
    let ts = Math.round(t * 1000 + spostamento);
    if (ts <= ultimoTs) ts = ultimoTs + 1;
    ultimoTs = ts;
    if (ctx) ctx.drawImage(video, 0, 0, tela.width, tela.height);
    const r = lm.detectForVideo(ctx ? tela : video, ts);
    const p = r.landmarks?.[0];
    const punti: Punto[] | null = p ? p.map((q) => ({ x: q.x * W, y: q.y * H, v: q.visibility ?? 1 })) : null;
    if (tieni) fotogrammi.push({ t, punti });
  };

  video.pause();
  video.muted = true;

  let ultimoT = -1, passoMin = Infinity;
  const tratti: [number, number][] = opzioni.tratti?.length
    ? opzioni.tratti.map(([a, b]) => [Math.max(0, a), Math.min(durata, b)] as [number, number]).filter(([a, b]) => b > a)
    : [[0, durata]];
  const totale = tratti.reduce((n, [a, b]) => n + b - a, 0) || 1;
  let fatto = 0;

  for (const [da, a] of tratti) {
    const partenza = opzioni.tratti ? Math.max(0, da - ASSESTAMENTO_S) : da;
    await vaiA(video, partenza);
    video.playbackRate = opzioni.tratti ? VELOCITA_MIN : (opzioni.velocita ?? VELOCITA_ANALISI);
    const avanzamento = (t: number) => progresso(Math.min(1, (fatto + Math.max(0, t - da)) / totale));
    if (v.requestVideoFrameCallback) {
      // Il video si ferma su ogni fotogramma finché la posa non è letta, poi riparte: anche un telefono lento non ne salta.
      await new Promise<void>((ok, ko) => {
        let finito = false, guardia: ReturnType<typeof setTimeout> | null = null, rifiuti = 0;
        const fine = () => { if (finito) return; finito = true; if (guardia) clearTimeout(guardia); video.pause(); ok(); };
        const sbaglio = (e: unknown) => { if (finito) return; finito = true; if (guardia) clearTimeout(guardia); video.pause(); ko(e); };
        // se dopo la ripartenza non arriva un fotogramma, il video è finito (alcuni browser non mandano «ended»)
        // Con la pagina in secondo piano l'iPhone non fa ripartire il video («not allowed», 13/12: Ste era tornato su
        // un'altra app durante l'analisi): si aspetta che la pagina torni visibile e si riparte da dove era
        const riparti = () => {
          if (finito) return;
          if (document.hidden) {
            const torna = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', torna); riparti(); };
            document.addEventListener('visibilitychange', torna);
            return;
          }
          video.play().then(() => { rifiuti = 0; serveTocco(false); }, (e: unknown) => {
            if (document.hidden) { setTimeout(riparti, 300); return; }
            if ((e as { name?: string })?.name !== 'NotAllowedError') { sbaglio(e); return; }
            // Rifiutato con la pagina visibile: qualche tentativo (il telefono che torna in primo piano), poi si chiede
            // un tocco (13/12: con il Risparmio energetico l'iPhone non fa partire i video da soli, nemmeno muti).
            // Il tocco fa partire il video dalla pagina; da lì l'analisi va avanti da sola.
            if (++rifiuti < 5) { setTimeout(riparti, 300); return; }
            serveTocco(true);
            video.addEventListener('playing', () => { rifiuti = 0; serveTocco(false); }, { once: true });
          });
        };
        const sorveglia = () => { if (guardia) clearTimeout(guardia); guardia = setTimeout(() => { if (document.hidden || rifiuti >= 5) { sorveglia(); return; } if (video.ended || video.currentTime >= a - 0.1) fine(); else riparti(); }, 1500); };
        let letto = -Infinity;
        const avanti = (_now: number, meta: { mediaTime: number }) => {
          if (finito) return;
          // troppo vicino all'ultimo letto: passa senza fermarsi (solo con `fpsMax`)
          if (opzioni.fpsMax && meta.mediaTime - letto < 1 / opzioni.fpsMax - 0.002 && meta.mediaTime < a - 0.05 && !video.ended) {
            v.requestVideoFrameCallback!(avanti);
            sorveglia();
            return;
          }
          letto = meta.mediaTime;
          video.pause();
          if (annulla.fermo) { sbaglio(new Error('annullato')); return; }
          // un video con tanti fotogrammi al secondo (il Rallentatore a 120) scorre più lento, così il telefono li
          // legge tutti (13/12, IMG_1822: Safari ne leggeva 60 su 120 alla velocità di prima)
          if (ultimoT >= 0 && meta.mediaTime - ultimoT > 0.002) passoMin = Math.min(passoMin, meta.mediaTime - ultimoT);
          ultimoT = meta.mediaTime;
          if (!opzioni.tratti && opzioni.rallenta !== false && !opzioni.fpsMax && Number.isFinite(passoMin)) {
            const giusta = Math.max(VELOCITA_MIN, Math.min(VELOCITA_ANALISI, VELOCITA_ANALISI * passoMin * 30));
            if (giusta < video.playbackRate - 0.005) { try { video.playbackRate = giusta; } catch { /* resta com'è */ } }
          }
          if (meta.mediaTime > a + 0.001) { fine(); return; }
          try { leggi(meta.mediaTime, meta.mediaTime >= da - 0.001); } catch (e) { sbaglio(e); return; }
          avanzamento(meta.mediaTime);
          if (video.ended || meta.mediaTime >= Math.min(a, durata - 0.001)) { fine(); return; }
          v.requestVideoFrameCallback!(avanti);
          riparti();
          sorveglia();
        };
        video.onended = () => fine();
        v.requestVideoFrameCallback!(avanti);
        riparti();
        sorveglia();
      });
    } else {
      // Senza requestVideoFrameCallback: fotogramma per fotogramma a 30 al secondo, cercando ogni tempo
      for (let t = partenza; t < a; t += 1 / 30) {
        if (annulla.fermo) throw new Error('annullato');
        await vaiA(video, t);
        leggi(t, t >= da - 0.001);
        avanzamento(t);
      }
    }
    fatto += a - da;
  }
  video.pause();
  const velocita = video.playbackRate;
  video.playbackRate = 1;
  video.currentTime = 0;

  // fotogrammi al secondo veri: la mediana dei passi (non il più corto: i video registrati dall'iPhone hanno la
  // frequenza variabile, 30 con tratti a 60, 13/12), più la frequenza dei tratti veloci se il video è variabile
  const f = frequenza(fotogrammi.map((x) => x.t));
  const fps = f.fps;
  const base = 1 / fps;
  const passi = fotogrammi.slice(1).map((x, i) => x.t - fotogrammi[i].t).filter((d) => d > 0 && d < 0.5);
  const persi = passi.reduce((n, d) => n + Math.max(0, Math.round(d / base) - 1), 0);
  progresso(1);
  return { fotogrammi, larghezza: W, altezza: H, durata, fps, fpsPicco: f.variabile ? f.picco : null, persi, velocita };
}

const allaStandard = (passo: number, tolleranza = 0.06) => FPS_STANDARD.find((x) => Math.abs(x * passo - 1) < tolleranza) ?? Math.round(1 / passo);

/**
 * I fotogrammi al secondo dai tempi dei fotogrammi letti: la mediana dei passi, portata alla frequenza standard più
 * vicina. Il video è «variabile» se almeno un passo su dieci è più corto di 0,7 volte la mediana (l'iPhone che
 * registra dal browser va a 30 con tratti a 60, soprattutto con poca luce): `picco` è la frequenza di quei tratti.
 */
export function frequenza(tempi: number[]): { fps: number; picco: number; variabile: boolean } {
  const d = tempi.slice(1).map((t, i) => t - tempi[i]).filter((x) => x > 0.002).sort((a, b) => a - b);
  if (!d.length) return { fps: 30, picco: 30, variabile: false };
  const med = d[Math.floor(d.length / 2)];
  const corti = d.filter((x) => x < med * 0.7);
  const variabile = corti.length >= d.length * 0.1;
  return { fps: allaStandard(med), picco: variabile ? allaStandard(corti[Math.floor(corti.length / 2)], 0.15) : allaStandard(med), variabile };
}

/** Il video fermo sul tempo `t`, con il fotogramma pronto (seeked, poi il fotogramma mostrato o due giri di disegno
 *  se il browser non lo dice). Per partire da un punto: le pose si leggono solo riproducendo, i tempi dopo un salto
 *  Safari li sbaglia di uno o due fotogrammi (14/12) */
async function vaiA(video: HTMLVideoElement, t: number): Promise<number | null> {
  const v = video as ConCallback;
  let tempo: number | null = null;
  const cercato = new Promise<void>((ok) => { video.onseeked = () => ok(); setTimeout(ok, 2000); });
  const mostrato = v.requestVideoFrameCallback
    ? new Promise<void>((ok) => { v.requestVideoFrameCallback!((_n, m) => { tempo = m.mediaTime; ok(); }); setTimeout(ok, 300); })
    : null;
  video.currentTime = t;
  await cercato;
  if (mostrato) await mostrato;
  else await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  return tempo;
}

/** Le linee dello scheletro da disegnare (gambe e bacino, spalle, braccia) */
export const OSSA: [number, number][] = [
  [11, 12], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [27, 31], [29, 31],
  [24, 26], [26, 28], [28, 30], [28, 32], [30, 32],
  [11, 13], [13, 15], [12, 14], [14, 16],
];

export interface DalFile {
  fotogrammi: Fotogramma[];
  larghezza: number;
  altezza: number;
  /** fotogrammi decodificati e letti nei tratti */
  letti: number;
  codec: string;
}

/**
 * I tratti del video letti dal file, fotogramma per fotogramma, senza il lettore del browser (14/12): il file MP4/MOV
 * si apre con mp4box, i fotogrammi si decodificano con WebCodecs (`VideoDecoder`) con il loro tempo esatto. Safari,
 * riproducendo un video a 120, ne consegna 30-60 anche rallentato, e saltando ne mostra alcuni spostati di uno o due:
 * qui ci sono tutti. La rotazione scritta nel file (il video verticale dell'iPhone è salvato orizzontale) si applica
 * a mano, così le coordinate sono quelle del video come lo mostra il browser. Errore se il browser non ha WebCodecs o
 * non sa decodificare quel formato: la pagina torna alla rilettura di prima.
 */
export async function tracciaDalFile(
  file: Blob, tratti: [number, number][], progresso: (f: number) => void, annulla: { fermo: boolean },
  opzioni: { preciso?: boolean } = {},
): Promise<DalFile> {
  if (typeof VideoDecoder === 'undefined' || typeof EncodedVideoChunk === 'undefined') throw new Error('webcodecs_assente');
  const lm = await caricaLandmarker(opzioni.preciso ? 'heavy' : 'full');
  const { createFile, DataStream, Endianness, MP4BoxBuffer } = await import('mp4box');
  const buf = await file.arrayBuffer();
  const mp4 = createFile();
  type Info = { videoTracks: { id: number; codec: string; nb_samples: number; matrix: ArrayLike<number>; video?: { width: number; height: number }; timescale: number }[] };
  // i campioni, in ordine di decodifica: l'estrazione parte dentro onReady, con tutto il file già dato
  type Campione = { cts: number; dts: number; duration: number; timescale: number; is_sync: boolean; data?: Uint8Array };
  const campioni: Campione[] = [];
  const info = await new Promise<Info>((ok, ko) => {
    mp4.onError = (_m, e) => ko(new Error(`mp4: ${e}`));
    mp4.onReady = (i) => {
      const t = (i as unknown as Info).videoTracks[0];
      if (t) {
        mp4.onSamples = (_id, _u, sm) => { campioni.push(...(sm as unknown as Campione[])); };
        mp4.setExtractionOptions(t.id, undefined, { nbSamples: t.nb_samples });
        mp4.start();
      }
      ok(i as unknown as Info);
    };
    mp4.appendBuffer(MP4BoxBuffer.fromArrayBuffer(buf, 0));
    mp4.flush();
    setTimeout(() => ko(new Error('mp4_illeggibile')), 5000);
  });
  const track = info.videoTracks[0];
  if (!track?.video) throw new Error('mp4_senza_video');
  const trak = mp4.getTrackById(track.id) as unknown as { mdia: { minf: { stbl: { stsd: { entries: Record<string, { write: (s: unknown) => void } | undefined>[] } } } } };
  let description: Uint8Array | undefined;
  for (const e of trak.mdia.minf.stbl.stsd.entries) {
    const box = e.avcC ?? e.hvcC ?? e.vpcC ?? e.av1C;
    if (box) { const s = new DataStream(undefined, 0, Endianness.BIG_ENDIAN); box.write(s); description = new Uint8Array(s.buffer, 8); break; }
  }
  const cw = track.video.width, ch = track.video.height;
  // Dolby Vision 8.x è compatibile con HEVC: il decoder lo legge come hvc1
  const codec = track.codec.replace(/^dv(h1|he)/, 'hvc1');
  const config: VideoDecoderConfig = { codec, codedWidth: cw, codedHeight: ch, description };
  const ok = await VideoDecoder.isConfigSupported(config).catch(() => ({ supported: false }));
  if (!ok.supported) throw new Error(`codec_non_supportato ${codec}`);

  for (let i = 0; i < 50 && campioni.length < track.nb_samples; i++) await new Promise((r) => setTimeout(r, 20));
  if (!campioni.length) throw new Error('mp4_senza_campioni');
  const ts = campioni[0].timescale;
  const t0 = Math.min(...campioni.map((c) => c.cts)) / ts;

  // la rotazione del file: matrice 16.16 (a b u / c d v / x y w)
  const m = Array.from(track.matrix ?? [65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824]);
  const a = m[0] / 65536, b = m[1] / 65536, c = m[3] / 65536, d = m[4] / 65536;
  const angoli = [[0, 0], [cw, 0], [0, ch], [cw, ch]].map(([x, y]) => [a * x + c * y, b * x + d * y]);
  const minX = Math.min(...angoli.map((p) => p[0])), minY = Math.min(...angoli.map((p) => p[1]));
  const W = Math.round(Math.max(...angoli.map((p) => p[0])) - minX), H = Math.round(Math.max(...angoli.map((p) => p[1])) - minY);
  const scala = Math.min(1, (opzioni.preciso ? LATO_MAX_PRECISO : LATO_MAX) / Math.max(W, H));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(W * scala)); tela.height = Math.max(1, Math.round(H * scala));
  const ctx = tela.getContext('2d');
  if (!ctx) throw new Error('tela');

  const finestre = tratti.map(([da, fine]) => [Math.max(0, da - ASSESTAMENTO_S), da, fine] as const);
  const inizio = Math.min(...finestre.map((f) => f[0])), fine = Math.max(...finestre.map((f) => f[2]));
  const totale = finestre.reduce((n, f) => n + f[2] - f[0], 0) || 1;
  // si parte dal fotogramma chiave prima del primo tratto e ci si ferma poco dopo l'ultimo (i B-frame arrivano dopo)
  let primo = 0;
  campioni.forEach((cm, i) => { if (cm.is_sync && cm.cts / ts - t0 <= inizio) primo = i; });

  const fotogrammi: Fotogramma[] = [];
  const pronti: VideoFrame[] = [];
  let errore: unknown = null, fatto = 0, letti = 0;
  let spostamento = 0, tLetto: number | null = null;
  const lavora = () => {
    while (pronti.length) {
      const f = pronti.shift()!;
      const t = f.timestamp / 1e6 - t0;
      const finestra = finestre.find(([p, , e]) => t >= p - 1e-4 && t <= e + 1e-4);
      if (finestra) {
        if (tLetto == null || t <= tLetto) spostamento = Math.max(0, ultimoTs + 1000 - t * 1000);
        tLetto = t;
        let tms = Math.round(t * 1000 + spostamento);
        if (tms <= ultimoTs) tms = ultimoTs + 1;
        ultimoTs = tms;
        ctx.setTransform(a * scala, b * scala, c * scala, d * scala, -minX * scala, -minY * scala);
        ctx.drawImage(f, 0, 0, cw, ch);
        const r = lm.detectForVideo(tela, tms);
        const p = r.landmarks?.[0];
        if (t >= finestra[1] - 1e-4) {
          fotogrammi.push({ t, punti: p ? p.map((q) => ({ x: q.x * W, y: q.y * H, v: q.visibility ?? 1 })) : null });
          letti++;
        }
        fatto = Math.max(fatto, t);
        progresso(Math.min(1, Math.max(0, (fatto - inizio) / totale)));
      }
      f.close();
    }
  };
  const dec = new VideoDecoder({ output: (f) => pronti.push(f), error: (e) => { errore = e; } });
  dec.configure(config);
  try {
    for (let i = primo; i < campioni.length; i++) {
      if (annulla.fermo) throw new Error('annullato');
      if (errore) throw errore;
      const cm = campioni[i];
      if (cm.dts / ts - t0 > fine + 0.15) break;
      dec.decode(new EncodedVideoChunk({ type: cm.is_sync ? 'key' : 'delta', timestamp: Math.round((cm.cts * 1e6) / ts), duration: Math.round((cm.duration * 1e6) / ts), data: cm.data! }));
      lavora();
      while (dec.decodeQueueSize > 4 && !errore) { await new Promise((r) => setTimeout(r, 0)); lavora(); }
    }
    // durante il flush si chiudono i fotogrammi man mano: il decoder ne tiene pochi in giro e senza si fermerebbe
    let finito = false;
    const svuota = dec.flush().finally(() => { finito = true; });
    while (!finito && !errore) { await new Promise((r) => setTimeout(r, 0)); lavora(); }
    await svuota;
    lavora();
    if (errore) throw errore;
  } finally {
    pronti.forEach((f) => f.close());
    if (dec.state !== 'closed') dec.close();
  }
  fotogrammi.sort((x, y) => x.t - y.t);
  progresso(1);
  return { fotogrammi, larghezza: W, altezza: H, letti, codec };
}

/**
 * La posa dall'anteprima della fotocamera, per il controllo prima di registrare (14/12, Ste: «la registrazione deve
 * essere facile da fare per il ragazzo»): corpo tutto dentro, di lato o di fronte. Un fotogramma rimpicciolito, il
 * modello normale, lo stesso orologio crescente dell'analisi.
 */
let telaVivo: HTMLCanvasElement | null = null;
export async function posaDalVivo(video: HTMLVideoElement): Promise<Punto[] | null> {
  const W = video.videoWidth, H = video.videoHeight;
  if (!W || !H || video.readyState < 2) return null;
  const lm = await caricaLandmarker('full');
  const scala = Math.min(1, 480 / Math.max(W, H));
  telaVivo = telaVivo ?? document.createElement('canvas');
  telaVivo.width = Math.max(1, Math.round(W * scala)); telaVivo.height = Math.max(1, Math.round(H * scala));
  const ctx = telaVivo.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, telaVivo.width, telaVivo.height);
  let ts = Math.round(performance.now());
  if (ts <= ultimoTs) ts = ultimoTs + 1;
  ultimoTs = ts;
  const p = lm.detectForVideo(telaVivo, ts).landmarks?.[0];
  return p ? p.map((q) => ({ x: q.x * W, y: q.y * H, v: q.visibility ?? 1 })) : null;
}
