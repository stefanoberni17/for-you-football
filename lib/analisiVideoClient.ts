/**
 * L'analisi di un video di test, sul telefono (solo client). Era dentro la pagina di prova /prova/test-video; dal 14/12
 * la usano anche i test dal video del Corpo (/allenamento/test/video).
 *
 * Salti: lettura veloce di tutto il video, poi la rilettura attorno a ogni salto con il modello grande (dal file con
 * WebCodecs, o riproducendo lentamente se mancano fotogrammi), i tempi rimessi al vero per il Rallentatore.
 * Equilibrio e caviglia: una lettura sola, 10-15 fotogrammi al secondo, con il video che scorre al doppio.
 * Corsa: lettura veloce per trovare il tratto tra i cinesini, poi quel tratto con il modello grande.
 */
import { alTempoVero, analizzaTest, avvisoRallentatore, fattoreRallentatore, stimaRallentamento, trattiDaRileggere, unisciFotogrammi, type Fotogramma, type RisultatoTest, type TestSalto } from './analisiSalti';
import type { VideoTracciato } from './tracciamentoVideo';
import { analizzaCorsa, finestraCorsa, type Cono, type RisultatoCorsa, type TestCorsa } from './corsaVideo';

export interface Riletti { letti: number; attesi: number; fps: number; picco: number | null; modo: string }
export interface EsitoSalto { tracciato: VideoTracciato; fattore: number; stimaK: number | null; riletti: Riletti | null; risultato: RisultatoTest }

export interface Richiami {
  progresso: (f: number) => void;
  /** true quando comincia la rilettura attorno ai salti */
  rilettura?: (si: boolean) => void;
  serveTocco: (serve: boolean) => void;
  annulla: { fermo: boolean };
}

/** I fotogrammi al secondo scritti nel file, arrotondati al valore standard più vicino */
export function fpsStandard(n: number | null): number | null {
  return n == null ? null : ([24, 25, 30, 48, 50, 60, 90, 100, 120, 240].find((x) => Math.abs(x / n - 1) < 0.03) ?? Math.round(n));
}

export async function analizzaSalto(o: {
  video: HTMLVideoElement; file: Blob | null; fpsFile: number | null; rallentatore: 120 | 240 | null; test: TestSalto;
} & Richiami): Promise<EsitoSalto> {
  const mod = await import('./tracciamentoVideo');
  const { video: v, file, fpsFile, rallentatore, test, progresso, serveTocco, annulla } = o;
  let tr = await mod.tracciaVideo(v, progresso, annulla, serveTocco, { rallenta: false });
  let riletti: Riletti | null = null;
  const lettiAlSecondo = tr.fotogrammi.length / Math.max(0.1, tr.durata);
  // Un video con più fotogrammi al secondo di quelli che Safari consegna riproducendo (l'iPhone a 120: 30-60; 13/12):
  // la rilettura serve ai tempi. Altrimenti, con il file in mano, si rilegge lo stesso attorno ai salti con il modello
  // grande a risoluzione piena: serve agli angoli (14/12)
  const ritmo = fpsFile != null && fpsFile > 65 ? fpsFile
    : rallentatore && fattoreRallentatore(rallentatore, tr.fpsPicco ?? tr.fps) === 1 ? rallentatore : null;
  const servonoTempi = !!ritmo && lettiAlSecondo < ritmo * 0.7;
  const prima = analizzaTest(test, tr.fotogrammi, { altezzaImmagine: tr.altezza });
  const tratti = trattiDaRileggere(prima);
  if (tratti.length && (servonoTempi || file)) {
    const fps = servonoTempi ? Math.min(240, ritmo as number) : (fpsFile ?? tr.fps);
    o.rilettura?.(true); progresso(0);
    const secondi = tratti.reduce((n, [a, b]) => n + b - a, 0);
    // Prima dal file, fotogramma per fotogramma (WebCodecs) e con il modello grande; se il browser non sa farlo e
    // mancano fotogrammi, si rilegge riproducendo lentamente
    let lenti: { fotogrammi: Fotogramma[] } | null = null;
    let perche = '';
    if (file) {
      try {
        const df = await mod.tracciaDalFile(file, tratti, progresso, annulla, { preciso: true });
        if (df.larghezza === tr.larghezza && df.altezza === tr.altezza && df.letti >= secondi * fps * 0.5) {
          lenti = df;
          riletti = { letti: df.letti, attesi: Math.round(secondi * fps), fps: mod.frequenza(df.fotogrammi.map((x) => x.t)).fps, picco: null, modo: `dal file (${df.codec}), modello grande` };
        } else perche = `dal file non torna: ${df.larghezza}×${df.altezza}, ${df.letti} fotogrammi`;
      } catch (e) {
        if ((e as Error)?.message === 'annullato') throw e;
        perche = `dal file no: ${(e as Error)?.message ?? e}`;
      }
    }
    if (!lenti && servonoTempi) {
      progresso(0);
      const r2 = await mod.tracciaVideo(v, progresso, annulla, serveTocco, { tratti, preciso: true });
      lenti = r2;
      riletti = { letti: r2.fotogrammi.length, attesi: Math.round(secondi * fps), fps: r2.fps, picco: r2.fpsPicco, modo: `lentamente, modello grande${perche ? `; ${perche}` : ''}` };
    } else if (!lenti && perche) {
      riletti = { letti: 0, attesi: Math.round(secondi * fps), fps, picco: null, modo: `non riletti (${perche})` };
    }
    if (lenti) tr = { ...tr, fotogrammi: unisciFotogrammi(tr.fotogrammi, lenti.fotogrammi, fps) };
  }
  const fattore = fattoreRallentatore(rallentatore, fpsFile ?? tr.fpsPicco ?? tr.fps);
  const stima = stimaRallentamento(tr.fotogrammi);
  const risultato = analizzaTest(test, alTempoVero(tr.fotogrammi, fattore), { altezzaImmagine: tr.altezza });
  const avviso = avvisoRallentatore(fattore, stima);
  if (avviso) risultato.avvisi.unshift(avviso);
  return { tracciato: tr, fattore, stimaK: stima?.fattore ?? null, riletti, risultato };
}

/** Equilibrio e caviglia: movimenti lenti, bastano pochi fotogrammi al secondo (10 per l'equilibrio, 15 per la
 *  caviglia); il video scorre al doppio, così 70 secondi di equilibrio non diventano minuti di attesa */
export const FPS_LENTI = 15;
export const VELOCITA_LENTI = 2;
export async function leggiMovimentoLento(o: { video: HTMLVideoElement; fps?: number; preciso?: boolean } & Richiami): Promise<VideoTracciato> {
  const mod = await import('./tracciamentoVideo');
  // `preciso` = il modello grande sul fotogramma intero: la caviglia (15/12, sul video di Ste da vicino il modello
  // normale metteva la tibia a 13°, quello grande a 36° come a occhio)
  return mod.tracciaVideo(o.video, o.progresso, o.annulla, o.serveTocco, { rallenta: false, fpsMax: o.fps ?? FPS_LENTI, velocita: VELOCITA_LENTI, preciso: o.preciso });
}

/** La corsa (14/12): una lettura veloce di tutto il video (8 fotogrammi al secondo, video al doppio) per trovare dove
 *  si corre tra i cinesini, poi quel tratto riletto fotogramma per fotogramma con il modello grande a risoluzione
 *  piena (la persona è lontana e piccola): dal file con WebCodecs, o riproducendo lentamente */
export const FPS_CERCA_CORSA = 8;
export async function analizzaCorsaVideo(o: {
  video: HTMLVideoElement; file: Blob | null; fpsFile: number | null; rallentatore: 120 | 240 | null;
  tipo: TestCorsa; coni: Cono[]; vLanciata?: number | null;
} & Richiami): Promise<{ risultato: RisultatoCorsa; fattore: number; tratto: [number, number]; modo: string }> {
  const mod = await import('./tracciamentoVideo');
  const { video: v, file, progresso, annulla, serveTocco } = o;
  const cerca = await mod.tracciaVideo(v, (f) => progresso(f * 0.35), annulla, serveTocco, { rallenta: false, fpsMax: FPS_CERCA_CORSA, velocita: 2 });
  const fattore = fattoreRallentatore(o.rallentatore, o.fpsFile ?? cerca.fpsPicco ?? cerca.fps);
  const tratto = finestraCorsa(o.tipo, cerca.fotogrammi, o.coni, cerca.durata, fattore);
  if (!tratto) {
    return { risultato: analizzaCorsa(o.tipo, alTempoVero(cerca.fotogrammi, fattore), o.coni, { vLanciata: o.vLanciata }), fattore, tratto: [0, cerca.durata], modo: 'lettura veloce' };
  }
  o.rilettura?.(true);
  const avanti = (f: number) => progresso(0.35 + f * 0.65);
  let fotogrammi: Fotogramma[] | null = null, modo = '';
  if (file) {
    try {
      const df = await mod.tracciaDalFile(file, [tratto], avanti, annulla, { preciso: true });
      if (df.larghezza === cerca.larghezza && df.altezza === cerca.altezza && df.letti > 10) { fotogrammi = df.fotogrammi; modo = `dal file (${df.codec}), modello grande`; }
    } catch (e) {
      if ((e as Error)?.message === 'annullato') throw e;
    }
  }
  if (!fotogrammi) {
    fotogrammi = (await mod.tracciaVideo(v, avanti, annulla, serveTocco, { tratti: [tratto], preciso: true })).fotogrammi;
    modo = 'lentamente, modello grande';
  }
  return { risultato: analizzaCorsa(o.tipo, alTempoVero(fotogrammi, fattore), o.coni, { vLanciata: o.vLanciata }), fattore, tratto, modo };
}
