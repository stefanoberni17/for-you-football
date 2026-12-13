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
/** Velocità di riproduzione durante l'analisi (il video si ferma comunque su ogni fotogramma finché la posa non è letta) */
export const VELOCITA_ANALISI = 0.25;
/** La più bassa: sotto 1/16 i browser rifiutano la velocità */
export const VELOCITA_MIN = 0.07;
/** Il lato più lungo dell'immagine data a MediaPipe (il modello lavora comunque a 256 pixel) */
export const LATO_MAX = 960;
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
  /** a passi: fotogrammi da rileggere che il browser ha mostrato sbagliati (ripetuti, poi scartati) o senza tempo */
  controlli: { ripetuti: number; scartati: number; senzaTempo: number };
}

type Landmarker = {
  detectForVideo: (v: HTMLVideoElement | HTMLCanvasElement, ts: number) => { landmarks: { x: number; y: number; visibility?: number }[][] };
  close: () => void;
};

let landmarker: Promise<Landmarker> | null = null;

/** Il motore e il modello: si scaricano una volta per pagina */
export function caricaLandmarker(): Promise<Landmarker> {
  if (!landmarker) {
    landmarker = (async () => {
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
      const crea = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODELLO_URL, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.4,
        minPosePresenceConfidence: 0.4,
        minTrackingConfidence: 0.4,
      });
      try { return (await crea('GPU')) as unknown as Landmarker; } catch { return (await crea('CPU')) as unknown as Landmarker; }
    })();
    landmarker.catch(() => { landmarker = null; });
  }
  return landmarker;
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
    /** a passi: niente riproduzione, si salta a ogni fotogramma (1/passo di secondo). Per i Rallentatori dell'iPhone,
     *  di cui Safari riproducendo consegna 30-60 fotogrammi al secondo su 120 (13/12, IMG_1822) */
    passo?: number;
    /** con `passo`: solo questi fotogrammi (indici), non tutto il video */
    solo?: number[];
    /** false: alla velocità di analisi fissa, senza rallentare per i video con tanti fotogrammi */
    rallenta?: boolean;
  } = {},
): Promise<VideoTracciato> {
  const lm = await caricaLandmarker();
  if (video.readyState < 1) await new Promise<void>((ok, ko) => { video.onloadedmetadata = () => ok(); video.onerror = () => ko(new Error('video')); });
  const W = video.videoWidth, H = video.videoHeight, durata = video.duration;
  const v = video as ConCallback;
  const fotogrammi: Fotogramma[] = [];

  // Ogni fotogramma si copia in un'immagine normale e più piccola prima di MediaPipe (13/12, IMG_1822: il
  // Rallentatore dell'iPhone è HEVC a 10 bit in HDR, e il browser non è riuscito ad analizzarlo). La posa esce in
  // coordinate da 0 a 1, quindi si riporta alla misura vera del video.
  const scala = Math.min(1, LATO_MAX / Math.max(W, H));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(W * scala)); tela.height = Math.max(1, Math.round(H * scala));
  const ctx = tela.getContext('2d', { willReadFrequently: false });
  // MediaPipe vuole tempi crescenti e li usa per ammorbidire la posa tra un fotogramma e l'altro: i tempi gli arrivano
  // con le distanze vere, e quando il tempo torna indietro (un'altra analisi, la rilettura attorno ai salti) si
  // riparte un secondo dopo l'ultimo. Con tempi a un millesimo l'uno dall'altro ripeteva la posa di prima (13/12)
  let spostamento = 0, tLetto: number | null = null;
  const leggi = (t: number) => {
    if (tLetto == null || t <= tLetto) spostamento = Math.max(0, ultimoTs + 1000 - t * 1000);
    tLetto = t;
    let ts = Math.round(t * 1000 + spostamento);
    if (ts <= ultimoTs) ts = ultimoTs + 1;
    ultimoTs = ts;
    if (ctx) ctx.drawImage(video, 0, 0, tela.width, tela.height);
    const r = lm.detectForVideo(ctx ? tela : video, ts);
    const p = r.landmarks?.[0];
    const punti: Punto[] | null = p ? p.map((q) => ({ x: q.x * W, y: q.y * H, v: q.visibility ?? 1 })) : null;
    fotogrammi.push({ t, punti });
  };

  video.pause();
  video.currentTime = 0;
  await new Promise((ok) => { video.onseeked = () => ok(null); setTimeout(ok, 500); });
  video.muted = true;
  video.playbackRate = VELOCITA_ANALISI;

  let ultimoT = -1, passoMin = Infinity;
  const controlli = { ripetuti: 0, scartati: 0, senzaTempo: 0 };
  if (opzioni.passo) {
    // A passi: il tempo al centro di ogni fotogramma, il video fermo lì, la posa letta quando il fotogramma è pronto
    const passo = 1 / opzioni.passo;
    const n = Math.floor(durata / passo);
    const indici = opzioni.solo ? opzioni.solo.filter((i) => i >= 0 && i < n) : Array.from({ length: n }, (_, i) => i);
    for (let k = 0; k < indici.length; k++) {
      if (annulla.fermo) throw new Error('annullato');
      const i = indici[k];
      // Il fotogramma mostrato dev'essere quello chiesto: Safari a volte, dopo il salto, mostra ancora il vecchio
      // (13/12, due fotogrammi riletti con la posa sbagliata spostavano il pavimento e anticipavano lo stacco).
      // Se il tempo non torna si riprova una volta, poi il fotogramma si scarta; senza tempo dal browser si tiene
      let mostrato = await vaiA(video, (i + 0.5) * passo);
      const giusto = (m: number | null) => m == null || Math.abs(m - i * passo) < passo * 0.5 || Math.abs(m - (i + 0.5) * passo) < passo * 0.5;
      if (!giusto(mostrato)) { controlli.ripetuti++; mostrato = await vaiA(video, (i + 0.5) * passo); }
      if (!giusto(mostrato)) { controlli.scartati++; progresso((k + 1) / indici.length); continue; }
      if (mostrato == null) controlli.senzaTempo++;
      leggi(i * passo);
      progresso((k + 1) / indici.length);
    }
  } else if (v.requestVideoFrameCallback) {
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
      const sorveglia = () => { if (guardia) clearTimeout(guardia); guardia = setTimeout(() => { if (document.hidden || rifiuti >= 5) { sorveglia(); return; } if (video.ended || video.currentTime >= durata - 0.1) fine(); else riparti(); }, 1500); };
      const avanti = (_now: number, meta: { mediaTime: number }) => {
        if (finito) return;
        video.pause();
        if (annulla.fermo) { sbaglio(new Error('annullato')); return; }
        // un video con tanti fotogrammi al secondo (il Rallentatore a 120) scorre più lento, così il telefono li
        // legge tutti (13/12, IMG_1822: Safari ne leggeva 60 su 120 alla velocità di prima)
        if (ultimoT >= 0 && meta.mediaTime - ultimoT > 0.002) passoMin = Math.min(passoMin, meta.mediaTime - ultimoT);
        ultimoT = meta.mediaTime;
        if (opzioni.rallenta !== false && Number.isFinite(passoMin)) {
          const giusta = Math.max(VELOCITA_MIN, Math.min(VELOCITA_ANALISI, VELOCITA_ANALISI * passoMin * 30));
          if (giusta < video.playbackRate - 0.005) { try { video.playbackRate = giusta; } catch { /* resta com'è */ } }
        }
        try { leggi(meta.mediaTime); } catch (e) { sbaglio(e); return; }
        progresso(Math.min(1, meta.mediaTime / Math.max(0.1, durata)));
        if (video.ended || meta.mediaTime >= durata - 0.001) { fine(); return; }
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
    for (let t = 0; t < durata; t += 1 / 30) {
      if (annulla.fermo) throw new Error('annullato');
      video.currentTime = t;
      await new Promise((ok) => { video.onseeked = () => ok(null); setTimeout(ok, 1000); });
      leggi(t);
      progresso(t / durata);
    }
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
  const passi = fotogrammi.slice(1).map((x, i) => x.t - fotogrammi[i].t).filter((d) => d > 0);
  const persi = passi.reduce((n, d) => n + Math.max(0, Math.round(d / base) - 1), 0);
  progresso(1);
  return { fotogrammi, larghezza: W, altezza: H, durata, fps, fpsPicco: f.variabile ? f.picco : null, persi, velocita, controlli };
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

/** Il video fermo sul tempo `t`, con il fotogramma pronto da copiare (seeked, poi il fotogramma mostrato o due giri
 *  di disegno se il browser non lo dice) */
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
