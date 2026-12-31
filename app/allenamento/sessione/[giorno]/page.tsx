'use client';

import { useCallback, useEffect, useState } from 'react';
import SchedaEsercizioView from '@/components/SchedaEsercizio';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import type { Giudizio } from '@/lib/trainingMemoriaBlocchi';
import { scopoItem, SCOPI } from '@/lib/scopoEsercizio';
import { doseDellaSeduta, RUOLO_LABEL, type RuoloForza } from '@/lib/ruoliForza';
import { authFetch } from '@/lib/authFetch';
import { DAY_NAMES } from '@/lib/constants';
import { nomeBloccoAtleta, durataLabel } from '@/lib/trainingLabels';
import { APERTURA_IDS, STATI_FASCIA, ZONE_FASCIA, tipoFeedbackBlocco, type StatoFascia } from '@/lib/trainingFascia';
import TrainingSessionPlayer, { type PlayerProgress, type SetLogInput } from '@/components/TrainingSessionPlayer';
import { isPausaTraSerie } from '@/lib/trainingResistenza';
import { esercizioAny, unitaItem, unitaLabel } from '@/lib/trainingExercise';
import { AlertTriangle, Calendar, CalendarClock, Check, Info, Pause, Play, ShieldAlert, Wind } from 'lucide-react';
import { useMeditation } from '@/components/MeditationContext';
import { hasActiveAccess } from '@/lib/checkAccess';
import { notaSpostamento, type Spostamento } from '@/lib/spostamenti';
import { accorciaSeduta, minutiPossibili } from '@/lib/sedutaCorta';
import { isCore } from '@/lib/coreForza';
import { isSedutaPesante, versioneLeggera } from '@/lib/letturaSedute';
import CambiaAttrezzi from '@/components/CambiaAttrezzi';
import { conteggiPerBlocco } from '@/lib/trainingSaltati';
import { fraseCosaPortare } from '@/lib/sedutaAttrezzi';
import { PRE_PARTITA_ID } from '@/lib/trainingRulesV2';
import { AppLoader, Badge, Button, Card, Chip, Field, RpeScale, SectionTitle, Testata, Textarea } from '@/components/ui';

interface PlanItem { esercizio_id: string; serie: number; quantita: number; recupero_sec: number; schema?: string; nota?: string; carico_kg?: number; blocco_id?: string; adattamento?: 'sali' | 'scendi' | 'gradino' | 'lato' | 'leggero' | 'ripasso' | 'esecuzione' | 'dolore' | 'limitazione'; lato_extra?: 'dx' | 'sx'; facoltativo?: 'togli' | 'aggiungi'; facoltativo_motivo?: string
  per_lato?: boolean; ruolo?: string; giro?: string;
  test_in_seduta?: { tipo: 'skill' | 'test' | 'lift'; id: string; nome: string; unita: 'reps' | 'secondi' | 'cm' | 'kg'; gruppo: string; soglia?: number; prep?: number | null; perche?: string }; // ri-test in seduta (26/10)
}
interface PlanSession { giorno: number; titolo: string; tipo: string; durata_min: number; apertura_min?: number; items: PlanItem[]; spiegazione?: string; blocchi?: { id: string; nome: string; qualita: string; durataMin: number; nota?: string }[]; proposte?: { tipo: 'yoga-recupero' | 'togli' | 'aggiungi' | 'leggera'; motivo: string }[]; avviso_partita?: string; spostamenti?: Spostamento[]; facoltativa?: boolean; cambio_attrezzi?: { attrezzi: string[]; righe: string[] } }

type Phase = 'preview' | 'playing' | 'feedback' | 'done';

/**
 * Fine seduta in sospeso (6/11): finito l'ultimo esercizio il player cancella il progresso; se l'app si chiude sulla
 * schermata "Com'è andata?" prima di Salva, al rientro si torna lì (non dal primo esercizio). Vale 3 giorni.
 */
const FINE_MAX_MS = 3 * 24 * 3600 * 1000;
const fineKey = (planId: string, giorno: number) => `trainingSessionFine:${planId}#${giorno}`;
const leggeraKey = (planId: string, giorno: number) => `seduta.leggera:${planId}#${giorno}`; // 'tutta' o l'indice da cui è leggera: la ripresa ritrova gli stessi esercizi
const cortaKey = (planId: string, giorno: number) => `seduta.corta:${planId}#${giorno}`;
interface FineSospesa { blocchiSaltati: string[]; durataSec: number | null; at: number; conteggi?: Record<string, { fatti: number; totali: number }> }

// Etichetta italiana del tipo di seduta (l'enum del planner non si mostra all'atleta)
const TIPO_LABEL: Record<string, string> = {
  fisica: 'Fisica', mix: 'Fisica e tecnica', tecnica: 'Tecnica', skill: 'Tecnica', fascia: 'Fascia e prevenzione', recupero: 'Recupero',
};
const ADATTAMENTO_LABEL: Record<NonNullable<PlanItem['adattamento']>, string> = {
  sali: 'Un passo in più', scendi: 'Più leggera', gradino: 'Il tuo gradino', lato: 'Lato debole', leggero: 'Più leggero', ripasso: 'Ripasso', esecuzione: 'Più pulito', dolore: 'Zona dolorante', limitazione: 'Zona da proteggere' };
// Quattro voti (Ste, 29/12): «impegnativo» è una seduta giusta che ha chiesto tanto, «molto duro» è troppo
const VOTI_BLOCCO: { key: Giudizio; label: string }[] = [{ key: 'facile', label: 'Facile' }, { key: 'ok', label: 'Giusto' }, { key: 'impegnativo', label: 'Impegnativo' }, { key: 'duro', label: 'Molto duro' }];

/** "3'" / "90\"" per la pausa tra le serie (27/10). */
const durataPausa = (sec: number) => (sec >= 60 && sec % 60 === 0 ? `${sec / 60}'` : `${sec}"`);

export default function SessionePage() {
  const router = useRouter();
  const params = useParams();
  const giorno = parseInt(String(params.giorno), 10);

  const [planId, setPlanId] = useState<string | null>(null);
  const [sessione, setSessione] = useState<PlanSession | null>(null);
  const [attrezziSetup, setAttrezziSetup] = useState<string[]>([]);
  const [painHold, setPainHold] = useState(false);
  const [faticaAlta, setFaticaAlta] = useState(false); // dal check-in di oggi
  const [scarico, setScarico] = useState(false); // «Più leggera» (27/12, lib/letturaSedute): core con meno serie, via sprint e salti intensi
  const [leggeraDa, setLeggeraDa] = useState<number | null>(null); // durante la seduta: da quale esercizio in poi
  const [proponiLeggera, setProponiLeggera] = useState<number | null>(null);
  const [motivoLeggera, setMotivoLeggera] = useState<string | null>(null);
  const [testoLettura, setTestoLettura] = useState<string | null>(null);
  const [alreadyDone, setAlreadyDone] = useState(false);
  const [minutiOggi, setMinutiOggi] = useState<number | null>(null); // «Ho meno tempo» (Ste, 9/11): solo oggi, sul telefono
  const [futura, setFutura] = useState(false); // 19/12: una seduta dei giorni dopo: niente «Hai meno tempo oggi?»
  const [saltata, setSaltata] = useState(false); // passata da 2+ giorni senza farla: il calendario è andato avanti
  const [conflittoCal, setConflittoCal] = useState<string | null>(null); // M8: questa seduta non ci sta più con il calendario di adesso
  const [adattaBusy, setAdattaBusy] = useState(false);
  const [phase, setPhase] = useState<Phase>('preview');
  const [descOpen, setDescOpen] = useState<number | null>(null); // indice item con descrizione aperta
  const [savedProgress, setSavedProgress] = useState<PlayerProgress | null>(null); // seduta interrotta
  const [storico, setStorico] = useState<Record<string, { testo: string; suggerimento: string }>>({}); // ultima volta per esercizio (log serie)
  const [resume, setResume] = useState(false); // true = riprendi da savedProgress
  const [note, setNote] = useState('');
  const [rpeSeduta, setRpeSeduta] = useState<number | null>(null); // voto 1-10 sulla seduta intera (Ste, 23/9)
  const [giudizi, setGiudizi] = useState<Record<string, Giudizio>>({}); // giudizio per blocco
  const [zone, setZone] = useState<Record<string, string[]>>({});       // rolling (28/9): dove l'ha sentita di più
  const [stati, setStati] = useState<Record<string, StatoFascia>>({});  // rolling: ok / teso / fastidio
  const [blocchiSaltati, setBlocchiSaltati] = useState<string[]>([]);
  const [durataSec, setDurataSec] = useState<number | null>(null);
  // Esercizi fatti per blocco (19/12, lib/trainingSaltati): un blocco saltato per intero non chiede il giudizio
  const [conteggi, setConteggi] = useState<Record<string, { fatti: number; totali: number }>>({});
  const [conMentale, setConMentale] = useState(false);   // M12 (20/10): Reset prima della seduta e promemoria nel recupero solo con il Mentale
  const { openMeditation } = useMeditation();          // durata reale dal player (20/10, migration 032)   // apertura saltata dal player (8/10): niente domanda sulle zone
  const [spiegazioneOpen, setSpiegazioneOpen] = useState(false); // "Leggi tutto" sulla spiegazione del planner
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.push('/login'); return; }
    // M12: chi ha anche il Mentale (accesso attivo) vede il Reset prima della seduta
    supabase.from('profiles').select('*').eq('user_id', session.user.id).maybeSingle()
      .then(({ data: prof }) => setConMentale(hasActiveAccess(prof as Parameters<typeof hasActiveAccess>[0])));
    const res = await authFetch('/api/training/state');
    if (res.status === 403) { router.push('/strumenti'); return; }
    if (res.ok) {
      const data = await res.json();
      setPainHold(data.painHold);
      setAttrezziSetup(Array.isArray(data.setup?.attrezzatura) ? data.setup.attrezzatura : []);
      setFaticaAlta(data.faticaAlta === true);
      // Piano di una settimana passata: non si aprono più le sue sedute
      const s = data.planStale ? null : (data.plan?.plan?.sedute || []).find((x: PlanSession) => x.giorno === giorno);
      setSessione(s || null);
      if (data.leggeraProposta?.motivo && isSedutaPesante(s)) { setMotivoLeggera(data.leggeraProposta.motivo); setScarico(true); }
      if (data.plan?.id) {
        try {
          const l = localStorage.getItem(leggeraKey(data.plan.id, giorno));
          if (l === 'tutta') setScarico(true); else if (l === 'no') setScarico(false); else if (l && Number(l) >= 0) { setScarico(false); setLeggeraDa(Number(l)); }
        } catch { /* no-op */ }
      }
      setPlanId(data.plan?.id || null);
      setStorico(data.storicoSerie || {});
      const cc = data.calendarioConflitti as { righe: string[]; giorni: number[] } | null | undefined;
      const idx = cc?.giorni.indexOf(giorno) ?? -1;
      setConflittoCal(idx >= 0 ? cc!.righe[idx] : null);
      const fatta = (data.completions || []).some((c: { session_key: string }) => Number(c.session_key.split('#')[1]) === giorno);
      setAlreadyDone(fatta);
      setSaltata(!fatta && typeof data.oggiDow === 'number' && giorno < data.oggiDow - 1);
      setFutura(typeof data.oggiDow === 'number' && giorno > data.oggiDow);
      // «Ho meno tempo» scelto prima: resta finché la seduta non è chiusa (così la ripresa ritrova gli stessi esercizi)
      if (data.plan?.id) {
        try { const m = Number(localStorage.getItem(cortaKey(data.plan.id, giorno))); setMinutiOggi(m > 0 && !fatta ? m : null); } catch { /* no-op */ }
      }
      // Fine seduta lasciata a metà: si riapre il voto, non il player
      if (data.plan?.id && s) {
        try {
          const k = fineKey(data.plan.id, giorno);
          const raw = localStorage.getItem(k);
          const f = raw ? (JSON.parse(raw) as FineSospesa) : null;
          if (fatta || !f || Date.now() - f.at > FINE_MAX_MS) { if (raw) localStorage.removeItem(k); }
          else { setBlocchiSaltati(f.blocchiSaltati ?? []); setDurataSec(f.durataSec ?? null); setConteggi(f.conteggi ?? {}); setPhase('feedback'); setLoading(false); return; }
        } catch { /* no-op */ }
      }
      // Seduta interrotta? (progresso salvato dal player in localStorage)
      if (data.plan?.id && s) {
        try {
          const raw = localStorage.getItem(`trainingSession:${data.plan.id}#${giorno}`);
          if (raw) {
            const p = JSON.parse(raw) as PlayerProgress;
            if (p.itemIdx > 0 || p.serieFatte > 0 || p.lato === 'sx') setSavedProgress(p);
          }
        } catch { /* no-op */ }
      }
    }
    setLoading(false);
  }, [router, giorno]);

  useEffect(() => { load(); }, [load]);

  // Fine seduta (Ste, 23/9): voto 1-10 sulla seduta, giudizio per blocco, nota. Il server ricava
  // anche il vecchio facile/ok/duro dal voto; senza voto si salva comunque il completamento.
  const inviaFeedback = async () => {
    if (!planId) return;
    setSending(true);
    try {
      type Conteggio = { fatti?: number; totali?: number };
      type BloccoFeedback = ({ id: string; nome: string; giudizio?: Giudizio; saltato?: true } | { id: string; nome: string; zone: string[]; stato: StatoFascia }) & Conteggio;
      const blocchi = (sessione?.blocchi || []).flatMap((b): BloccoFeedback[] => {
        const c: Conteggio = conteggi[b.id] ?? {};
        const nome = nomeBloccoAtleta(b.nome);
        if (c.totali && c.fatti === 0) return [{ id: b.id, nome, saltato: true, ...c }];
        if (blocchiSaltati.includes(b.id)) return [];
        if (tipoFeedbackBlocco(b) === 'zone') {
          if (!zone[b.id]?.length && !stati[b.id]) return c.totali ? [{ id: b.id, nome, ...c }] : [];
          return [{ id: b.id, nome, zone: zone[b.id] ?? [], stato: stati[b.id] ?? 'teso', ...c }];
        }
        return giudizi[b.id] ? [{ id: b.id, nome, giudizio: giudizi[b.id], ...c }] : c.totali ? [{ id: b.id, nome, ...c }] : [];
      });
      const res = await authFetch('/api/training/complete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: planId, giorno, rpe: rpeSeduta ?? undefined, blocchi, note: note.trim() || undefined, durata_reale_sec: durataSec ?? undefined }),
      });
      if (res.ok) { const d = await res.json().catch(() => null); setTestoLettura(d?.lettura?.testo ?? null); }
      if (res.ok) { try { localStorage.removeItem(fineKey(planId, giorno)); localStorage.removeItem(cortaKey(planId, giorno)); localStorage.removeItem(leggeraKey(planId, giorno)); } catch { /* no-op */ } }
      setPhase('done');
    } finally { setSending(false); }
  };

  if (loading) {
    return <AppLoader />;
  }
  if (!sessione) {
    return (
      <main className="min-h-screen bg-app pt-safe px-5">
        <div className="max-w-md mx-auto text-center pt-20">
          <p className="text-body text-muted mb-4">Nessuna seduta per questo giorno.</p>
          <Button variant="secondary" onClick={() => router.push('/allenamento')}>Torna all&apos;allenamento</Button>
        </div>
      </main>
    );
  }

  if (saltata) {
    return (
      <main className="min-h-screen bg-app pt-safe px-5">
        <div className="max-w-md mx-auto text-center pt-20">
          <Calendar size={40} className="text-muted mx-auto mb-3" aria-hidden />
          <p className="font-display text-title-2 font-bold text-app mb-1">Seduta saltata</p>
          <p className="text-body text-muted mb-6">Era {DAY_NAMES[giorno]}: si poteva recuperare il giorno dopo. Resta in memoria e, se la settimana finisce senza farla, il preparatore la ripropone uguale nella prossima.</p>
          <Button variant="secondary" onClick={() => router.push('/allenamento')}>Torna all&apos;allenamento</Button>
        </div>
      </main>
    );
  }

  const isFisica = ['mix', 'fisica', 'skill'].includes(sessione.tipo);

  // Player full-screen
  const storageKey = planId ? `trainingSession:${planId}#${giorno}` : undefined;
  // «Ho meno tempo» (Ste, 9/11, lib/sedutaCorta): via i facoltativi, poi i blocchi dall'ultimo, poi le serie
  const corta = minutiOggi ? accorciaSeduta(sessione, minutiOggi, nomeBloccoAtleta) : null;
  const itemsBase = corta?.items ?? sessione.items;
  // «Più leggera»: tutta dall'inizio, o dal prossimo esercizio se si decide dopo il primo core (quelli già fatti non cambiano)
  const itemsEffettivi = scarico ? versioneLeggera(itemsBase)
    : leggeraDa !== null ? [...itemsBase.slice(0, leggeraDa), ...versioneLeggera(itemsBase.slice(leggeraDa))]
    : itemsBase;
  const primoCore = itemsBase.findIndex((it) => isCore(it.esercizio_id) && it.ruolo !== 'avvicinamento' && it.ruolo !== 'riscaldamento'); // la prima massimale, non l'avvicinamento

  const segnaLeggera = (v: 'tutta' | 'no' | number) => { if (planId) { try { localStorage.setItem(leggeraKey(planId, giorno), String(v)); } catch { /* no-op */ } } };
  const accettaLeggera = () => {
    // Dal prossimo esercizio in poi: quello che sta facendo adesso non cambia sotto le mani
    let da = proponiLeggera ?? 0;
    try { const p = storageKey ? JSON.parse(localStorage.getItem(storageKey) ?? 'null') as PlayerProgress | null : null; if (p) da = Math.max(da, p.itemIdx + 1); } catch { /* no-op */ }
    segnaLeggera(da); setLeggeraDa(da); setProponiLeggera(null);
  };

  if (phase === 'playing') {
    // Layer FISSO a schermo intero sopra la tab bar (z-[60] > z-50): niente 100vh/100dvh da azzeccare,
    // niente doppia safe-area, la CTA sta sempre sopra il bordo. (Prima: main 100dvh con la tab bar
    // sotto e uno slot sticky dentro uno scroller con padding: i pulsanti finivano tagliati, Ste 21 e 25/9.)
    return (
      <div className="fixed inset-0 z-[60] bg-app flex flex-col" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }} role="dialog" aria-modal="true" aria-label="Seduta in corso">
        {proponiLeggera !== null && proponiLeggera < itemsBase.length && (
          <div className="absolute inset-0 z-10 bg-black/70 flex items-end justify-center p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }} role="alertdialog" aria-label="Seduta più leggera">
            <Card variant="raised" className="w-full max-w-md">
              <p className="font-display text-title-2 font-bold text-app mb-1">Oggi ti costa più del solito</p>
              <p className="text-body text-muted mb-4">Sentivi stanchezza, e il primo esercizio lo conferma. Ti propongo di alleggerire il resto: gli esercizi importanti restano, con meno serie.</p>
              <Button size="lg" fullWidth onClick={accettaLeggera}>Alleggerisci il resto</Button>
              <Button variant="ghost" fullWidth onClick={() => setProponiLeggera(null)}>Vado avanti così</Button>
            </Card>
          </div>
        )}
        <TrainingSessionPlayer
          items={itemsEffettivi}
          titolo={scarico ? `${sessione.titolo} (più leggera)` : sessione.titolo}
          storageKey={storageKey}
          initialProgress={resume ? savedProgress : null}
          blocchi={sessione.blocchi}
          conMentale={conMentale}
          onSetLog={(log: SetLogInput) => {
            if (!planId) return;
            // Ultima serie del primo core: il server guarda se va peggio del solito, solo per chi si era detto spossato
            const pc = itemsBase[primoCore];
            const verifica = !scarico && leggeraDa === null && !!pc && log.esercizio_id === pc.esercizio_id && log.serie >= pc.serie && log.rpe !== null;
            authFetch('/api/training/set-log', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ plan_id: planId, giorno, ...log, verifica }),
            }).then(async (r) => { if (verifica && r.ok && (await r.json()).proponiLeggera) setProponiLeggera(primoCore + 1); })
              .catch(() => { /* fire-and-forget: la seduta non si ferma */ });
          }}
          onTestResult={(r) => {
            // Ri-test in seduta (26/10): skill → punto della scala, test → batteria, lift → massimale (peso × reps)
            const body = r.test.tipo === 'skill' ? { skill_esercizio_id: r.test.id, valore: r.valore, in_seduta: true }
              : r.test.tipo === 'lift' ? { test_id: r.test.id, peso: r.peso, reps: r.reps, in_seduta: true }
              : { test_id: r.test.id, valore: r.valore, in_seduta: true };
            authFetch('/api/training/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
              .catch(() => { /* fire-and-forget: la seduta non si ferma */ });
          }}
          onComplete={(esito) => {
            const cont = conteggiPerBlocco(itemsEffettivi, new Set(esito?.eserciziSaltati ?? []), esito?.blocchiSaltati ?? []);
            setSavedProgress(null); setResume(false); setBlocchiSaltati([...(esito?.blocchiSaltati ?? []), ...(corta?.blocchiTolti ?? [])]); setDurataSec(esito?.durataSec ?? null); setConteggi(cont); setPhase('feedback');
            if (planId) { try { localStorage.setItem(fineKey(planId, giorno), JSON.stringify({ blocchiSaltati: [...(esito?.blocchiSaltati ?? []), ...(corta?.blocchiTolti ?? [])], durataSec: esito?.durataSec ?? null, at: Date.now(), conteggi: cont } satisfies FineSospesa)); } catch { /* no-op */ } }
          }}
          onExit={() => {
            // Il progresso resta salvato: al rientro si può riprendere da qui
            if (storageKey) {
              try {
                const raw = localStorage.getItem(storageKey);
                setSavedProgress(raw ? (JSON.parse(raw) as PlayerProgress) : null);
              } catch { /* no-op */ }
            }
            setResume(false);
            setPhase('preview');
          }}
        />
      </div>
    );
  }

  if (phase === 'feedback' || phase === 'done') {
    return (
      <main className="min-h-screen bg-app pt-safe pb-tabbar px-5">
        <div className="max-w-md mx-auto text-center pt-16">
          {phase === 'done' ? (
            <>
              <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-forest-500/15 flex items-center justify-center"><Check size={32} className="text-forest-400" aria-hidden /></div>
              <h1 className="font-display text-title-1 font-bold text-app mb-2">Seduta fatta</h1>
              <p className="text-body text-muted mb-8">{testoLettura ?? 'Segnata sul piano. Quello che hai detto serve a calibrare la settimana prossima.'}</p>
              <Button size="lg" fullWidth onClick={() => router.push('/allenamento')}>Torna all&apos;allenamento</Button>
            </>
          ) : (
            <>
              <h1 className="font-display text-title-1 font-bold text-app mb-2">Com&apos;è andata?</h1>
              <p className="text-body text-muted mb-5">Venti secondi. Serve a costruire la settimana prossima.</p>
              {(() => {
                const v = Object.values(conteggi);
                const tot = v.reduce((a, c) => a + c.totali, 0);
                const saltati = tot - v.reduce((a, c) => a + c.fatti, 0);
                return saltati > 0 ? (
                  <p className="text-body-sm text-muted text-left mb-5 -mt-2">
                    Hai saltato {saltati === 1 ? '1 esercizio' : `${saltati} esercizi`} su {tot}: la seduta conta per la parte che hai fatto, e i blocchi saltati restano al passo di adesso.
                  </p>
                ) : null;
              })()}
              <RpeScale value={rpeSeduta} onChange={setRpeSeduta} tipo="seduta" ariaPrefix="Seduta" label="La seduta, da 1 a 10" className="text-left mb-5" />
              {(sessione?.blocchi?.length ?? 0) > 0 && (
                <div className="text-left mb-5">
                  <p className="text-label font-semibold text-app mb-2">Blocco per blocco</p>
                  <div className="space-y-3">
                    {sessione!.blocchi!.filter((b) => !blocchiSaltati.includes(b.id) && conteggi[b.id]?.fatti !== 0).map((b) => (
                      <div key={b.id}>
                        <p className="text-body font-semibold text-app leading-snug mb-1.5">{nomeBloccoAtleta(b.nome)}</p>
                        {tipoFeedbackBlocco(b) === 'zone' ? (
                          <>
                            {/* Rolling (Ste, 28/9): non "quanto è stata dura" ma dove l'ha sentita di più */}
                            <p className="text-caption text-muted mb-1.5">Dove l&apos;hai sentita di più?</p>
                            <div className="flex flex-wrap gap-2 mb-2">
                              {ZONE_FASCIA.map((z) => {
                                const on = (zone[b.id] ?? []).includes(z);
                                return <Chip key={z} selected={on} onClick={() => setZone((prev) => ({ ...prev, [b.id]: on ? (prev[b.id] ?? []).filter((x) => x !== z) : [...(prev[b.id] ?? []), z] }))}>{z}</Chip>;
                              })}
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              {STATI_FASCIA.map((st) => (
                                <Chip key={st} selected={stati[b.id] === st} tone={st === 'fastidio' ? 'warn' : 'accent'} className="w-full" onClick={() => setStati((prev) => ({ ...prev, [b.id]: st }))}>
                                  {st === 'ok' ? 'Tutto ok' : st === 'teso' ? 'Un po\' teso' : 'Fastidio'}
                                </Chip>
                              ))}
                            </div>
                          </>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            {VOTI_BLOCCO.map((g) => (
                              <Chip key={g.key} selected={giudizi[b.id] === g.key} className="w-full" onClick={() => setGiudizi((prev) => ({ ...prev, [b.id]: g.key }))}>{g.label}</Chip>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <Field label="Note" optional htmlFor="seduta-note" className="text-left" counter={{ value: note.length, max: 400 }}>
                <Textarea id="seduta-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={400}
                  placeholder="Un fastidio, un esercizio troppo difficile, troppo lunga…" />
              </Field>
              <Button size="lg" fullWidth loading={sending} disabled={rpeSeduta === null} onClick={inviaFeedback} className="mt-4">Salva</Button>
              <div className="mt-1"><Button variant="ghost" size="sm" disabled={sending} onClick={inviaFeedback}>Segna fatta senza voto</Button></div>
            </>
          )}
        </div>
      </main>
    );
  }

  // Preview seduta: header → avvisi → esercizi per blocco → CTA sticky in fondo
  const num = 'font-semibold tabular-nums';
  // Esercizi raggruppati per blocco (ordine del piano); senza blocco → gruppo "Esercizi"
  // 11/11 (revisione di Ste, punto 7): lo stesso esercizio scritto due volte di fila con la stessa dose (Everfit lo salva
  // serie per serie, con un recupero più lungo dopo l'ultima) si legge come UNA riga: «2 × 120" · recupero 45"». Solo nella
  // lista: il piano e il player restano come sono, con i loro recuperi.
  const stessaRiga = (a: PlanItem, b: PlanItem) => a.esercizio_id === b.esercizio_id && a.quantita === b.quantita
    && (a.carico_kg ?? null) === (b.carico_kg ?? null) && !!a.per_lato === !!b.per_lato && a.schema !== 'emom' && b.schema !== 'emom'
    && !a.test_in_seduta && !b.test_in_seduta && !a.lato_extra && !b.lato_extra && a.facoltativo === b.facoltativo
    && a.adattamento === b.adattamento && (a.nota ?? '') === (b.nota ?? '') && !isPausaTraSerie(a.esercizio_id);
  const gruppi: { id: string; nome: string; durataMin?: number; items: { it: PlanItem; i: number; serie?: number; recDopo?: number }[] }[] = [];
  itemsBase.forEach((it, i) => {
    const last = gruppi[gruppi.length - 1];
    const prima = last?.items[last.items.length - 1];
    if (last && last.id === (it.blocco_id ?? '') && prima && stessaRiga(prima.it, it)) {
      prima.serie = (prima.serie ?? prima.it.serie) + it.serie;
      prima.recDopo = it.recupero_sec;
      return;
    }
    if (last && last.id === (it.blocco_id ?? '')) { last.items.push({ it, i }); return; }
    const b = it.blocco_id ? sessione.blocchi?.find((x) => x.id === it.blocco_id) : undefined;
    gruppi.push({ id: it.blocco_id ?? '', nome: b ? nomeBloccoAtleta(b.nome) : 'Esercizi', durataMin: b?.durataMin, items: [{ it, i }] });
  });
  // Numero della riga come si vede (dopo il raggruppamento) e quante righe in tutto
  const numeroRiga = new Map<number, number>();
  gruppi.forEach((g) => g.items.forEach((x) => { if (esercizioAny(x.it.esercizio_id)) numeroRiga.set(x.i, numeroRiga.size + 1); }));
  // Con la forza a giri lo stesso esercizio torna più volte: si contano gli esercizi, non le serie
  const contaEsercizi = (its: PlanItem[]) => (its.some((x) => x.ruolo) ? new Set(its.map((x) => x.esercizio_id)).size : its.length);
  const visibili = gruppi.flatMap((g) => g.items.map((x) => x.it)).filter((x) => esercizioAny(x.esercizio_id));
  const righeVisibili = contaEsercizi(visibili);
  const primaVolta = new Set<number>();
  { const visti = new Set<string>(); gruppi.forEach((g) => g.items.forEach((x) => { if (!visti.has(x.it.esercizio_id)) { visti.add(x.it.esercizio_id); primaVolta.add(x.i); } })); }
  // Le serie facoltative con la stessa spiegazione (dal resoconto): la spiegazione una volta, sugli esercizi solo il richiamo
  const contaFacoltativi = new Map<string, { chiave: string; tipo: 'togli' | 'aggiungi'; motivo?: string; n: number }>();
  for (const it of gruppi.flatMap((g) => g.items.map((x) => x.it))) {
    if (!it.facoltativo) continue;
    const chiave = `${it.facoltativo}|${it.facoltativo_motivo ?? ''}`;
    const c = contaFacoltativi.get(chiave) ?? { chiave, tipo: it.facoltativo, motivo: it.facoltativo_motivo, n: 0 };
    c.n++; contaFacoltativi.set(chiave, c);
  }
  const facoltativiComuni = [...contaFacoltativi.values()].filter((c) => c.n >= 2);
  const facoltativiSpiegati = new Set(facoltativiComuni.map((c) => c.chiave));
  const spiegazioneLunga = (sessione.spiegazione?.length ?? 0) > 160;
  const bloccata = painHold && isFisica;

  return (
    <main className="min-h-screen bg-app pt-safe pb-tabbar-lg px-5">
      <div className="max-w-md mx-auto">
        <Testata indietro={{ onClick: () => router.push('/allenamento'), label: 'Allenamento' }}
          sopra={`${DAY_NAMES[giorno]} · ${sessione.blocchi?.some((b) => b.id === PRE_PARTITA_ID) ? 'Pre partita' : TIPO_LABEL[sessione.tipo] ?? 'Seduta'}`} titolo={sessione.titolo} className="mb-1" />
        <p className="text-body-sm text-muted tabular-nums mb-1">~{durataLabel(corta?.durataMin ?? sessione.durata_min)} · {righeVisibili} esercizi{sessione.apertura_min ? ` · +${sessione.apertura_min}' di apertura, se hai tempo` : ''}</p>
        {/* 19/12: cosa portare (palla, cinesini, porta…), dagli esercizi della seduta */}
        {(() => { const f = fraseCosaPortare(itemsEffettivi); return f ? <p className="text-body-sm text-app mb-3">{f}</p> : <div className="mb-2" />; })()}
        {/* 23/11: ripartenza dopo uno stop, la seduta oltre la seconda è facoltativa */}
        {sessione.facoltativa && <p className="text-body-sm text-muted leading-relaxed mb-3">Facoltativa: si riparte dopo una pausa. Falla se ti senti bene, altrimenti va bene anche saltarla.</p>}
        {!!sessione.proposte?.length && (
          <Card variant="accent" padding="sm" className="mb-4">
            <p className="text-label font-semibold text-forest-300 mb-1">Dal tuo resoconto</p>
            <ul className="space-y-1">
              {sessione.proposte.map((p, i) => <li key={i} className="text-body-sm text-app leading-snug">{p.motivo}</li>)}
            </ul>
          </Card>
        )}
        {/* Spostata (11/11): in primo piano dove è e perché; la spiegazione del preparatore resta com'è stata scritta,
            sotto e chiusa, perché può nominare il giorno di prima */}
        {notaSpostamento(sessione) ? (
          <>
            <p className="text-body text-app leading-snug mb-2 flex gap-2">
              <CalendarClock size={18} className="text-forest-400 shrink-0 mt-0.5" aria-hidden />
              <span>{notaSpostamento(sessione)}</span>
            </p>
            {sessione.spiegazione && (
              <details className="mb-5">
                <summary className="text-body-sm text-muted cursor-pointer tap flex items-center">Cosa aveva scritto il preparatore, prima dello spostamento</summary>
                <p className="mt-1 text-body-sm text-muted leading-relaxed">{sessione.spiegazione}</p>
              </details>
            )}
          </>
        ) : sessione.spiegazione && (
          <div className="mb-5">
            <p className={`text-body text-muted leading-relaxed ${spiegazioneOpen ? '' : 'line-clamp-3'}`}>{sessione.spiegazione}</p>
            {spiegazioneLunga && !spiegazioneOpen && (
              <div className="-ml-4"><Button variant="ghost" size="sm" onClick={() => setSpiegazioneOpen(true)}>Leggi tutto</Button></div>
            )}
          </div>
        )}
        {alreadyDone && (
          <Card variant="accent" padding="sm" className="mb-4">
            <p className="text-body-sm font-semibold text-forest-300 flex items-center gap-2"><Check size={16} aria-hidden /> Già fatta. Puoi rifarla: sul piano resta segnata.</p>
          </Card>
        )}
        {sessione?.avviso_partita && !alreadyDone && (
          <Card variant="warn" padding="sm" className="mb-4">
            <p className="text-body-sm text-warning flex gap-2">
              <Calendar size={16} className="shrink-0 mt-0.5" aria-hidden />
              <span>{sessione.avviso_partita} Il tuo programma resta quello: scegli tu, saltala oppure fai meno serie e niente scatti né salti.</span>
            </p>
          </Card>
        )}
        {conflittoCal && !alreadyDone && (
          <Card variant="warn" padding="sm" className="mb-4">
            <p className="text-body-sm text-warning flex gap-2">
              <Calendar size={16} className="shrink-0 mt-0.5" aria-hidden />
              <span>Il calendario è cambiato: {conflittoCal}. Posso spostare solo le sedute che non ci stanno più; quelle fatte restano.</span>
            </p>
            <div className="mt-2">
              <Button variant="secondary" size="sm" loading={adattaBusy} onClick={async () => {
                if (!planId) return;
                setAdattaBusy(true);
                try {
                  const r = await authFetch('/api/training/plan/adatta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan_id: planId }) });
                  router.push(r.ok ? '/allenamento' : '/allenamento?adatta=1');
                } finally { setAdattaBusy(false); }
              }}>Adatta la settimana</Button>
            </div>
          </Card>
        )}
        {bloccata && (
          <Card variant="danger" padding="sm" className="mb-4">
            <p className="text-body-sm text-danger flex gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden />
              <span>Hai segnalato un dolore: questa seduta è in pausa. L&apos;app non fa diagnosi: fatti vedere da un fisioterapista o da un medico se è forte o dura da giorni. Si riparte da Palestra › Corpo con il tuo ok, sotto la tua responsabilità.</span>
            </p>
          </Card>
        )}
        {!bloccata && sessione.items.some((it) => it.adattamento === 'dolore') && (
          <Card variant="warn" padding="sm" className="mb-4">
            <p className="text-body-sm text-app flex gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-warning" aria-hidden />
              <span>Zona dolorante segnalata: serie ridotte e kg più bassi sugli esercizi che la coinvolgono (badge &quot;Zona dolorante&quot;). Se fa male, fermati: il dolore non si allena.</span>
            </p>
          </Card>
        )}
        {/* Punto 4 (26/10): le limitazioni del setup riducono allo stesso modo, sempre */}
        {!bloccata && sessione.items.some((it) => it.adattamento === 'limitazione') && (
          <Card variant="warn" padding="sm" className="mb-4">
            <p className="text-body-sm text-app flex gap-2">
              <ShieldAlert size={16} className="shrink-0 mt-0.5 text-warning" aria-hidden />
              <span>Per le limitazioni che hai scritto nel setup: serie ridotte e kg più bassi sugli esercizi che le coinvolgono (badge &quot;Zona da proteggere&quot;). Se un esercizio fa male, saltalo.</span>
            </p>
          </Card>
        )}
        {(faticaAlta || motivoLeggera) && isFisica && !alreadyDone && !painHold && (
          <Card variant="warn" padding="sm" className="mb-4">
            <p className="text-body-sm text-app leading-relaxed mb-3">{motivoLeggera ?? 'Dal check-in di oggi hai poca energia.'} Più leggera: gli esercizi importanti restano con meno serie, sprint e salti intensi no. Decidi tu.</p>
            <div className="grid grid-cols-2 gap-2">
              <Chip size="lg" selected={!scarico} onClick={() => { segnaLeggera('no'); setScarico(false); }} className="w-full">Normale</Chip>
              <Chip size="lg" tone="warn" selected={scarico} onClick={() => { segnaLeggera('tutta'); setScarico(true); }} className="w-full">Più leggera</Chip>
            </div>
          </Card>
        )}

        {/* «Ho meno tempo» (Ste, 9/11): solo per oggi, senza rifare la settimana */}
        {!alreadyDone && !bloccata && !futura && !savedProgress && (minutiPossibili(sessione).length > 0 || minutiOggi) && (
          <Card padding="sm" className="mb-4">
            <p className="text-body-sm font-semibold text-app mb-2">Hai meno tempo oggi?</p>
            <div className="flex flex-wrap gap-2">
              <Chip selected={!minutiOggi} onClick={() => { setMinutiOggi(null); if (planId) { try { localStorage.removeItem(cortaKey(planId, giorno)); } catch { /* no-op */ } } }}>Tutta</Chip>
              {minutiPossibili(sessione).map((m) => (
                <Chip key={m} selected={minutiOggi === m} onClick={() => { setMinutiOggi(m); if (planId) { try { localStorage.setItem(cortaKey(planId, giorno), String(m)); } catch { /* no-op */ } } }}>{m}&apos;</Chip>
              ))}
            </div>
            {corta && <ul className="mt-2 text-body-sm text-muted leading-snug space-y-0.5">{corta.righe.map((r) => <li key={r}>{r}</li>)}<li>Vale solo per oggi: il piano della settimana non cambia.</li></ul>}
          </Card>
        )}
        {/* Un giorno senza palestra, o senza campo (Ste, 31/12): la seduta si rifà con quello che ha. Anche prima, per domani */}
        {planId && !alreadyDone && !bloccata && !savedProgress && !!sessione.blocchi?.length && (
          <CambiaAttrezzi planId={planId} giorno={giorno} setup={attrezziSetup} cambio={sessione.cambio_attrezzi} onCambiata={load} />
        )}
        {facoltativiComuni.length > 0 && !sessione.proposte?.length && (
          <Card variant="accent" padding="sm" className="mb-3">
            {facoltativiComuni.map((f) => (
              <p key={f.chiave} className="text-body-sm text-app leading-snug">
                <span className="font-semibold">{f.tipo === 'togli' ? 'Facoltativi' : 'Serie in più, se vuoi'}</span>
                {` (${f.n} esercizi): `}{f.tipo === 'togli' ? 'puoi saltarli' : 'se te la senti, una serie in più'}{f.motivo ? `, ${f.motivo}` : ''}.
              </p>
            ))}
          </Card>
        )}
        <div className="space-y-3">
          {gruppi.map((g) => (
            <Card key={`${g.id}-${g.items[0].i}`} padding="sm">
              <SectionTitle as="h2" title={g.nome} subtitle={`${APERTURA_IDS.has(g.id) ? 'facoltativa, se hai tempo · ' : ''}${contaEsercizi(g.items.map((x) => x.it))} esercizi${g.durataMin ? ` · ~${g.durataMin}'` : ''}`} className="px-1 mb-1" />
              <div className="divide-y divide-divider">
                {g.items.map(({ it, i, serie: serieRiga, recDopo }) => {
                  const ex = esercizioAny(it.esercizio_id);
                  if (!ex) return null;
                  const isOpen = descOpen === i;
                  const unita = unitaItem(it, ex);
                  const sug = unita === ex.unita && !doseDellaSeduta(it) ? storico[it.esercizio_id] : undefined; // a tempo in un EMOM: il log a reps di un altro blocco non c'entra
                  const nuovoGiro = !!it.giro && (i === 0 || sessione.items[i - 1]?.giro !== it.giro || g.items[0].i === i);
                  return (
                    <div key={i} className={it.ruolo ? 'py-2 px-1' : 'py-3 px-1'}>
                      {nuovoGiro && <p className="text-overline uppercase tracking-wider font-semibold text-forest-400 mt-1 mb-2">{it.giro}</p>}
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 rounded-lg bg-surface-2 text-muted text-caption font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">{numeroRiga.get(i) ?? i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-body font-semibold text-app leading-snug">{ex.nome}</p>
                          <p className="text-body-sm text-muted tabular-nums">
                            {it.test_in_seduta
                              ? <><span className={num}>Serie test</span>{it.test_in_seduta.prep != null ? <> · prima <span className={num}>{unitaLabel(unita, it.test_in_seduta.prep)}</span> di avvicinamento</> : null}{it.carico_kg ? <> · <span className={num}>{it.carico_kg} kg</span></> : null}</>
                              : isPausaTraSerie(it.esercizio_id)
                              ? <>Pausa di <span className={num}>{durataPausa(it.quantita)}</span>: cammina e respira</>
                              : it.schema === 'emom'
                              ? <>EMOM · <span className={num}>{it.serie}</span> {it.serie === 1 ? 'giro' : 'giri'} · <span className={num}>{unitaLabel(unita, it.quantita)}</span> al minuto, poi riposo fino allo scadere</>
                              : <>
                                  <span className={num}>{serieRiga ?? it.serie} × {unitaLabel(unita, it.quantita)}</span>
                                  {it.carico_kg ? <> · <span className={num}>{it.carico_kg} kg</span></> : null}
                                  {it.per_lato ? ' per lato' : ex.perLato ? ' (dx+sx)' : ''}
                                  {' · recupero '}<span className={num}>{it.recupero_sec}&quot;</span>
                                  {recDopo != null && recDopo > 0 && recDopo !== it.recupero_sec ? <> ({recDopo}&quot; dopo l&apos;ultima)</> : null}
                                </>}
                          </p>
                          {it.ruolo && RUOLO_LABEL[it.ruolo as RuoloForza] !== it.giro && <p className={`text-body-sm font-semibold ${it.ruolo === 'massimale' || it.ruolo === 'test' ? 'text-forest-300' : 'text-muted'}`}>{RUOLO_LABEL[it.ruolo as RuoloForza]}</p>}
                          {(() => { const sc = it.ruolo ? null : scopoItem(it); return sc ? <p className="text-body-sm text-forest-300 font-semibold">{SCOPI[sc].nome}</p> : null; })()}
                          {it.facoltativo && (
                            <div className="mt-1.5 flex items-start gap-2">
                              <Badge tone={it.facoltativo === 'togli' ? 'warn' : 'accent'} className="shrink-0 mt-0.5">{it.facoltativo === 'togli' ? 'Facoltativo' : 'Serie in più, se vuoi'}</Badge>
                              {/* La spiegazione comune sta una volta sola in cima (11/11); qui solo se è diversa */}
                              {!facoltativiSpiegati.has(`${it.facoltativo}|${it.facoltativo_motivo ?? ''}`) && (
                                <p className="text-body-sm text-app leading-snug">{it.facoltativo === 'togli' ? 'Puoi saltarlo' : 'Se te la senti, una serie in più'}{it.facoltativo_motivo ? ` (${it.facoltativo_motivo})` : ''}.</p>
                              )}
                            </div>
                          )}
                          {it.nota && !(it.ruolo && !it.adattamento) && (
                            <div className="mt-1.5 flex flex-col items-start gap-1">
                              <Badge tone={it.adattamento === 'scendi' || it.adattamento === 'leggero' || it.adattamento === 'esecuzione' || it.adattamento === 'dolore' || it.adattamento === 'limitazione' ? 'warn' : 'accent'} className="shrink-0 mt-0.5">
                                {it.test_in_seduta ? 'Serie test' : it.adattamento ? ADATTAMENTO_LABEL[it.adattamento] : 'Nota'}
                              </Badge>
                              <p className="text-body-sm text-app leading-snug">{it.nota}</p>
                            </div>
                          )}
                          {sug && (
                            <p className={`text-body-sm mt-1 ${sug.suggerimento === 'sali' ? 'text-forest-300' : sug.suggerimento === 'scendi' ? 'text-warning' : 'text-muted'}`}>
                              {sug.suggerimento === 'sali' ? '↑ ' : sug.suggerimento === 'scendi' ? '↓ ' : '→ '}{sug.testo}
                            </p>
                          )}
                          {(ex.scheda || ex.descrizione) && !isPausaTraSerie(it.esercizio_id) && (!it.ruolo || primaVolta.has(i)) && (
                            <div className="-ml-4 mt-0.5">
                              <Button variant="ghost" size="sm" icon={<Info size={16} />} onClick={() => setDescOpen(isOpen ? null : i)}>
                                {isOpen ? 'Nascondi' : 'Come si esegue'}
                              </Button>
                            </div>
                          )}
                          {isOpen && <SchedaEsercizioView scheda={ex.scheda} descrizione={ex.descrizione} compact />}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>

        {savedProgress && (
          <Card variant="warn" padding="sm" className="mt-4">
            <p className="text-body-sm text-warning flex items-center gap-2">
              <Pause size={16} className="shrink-0" aria-hidden />
              <span>Ti eri fermato all&apos;esercizio {Math.min(savedProgress.itemIdx + 1, itemsBase.length)} di {itemsBase.length}.</span>
            </p>
          </Card>
        )}

        {/* CTA sticky in fondo: si vede subito anche con 13 esercizi */}
        <div className="sticky bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] -mx-5 px-5 pt-3 pb-1 mt-4 bg-app-bg/90 backdrop-blur">
          {savedProgress ? (
            <div className="space-y-2">
              <Button variant="hero" size="lg" fullWidth icon={<Play size={20} />} disabled={bloccata}
                onClick={() => { setResume(true); setPhase('playing'); }}>
                Riprendi da dove eri
              </Button>
              <Button variant="secondary" fullWidth disabled={bloccata}
                onClick={() => {
                  if (storageKey) { try { localStorage.removeItem(storageKey); } catch { /* no-op */ } }
                  setSavedProgress(null); setResume(false); setPhase('playing');
                }}>
                Ricomincia da capo
              </Button>
            </div>
          ) : (
            <>
              {/* 19/12: una riga sola, così la parte fissa in basso non copre un terzo dello schermo */}
              {conMentale && !bloccata && (
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="text-body-sm text-muted flex items-center gap-1.5 min-w-0"><Wind size={15} className="text-forest-400 shrink-0" aria-hidden /> Prima, un minuto di Reset?</p>
                  <Button variant="ghost" size="sm" onClick={openMeditation} className="-mr-3 shrink-0">Fai il Reset</Button>
                </div>
              )}
              <Button variant="hero" size="lg" fullWidth icon={<Play size={20} />} disabled={bloccata}
                onClick={() => { setResume(false); setPhase('playing'); }}>
                Inizia la seduta
              </Button>
            </>
          )}
          {isFisica && (
            <p className="text-caption text-muted text-center mt-2">Se un esercizio fa male, fermati: il dolore non si allena.</p>
          )}
        </div>
      </div>
    </main>
  );
}
