'use client';

import { useEffect, useState } from 'react';
import { authFetch } from '@/lib/authFetch';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import DailyCheckinModal from './DailyCheckinModal';
import { CheckinContext } from './CheckinContext';
import { todayItaly, dateItaly } from '@/lib/dateItaly';
import { trackOnboarding } from '@/lib/onboardingTrack';
import { checkinFatto } from '@/lib/checkinRighe';
import { momentoDi } from '@/lib/battito';
import { daProporre } from '@/lib/praticaMattino';
import StanchezzaPopup, { type LetturaMattino } from './StanchezzaPopup';
import PraticaMattinoPopup, { MATTINO_FATTA, MATTINO_NO } from './PraticaMattinoPopup';

export default function GlobalCheckinWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [userId, setUserId] = useState<string>('');
  const [showCheckin, setShowCheckin] = useState(false);
  const [checkinDone, setCheckinDone] = useState(true);
  // Il battito già misurato oggi da I tuoi dati (15/12): il foglio lo mostra invece di chiederlo di nuovo
  // La pratica del mattino (21/12): dopo il check-in, a chi fa il percorso della Mente
  const [percorso, setPercorso] = useState<{ settimana: number } | null>(null);
  const [showPratica, setShowPratica] = useState(false);
  const [lettura, setLettura] = useState<LetturaMattino | null>(null); // 27/12: la stanchezza, solo quando serve e a chi ha il Corpo
  const [battitoOggi, setBattitoOggi] = useState<{ bpm: number; rmssd: number | null; qualita: 'buona' | 'media' } | null>(null);

  const skipPages = ['/login', '/register', '/reset-password', '/onboarding', '/pricing', '/beta-complete', '/riattiva', '/completa-profilo', '/scopri'];
  // /allenamento/* è il binario training, separato dal rituale mentale
  const shouldShow = !(skipPages.includes(pathname) || pathname.startsWith('/auth/') || pathname.startsWith('/scopri/') || pathname.startsWith('/prova')) && !pathname.startsWith('/allenamento');

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !shouldShow) {
        setCheckinDone(true);
        return;
      }

      setUserId(session.user.id);

      // app_open: una volta al giorno per device (il server deduplica per utente).
      // È il dato per le coorti D7/D28: "ha riaperto l'app", non "il bot gli ha scritto".
      const today = todayItaly();
      try {
        if (localStorage.getItem('appOpenLogged') !== today) {
          localStorage.setItem('appOpenLogged', today);
          trackOnboarding('app_open');
        }
      } catch { /* storage non disponibile */ }

      // "Salta per oggi" persistito: il rituale non riappare fino a domani
      if (localStorage.getItem('ritualSkipped') === today) {
        setCheckinDone(true);
        return;
      }

      // Check-in dal giorno 2: prima del primo contenuto non si chiede nulla
      // (review 13/9: quattro slider prima ancora di "Inizia: Giorno 1").
      // "Giorno 2" = almeno un giorno del percorso completato PRIMA di oggi, oppure (19/12, chi usa solo il Corpo)
      // una seduta del Corpo fatta prima di oggi: senza, niente recupero, battito del mattino e tetto personale.
      try {
        const [{ data: done }, { data: sedute }, { data: prof }] = await Promise.all([
          supabase.from('user_day_progress').select('completed_at').eq('user_id', session.user.id).eq('completed', true)
            .not('completed_at', 'is', null).order('completed_at', { ascending: true }).limit(1),
          supabase.from('training_session_completions').select('completed_at').eq('user_id', session.user.id)
            .order('completed_at', { ascending: true }).limit(1),
          supabase.from('profiles').select('current_week').eq('user_id', session.user.id).maybeSingle(),
        ]);
        if (done?.[0]) setPercorso({ settimana: prof?.current_week || 1 });
        const prime = [done?.[0]?.completed_at, sedute?.[0]?.completed_at].filter((d): d is string => !!d).map(dateItaly).sort();
        const first = prime[0];
        if (!first || first >= today) {
          setCheckinDone(true);
          return;
        }
      } catch {
        setCheckinDone(true);
        return;
      }

      try {
        const res = await authFetch(`/api/checkin?userId=${session.user.id}`);
        const data = await res.json();
        // Una riga con il solo battito (misurato da I tuoi dati, 15/12) non è un check-in: il foglio si apre lo stesso
        if (!checkinFatto(data.checkin)) {
          const c = data.checkin;
          if (c && typeof c.battito_bpm === 'number' && (c.battito_qualita === 'buona' || c.battito_qualita === 'media')) {
            setBattitoOggi({ bpm: c.battito_bpm, rmssd: typeof c.battito_rmssd === 'number' ? c.battito_rmssd : null, qualita: c.battito_qualita });
          }
          setShowCheckin(true);
          setCheckinDone(false);
        } else {
          setCheckinDone(true);
        }
      } catch {
        setCheckinDone(true);
      }
    };

    init();
    // Volutamente NON includiamo `pathname`: il check va fatto una volta per
    // sessione (e quando si transita da skip-page → app).
  }, [shouldShow]);

  const handleComplete = async () => {
    // Dopo il check-in: l'avviso sulla seduta di oggi o la domanda sulla stanchezza (al massimo 3 secondi di attesa)
    const l = await Promise.race([
      authFetch('/api/training/lettura').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      new Promise<null>((ok) => setTimeout(() => ok(null), 3000)),
    ]) as LetturaMattino | null;
    setShowCheckin(false);
    if (l && (l.avviso || l.domanda)) { setLettura(l); return; }
    dopoLaLettura();
  };

  const dopoLaLettura = () => {
    const oggi = todayItaly();
    let fatta = false, no = false;
    try { fatta = localStorage.getItem(MATTINO_FATTA) === oggi; no = localStorage.getItem(MATTINO_NO) === oggi; } catch { /* niente */ }
    // Il resto del rituale (Reset, settimana con la squadra) aspetta che la pratica si chiuda
    if (daProporre({ mattino: momentoDi(new Date()) === 'mattino', percorso: !!percorso, fattaOggi: fatta, rifiutataOggi: no })) {
      setShowPratica(true);
      return;
    }
    setCheckinDone(true);
  };

  const handleSkip = () => {
    // Saltare il check-in = saltare il rituale del mattino per oggi
    // (anche MeditationPopup legge questa chiave e non si propone)
    localStorage.setItem('ritualSkipped', todayItaly());
    setShowCheckin(false);
    setCheckinDone(true);
  };

  return (
    <CheckinContext.Provider value={{ checkinDone }}>
      {shouldShow && showCheckin && userId && (
        <DailyCheckinModal
          userId={userId}
          onComplete={handleComplete}
          onSkip={handleSkip}
          battitoIniziale={battitoOggi}
        />
      )}
      {shouldShow && lettura && <StanchezzaPopup lettura={lettura} onClose={() => { setLettura(null); dopoLaLettura(); }} />}
      {shouldShow && showPratica && userId && percorso && (
        <PraticaMattinoPopup settimana={percorso.settimana} userId={userId} onClose={() => { setShowPratica(false); setCheckinDone(true); }} />
      )}
      {children}
    </CheckinContext.Provider>
  );
}
