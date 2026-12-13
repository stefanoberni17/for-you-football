/**
 * Il tracciamento della posa su un video, nel browser (13/12, pagina di prova `/prova/test-video`).
 *
 * MediaPipe Pose Landmarker gira sul telefono: il video non lascia il telefono. Dalla rete arrivano solo il motore
 * (WebAssembly, da jsDelivr) e il modello (da Google), uguali per tutti. Il video si riproduce e a ogni fotogramma
 * decodificato (`requestVideoFrameCallback`) si ferma, si legge la posa con il suo tempo vero (`mediaTime`) e riparte:
 * così nessun fotogramma si perde anche se il telefono è lento, e i tempi sono quelli del video.
 *
 * Solo client: si importa dinamicamente dalla pagina.
 */
import type { Fotogramma, Punto } from './analisiSalti';

export const VERSIONE_MEDIAPIPE = '1.2.3';
export const WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSIONE_MEDIAPIPE}/wasm`;
export const MODELLO_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
/** Velocità di riproduzione durante l'analisi (il video si ferma comunque su ogni fotogramma finché la posa non è letta) */
export const VELOCITA_ANALISI = 0.25;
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
}

type Landmarker = {
  detectForVideo: (v: HTMLVideoElement, ts: number) => { landmarks: { x: number; y: number; visibility?: number }[][] };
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
export async function tracciaVideo(video: HTMLVideoElement, progresso: (f: number) => void, annulla: { fermo: boolean }): Promise<VideoTracciato> {
  const lm = await caricaLandmarker();
  if (video.readyState < 1) await new Promise<void>((ok, ko) => { video.onloadedmetadata = () => ok(); video.onerror = () => ko(new Error('video')); });
  const W = video.videoWidth, H = video.videoHeight, durata = video.duration;
  const v = video as ConCallback;
  const fotogrammi: Fotogramma[] = [];
  let ultimoTs = -1;

  const leggi = (t: number) => {
    let ts = Math.round(t * 1000);
    if (ts <= ultimoTs) ts = ultimoTs + 1; // MediaPipe vuole tempi crescenti
    ultimoTs = ts;
    const r = lm.detectForVideo(video, ts);
    const p = r.landmarks?.[0];
    const punti: Punto[] | null = p ? p.map((q) => ({ x: q.x * W, y: q.y * H, v: q.visibility ?? 1 })) : null;
    fotogrammi.push({ t, punti });
  };

  video.pause();
  video.currentTime = 0;
  await new Promise((ok) => { video.onseeked = () => ok(null); setTimeout(ok, 500); });
  video.muted = true;
  video.playbackRate = VELOCITA_ANALISI;

  if (v.requestVideoFrameCallback) {
    // Il video si ferma su ogni fotogramma finché la posa non è letta, poi riparte: anche un telefono lento non ne salta.
    await new Promise<void>((ok, ko) => {
      let finito = false, guardia: ReturnType<typeof setTimeout> | null = null;
      const fine = () => { if (finito) return; finito = true; if (guardia) clearTimeout(guardia); video.pause(); ok(); };
      const sbaglio = (e: unknown) => { if (finito) return; finito = true; if (guardia) clearTimeout(guardia); video.pause(); ko(e); };
      // se dopo la ripartenza non arriva un fotogramma, il video è finito (alcuni browser non mandano «ended»)
      const sorveglia = () => { if (guardia) clearTimeout(guardia); guardia = setTimeout(() => { if (video.ended || video.currentTime >= durata - 0.1) fine(); else video.play().catch(sbaglio); }, 1500); };
      const avanti = (_now: number, meta: { mediaTime: number }) => {
        if (finito) return;
        video.pause();
        if (annulla.fermo) { sbaglio(new Error('annullato')); return; }
        try { leggi(meta.mediaTime); } catch (e) { sbaglio(e); return; }
        progresso(Math.min(1, meta.mediaTime / Math.max(0.1, durata)));
        if (video.ended || meta.mediaTime >= durata - 0.001) { fine(); return; }
        v.requestVideoFrameCallback!(avanti);
        video.play().catch(sbaglio);
        sorveglia();
      };
      video.onended = () => fine();
      v.requestVideoFrameCallback!(avanti);
      video.play().catch(sbaglio);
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
  video.playbackRate = 1;
  video.currentTime = 0;

  // fotogrammi al secondo veri: la mediana dei salti di tempo, portata alla frequenza standard più vicina se è a meno del 6 %
  const passi = fotogrammi.slice(1).map((f, i) => f.t - fotogrammi[i].t).filter((d) => d > 0).sort((a, b) => a - b);
  const mediana = passi.length ? passi[Math.floor(passi.length / 2)] : 1 / 30;
  const standard = FPS_STANDARD.find((f) => Math.abs(f * mediana - 1) < 0.06);
  const fps = standard ?? Math.round(1 / mediana);
  const base = 1 / fps;
  const persi = passi.reduce((n, d) => n + Math.max(0, Math.round(d / base) - 1), 0);
  progresso(1);
  return { fotogrammi, larghezza: W, altezza: H, durata, fps, persi };
}

/** Le linee dello scheletro da disegnare (gambe e bacino, spalle, braccia) */
export const OSSA: [number, number][] = [
  [11, 12], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [27, 31], [29, 31],
  [24, 26], [26, 28], [28, 30], [28, 32], [30, 32],
  [11, 13], [13, 15], [12, 14], [14, 16],
];
