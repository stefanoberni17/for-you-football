'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Leaf, Volume2, VolumeX, Waves } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useWakeLock } from '@/lib/useWakeLock';
import { todayItaly } from '@/lib/dateItaly';
import { trackOnboarding } from '@/lib/onboardingTrack';
import { markSessionActive } from '@/lib/activeSession';
import { bip, sblocca } from '@/lib/voce';
import { audioFraseMattino } from '@/lib/praticaMattinoAudio';
import {
  DURATA_MATTINO_DEFAULT, DURATE_MATTINO, fraseAl, frasiPratica, PRATICHE, praticaDiOggi, praticheAperte, SETTIMANA_SCELTA,
  type DurataMattino,
} from '@/lib/praticaMattino';
import { Button, Chip, Sheet } from '@/components/ui';

/**
 * La pratica del mattino (21/12, Ste): dopo il battito e il check-in, 3 o 5 minuti di respiro normale con la cosa
 * della settimana (`lib/praticaMattino.ts`). Facoltativa: «Oggi no» vale fino a domani. Fatta, conta come un Reset
 * (non si ripropone da solo oggi) e lascia l'evento `pratica_mattino`. Con gli occhi chiusi le frasi le dice la voce
 * di Ste (dal 23/12, registrate: `lib/praticaMattinoAudio.ts`; prima la voce del telefono), con un suono leggero quando
 * cambiano.
 */

export const MATTINO_FATTA = 'mattino.fatta';
export const MATTINO_NO = 'mattino.no';
const CHIAVE_DURATA = 'mattino.durata';
const CHIAVE_VOCE = 'mattino.voce';
const CHIAVE_SCELTA = 'mattino.scelta';
const CHIAVE_AUDIO = 'reset.audio';
const AUDIO_SRC = { nature: '/audio/nature-meditation.mp3', focus: '/audio/focus-meditation.mp3' } as const;
type Audio = 'nature' | 'focus' | 'mute';

/** La voce di Ste: lo stesso elemento audio per tutte le frasi, sbloccato dal tocco su «Inizia» (iPhone) */
function dici(el: HTMLAudioElement | null, testo: string) {
  const src = audioFraseMattino(testo);
  if (!el || !src) return;
  el.src = src; el.volume = 1;
  el.play().catch(() => { /* senza voce: la frase resta sullo schermo */ });
}

function leggi(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }
function scrivi(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* niente */ } }

export default function PraticaMattinoPopup({ settimana, userId, onClose }: { settimana: number; userId: string; onClose: () => void }) {
  const [fase, setFase] = useState<'setup' | 'pratica'>('setup');
  const [durata, setDurata] = useState<DurataMattino>(() => (Number(leggi(CHIAVE_DURATA)) === 180 ? 180 : DURATA_MATTINO_DEFAULT));
  const [voce, setVoce] = useState(() => leggi(CHIAVE_VOCE) !== 'no');
  const [scelta, setScelta] = useState<string | null>(() => leggi(CHIAVE_SCELTA));
  const [audio, setAudio] = useState<Audio>(() => { const a = leggi(CHIAVE_AUDIO); return a === 'nature' || a === 'focus' ? a : 'mute'; });
  const [trascorsi, setTrascorsi] = useState(0);
  const finisceRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const voceRef = useRef<HTMLAudioElement | null>(null);
  const ultimaFrase = useRef<number>(-1);
  useWakeLock(fase === 'pratica');

  const pratica = praticaDiOggi(settimana, scelta);
  const frasi = useMemo(() => frasiPratica(pratica.id, durata), [pratica.id, durata]);
  const frase = fraseAl(frasi, trascorsi);
  const finito = trascorsi >= durata;

  // il tempo a timestamp: regge allo schermo spento
  useEffect(() => {
    if (fase !== 'pratica') { markSessionActive(false); return; }
    markSessionActive(true);
    const tick = () => {
      const fine = finisceRef.current ?? Date.now();
      setTrascorsi(Math.min(durata, Math.max(0, durata - Math.ceil((fine - Date.now()) / 1000))));
    };
    tick();
    const i = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick); markSessionActive(false); };
  }, [fase, durata]);

  // a ogni frase nuova un suono leggero e, se c'è, la voce; alla fine due suoni
  useEffect(() => {
    if (fase !== 'pratica' || !frase) return;
    if (frase.da !== ultimaFrase.current) {
      ultimaFrase.current = frase.da;
      if (frase.da > 0) bip(160, 660);
      if (voce) { const t = frase.testo; setTimeout(() => dici(voceRef.current, t), frase.da > 0 ? 400 : 0); }
    }
  }, [fase, frase, voce]);
  useEffect(() => {
    if (fase !== 'pratica' || !finito) return;
    bip(300, 880); setTimeout(() => bip(500, 660), 350);
    audioRef.current?.pause();
    voceRef.current?.pause();
  }, [fase, finito]);

  const suona = (a: Audio) => {
    const el = audioRef.current;
    if (!el) return;
    if (a === 'mute') { el.pause(); return; }
    if (!el.src.endsWith(AUDIO_SRC[a])) { el.src = AUDIO_SRC[a]; el.load(); }
    el.loop = true; el.volume = 0.25;
    el.play().catch(() => setAudio('mute'));
  };
  const cambiaAudio = (a: Audio) => { setAudio(a); scrivi(CHIAVE_AUDIO, a); suona(a); };

  const inizia = () => {
    sblocca();
    scrivi(CHIAVE_DURATA, String(durata));
    finisceRef.current = Date.now() + durata * 1000;
    setTrascorsi(0);
    setFase('pratica');
    // la prima frase parte dentro il tocco, così il telefono lascia suonare anche le altre
    const prima = frasiPratica(pratica.id, durata)[0];
    if (voce && prima) { ultimaFrase.current = prima.da; dici(voceRef.current, prima.testo); } else ultimaFrase.current = -1;
    if (audio !== 'mute') suona(audio);
  };

  const chiudi = () => { voceRef.current?.pause(); audioRef.current?.pause(); onClose(); };

  const oggiNo = () => {
    scrivi(MATTINO_NO, todayItaly());
    trackOnboarding('pratica_mattino_no', { settimana });
    chiudi();
  };

  const fatta = async () => {
    const oggi = todayItaly();
    scrivi(MATTINO_FATTA, oggi);
    const secondi = Math.min(durata, trascorsi);
    // conta come un Reset: non si ripropone da solo oggi, e la Carta la vede nella Presenza
    await supabase.from('profiles').update({ last_meditation_completed: oggi }).eq('user_id', userId);
    trackOnboarding('reset_completed', { auto: true, mattino: true, seconds: secondi });
    trackOnboarding('pratica_mattino', { settimana, pratica: pratica.id, secondi, durata });
    chiudi();
  };

  const minuti = Math.floor((durata - trascorsi) / 60), sec = (durata - trascorsi) % 60;
  const aperte = settimana >= SETTIMANA_SCELTA ? praticheAperte(settimana) : [];

  return (
    <>
      <audio ref={audioRef} preload="none" playsInline />
      <audio ref={voceRef} preload="auto" playsInline />

      <Sheet open={fase === 'setup'} onClose={oggiNo} closeLabel="Oggi no" eyebrow="Il rituale del mattino" title="La pratica del mattino" subtitle={pratica.titolo}
        footer={<>
          <Button variant="hero" size="lg" fullWidth onClick={inizia}>Inizia</Button>
          <Button variant="ghost" fullWidth onClick={oggiNo}>Oggi no</Button>
        </>}>
        <p className="mb-5 text-center text-body leading-relaxed text-app">{pratica.riga}</p>
        {aperte.length > 0 && (
          <div className="mb-5">
            <p className="mb-2 text-center text-body-sm text-muted">Questa la scegli tu</p>
            <div className="flex flex-wrap justify-center gap-2">
              {aperte.map((id) => (
                <Chip key={id} selected={pratica.id === id} onClick={() => { setScelta(id); scrivi(CHIAVE_SCELTA, id); }}>{PRATICHE[id].titolo}</Chip>
              ))}
            </div>
          </div>
        )}
        <p className="mb-2 text-center text-body-sm text-muted">Quanto tempo hai?</p>
        <div className="grid grid-cols-2 gap-2">
          {DURATE_MATTINO.map((d) => (
            <Chip key={d} size="lg" selected={durata === d} showCheck={false} onClick={() => setDurata(d)} className="w-full">{d / 60} minuti</Chip>
          ))}
        </div>
        <button type="button" onClick={() => { const v = !voce; setVoce(v); scrivi(CHIAVE_VOCE, v ? 'si' : 'no'); }}
          className="mx-auto mt-4 flex min-h-[44px] items-center gap-2 text-body-sm text-muted">
          {voce ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
          {voce ? 'La voce ti guida: puoi tenere gli occhi chiusi' : 'Senza voce: leggi le frasi sullo schermo'}
        </button>
      </Sheet>

      <Sheet open={fase === 'pratica'} fullscreen onClose={() => { voceRef.current?.pause(); audioRef.current?.pause(); setFase('setup'); }} closeLabel="Interrompi" title="La pratica del mattino" subtitle={pratica.titolo}>
        <div className="flex min-h-full flex-col items-center justify-between gap-6 py-4">
          <div className="flex w-full flex-1 flex-col items-center justify-center gap-6">
            <div className="relative h-[200px] w-[200px]">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-forest-400 to-forest-600 opacity-50" />
              <div className="absolute inset-0 flex items-center justify-center">
                <p className="font-display text-title-1 font-bold tabular-nums text-white">
                  {finito ? 'Fatto' : `${minuti}:${String(sec).padStart(2, '0')}`}
                </p>
              </div>
            </div>
            <p className="min-h-[4.5rem] max-w-sm text-center font-quote text-title-2 leading-relaxed text-forest-300" aria-live="polite">
              {frase?.testo}
            </p>
            {(finito || trascorsi >= durata * 0.6) && (
              <Button variant="hero" size="lg" fullWidth className="max-w-xs" onClick={fatta}>Ho finito</Button>
            )}
          </div>
          <div className="flex gap-2" role="group" aria-label="Suono di sottofondo">
            <Chip selected={audio === 'nature'} showCheck={false} onClick={() => cambiaAudio('nature')} icon={<Leaf size={16} aria-hidden />}>Natura</Chip>
            <Chip selected={audio === 'focus'} showCheck={false} onClick={() => cambiaAudio('focus')} icon={<Waves size={16} aria-hidden />}>Focus</Chip>
            <Chip selected={audio === 'mute'} showCheck={false} tone="neutral" onClick={() => cambiaAudio('mute')} icon={<VolumeX size={16} aria-hidden />}>Muto</Chip>
          </div>
        </div>
      </Sheet>
    </>
  );
}
