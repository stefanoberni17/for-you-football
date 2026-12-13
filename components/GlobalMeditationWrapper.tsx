'use client';

import { useEffect, useState } from 'react';
import { authFetch } from '@/lib/authFetch';
import { cachedJson } from '@/lib/clientCache';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { WEEK_RECORD_IDS, WEEK_TOOLS, WEEK_PRINCIPLES } from '@/lib/constants';
import { parolaDelReset, type RispostaRow } from '@/lib/risposteChiave';
import MeditationPopup from './MeditationPopup';
import { MeditationContext } from './MeditationContext';
import { useCheckin } from './CheckinContext';

export default function GlobalMeditationWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { checkinDone } = useCheckin();
  const [userId, setUserId] = useState<string>('');
  const [mantra, setMantra] = useState<string>('');
  const [weekName, setWeekName] = useState<string>('');
  // La parola del ragazzo per l'espirazione (22/11): dalle sue risposte, altrimenti «Reset.»
  const [parola, setParola] = useState<string>('Reset.');
  const [manualOpen, setManualOpen] = useState(false);

  // Skip popup su pagine pre-app e paywall
  const skipPages = ['/login', '/register', '/reset-password', '/onboarding', '/pricing', '/beta-complete', '/riattiva', '/completa-profilo', '/scopri'];
  const skipPage = skipPages.includes(pathname) || pathname.startsWith('/auth/') || pathname.startsWith('/scopri/') || pathname.startsWith('/prova');
  // /allenamento/* è il binario training, separato dal rituale mentale: niente Reset automatico, ma il Reset a richiesta
  // ("Arriva presente" prima della seduta, M12 20/10) deve funzionare → il popup si carica anche lì e si apre solo a mano
  const shouldShowPopup = !skipPage && !pathname.startsWith('/allenamento');
  const soloManuale = !skipPage && pathname.startsWith('/allenamento');

  useEffect(() => {
    const init = async () => {
      if (mantra) return; // già caricato — niente fetch Notion a ogni cambio rotta
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || (!shouldShowPopup && !soloManuale)) return;

      setUserId(session.user.id);

      const { data: profileData } = await supabase
        .from('profiles')
        .select('current_week')
        .eq('user_id', session.user.id)
        .single();

      const currentWeek = profileData?.current_week || 1;

      // Fire-and-forget: la parola non deve ritardare il popup
      authFetch('/api/risposte?chiavi=1')
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { risposte?: RispostaRow[] } | null) => {
          const p = d?.risposte ? parolaDelReset(d.risposte) : null;
          if (p) setParola(p);
        })
        .catch(() => {});

      if (WEEK_RECORD_IDS[currentWeek]) {
        const data = await cachedJson<{ error?: string; settimana?: { mantraDashboard?: string } }>(`settimana:${currentWeek}`, () => authFetch(`/api/settimana?week=${currentWeek}`));
        if (!data || data.error) return;

        const mantraText = (data?.settimana?.mantraDashboard || '')
          .replace(/<br>/g, '\n');

        // Fallback: senza mantra da Notion il popup non renderizzava mai.
        // Canone del Reset (W1-G3): "Reset." / "Riparto qui." / "Sono qui." — mai "Qui e ora".
        setMantra(mantraText || 'Reset.');
        const tool = WEEK_TOOLS[currentWeek] || '';
        const principle = WEEK_PRINCIPLES[currentWeek] || '';
        setWeekName(tool ? `${tool} — ${principle}` : `Settimana ${currentWeek}`);
      } else {
        // Oltre l'ultima settimana pubblicata: il Reset resta vivo (rituale +
        // "Reset rapido" in Palestra/SOS) con il mantra base — prima il popup
        // non montava mai e i bottoni erano morti.
        setMantra('Reset.');
        setWeekName('Il Reset — Presenza');
      }
    };

    init();
  }, [pathname, shouldShowPopup, soloManuale]);

  const openMeditation = () => setManualOpen(true);
  const handleClose = () => setManualOpen(false);

  return (
    <MeditationContext.Provider value={{ openMeditation, mantra, weekName }}>
      {userId && mantra && ((shouldShowPopup && checkinDone) || (soloManuale && manualOpen)) && (
        <MeditationPopup
          mantra={mantra}
          parola={parola}
          weekName={weekName}
          userId={userId}
          manualOpen={manualOpen}
          onClose={handleClose}
        />
      )}
      {children}
    </MeditationContext.Provider>
  );
}
