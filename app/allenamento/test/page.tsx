'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { authFetch } from '@/lib/authFetch';
import { useWakeLock } from '@/lib/useWakeLock';
import { AlertTriangle, Check, ChevronDown, ChevronRight, Lock, Plus, Timer, TrendingUp, Trophy, Video } from 'lucide-react';
import { DAY_NAMES } from '@/lib/constants';
import { gruppoLontano } from '@/lib/trainingRitest';
import TestIstruzioni from '@/components/TestIstruzioni';
import { AppLoader, Badge, Button, Card, CardPlay, Chip, Input } from '@/components/ui';
import { PalestraTestata } from '@/components/ParteSwitch';
import { inCampo, minutiTest, minutiTesto, testPerObiettivi } from '@/lib/testPerObiettivi';
import ProgressoTestBox from '@/components/ProgressoTestBox';
import { fraseDopoIlTest, LIVELLI, LIVELLO_NOME, recordRecenti, type ProgressoTest } from '@/lib/testProgressi';

interface TestInfo {
  id: string; nome: string; unita: string; protocollo: string;
  serve: string | null; passi: string[] | null; inserisci: string | null;
  scelte: { label: string; valore: number }[] | null;
  done: boolean; lastValue: number | null; lastLevel: string | null;
}
interface AmrapStation { nome: string; quantita: number; unita: string }
interface LadderPoint { esercizioId: string; nome: string; gradino: number; valore: number; unita: string; soglia: number }
interface LadderNext { id: string; nome: string; gradino: number; unita: string; descrizione?: string; soglia: number }
interface LadderInfo { area: string; soglia: number; points: LadderPoint[]; next: LadderNext | null; amrap: LadderPoint | null }
interface TestV2Info {
  id: string; nome: string; categoria: string; categoriaLabel: string; unita: string; verso: 'max' | 'min';
  protocollo: string; serve: string | null; passi: string[] | null; inserisci: string | null; videoUrl: string | null;
  lift: boolean; provvisorio: boolean;
  done: boolean; lastValue: number | null; lastLevel: string | null;
  dettaglio: { peso?: number; reps?: number; rapporto?: number | null; senza_peso_corporeo?: boolean } | null;
}

const AREA_LABEL: Record<string, string> = {
  spinta: 'Push', tirata: 'Pull', core: 'Core', lombari: 'Lombari',
  squat: 'Squat', affondi: 'Affondi', rdl: 'RDL', bridge: 'Bridge',
};
const SOGLIE_A_SCALARE = new Set(['spinta', 'tirata', 'squat', 'affondi', 'rdl', 'bridge']);
const fmtVal = (v: number, unita: string) => `${v}${unita === 'secondi' ? '"' : unita === 'minuti' ? "'" : ''}`;

/** Input grande per il risultato di un test: numero centrato in Outfit, unità a destra. */
function RisultatoInput({ value, onChange, unita, ariaLabel, decimal = false, placeholder = '0' }: {
  value: string; onChange: (v: string) => void; unita: string; ariaLabel: string; decimal?: boolean; placeholder?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <Input type="text" inputMode={decimal ? 'decimal' : 'numeric'} pattern={decimal ? undefined : '[0-9]*'} value={value} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, ''))}
        aria-label={ariaLabel}
        className="flex-1 min-w-0 text-center !text-display font-display font-bold tabular-nums !min-h-[64px]" />
      <span className="text-body-sm text-muted shrink-0 w-16">{unita}</span>
    </div>
  );
}

const dataBreve = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '');

/** Blocco della batteria: numero, titolo, fatti/totali, richiudibile (aperto solo quello del prossimo test). */
function BloccoTest({ n, numero, titolo, sottotitolo, fatti, totali, open, onToggle, children }: {
  n: number; numero?: number; titolo: string; sottotitolo?: string; fatti: number; totali: number; open: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  const completo = totali > 0 && fatti >= totali;
  return (
    <section id={`blocco-${n}`} className={`rounded-[20px] mb-3 scroll-mt-4 ${completo ? 'bg-forest-500/10' : 'bg-surface'}`}>
      <button type="button" onClick={onToggle} className="w-full min-h-[56px] flex items-center gap-3 p-4 text-left" aria-expanded={open}>
        <div className={`w-9 h-9 rounded-btn flex items-center justify-center text-body-sm font-bold shrink-0 ${completo ? 'bg-forest-500 text-white' : 'bg-app text-forest-300'}`}>
          {completo ? <Check size={16} /> : numero ?? n}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-body font-bold text-app">{titolo}</p>
          {sottotitolo && open && <p className="text-body-sm text-muted leading-snug">{sottotitolo}</p>}
        </div>
        <span className={`text-body-sm font-semibold tabular-nums shrink-0 ${completo ? 'text-forest-300' : 'text-muted'}`}>{fatti}/{totali}</span>
        <ChevronDown size={18} className={`text-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  );
}

/** Riga di un test nella lista: 56 px, "Fatto" + valore a destra, altrimenti chevron. */
function RigaTest({ nome, done, valore, open, onClick, progresso }: { nome: string; done: boolean; valore?: string; open: boolean; onClick: () => void; progresso?: ProgressoTest }) {
  return (
    <button type="button" onClick={onClick} className="w-full min-h-[56px] flex items-center justify-between gap-3 text-left py-2" aria-expanded={open}>
      <span className="min-w-0">
        <span className="block text-body font-semibold text-app">{nome}</span>
        {progresso?.nuovoRecord && <span className="flex items-center gap-1 text-caption font-semibold text-forest-300"><Trophy size={12} aria-hidden /> Nuovo record</span>}
      </span>
      <span className="flex items-center gap-2 shrink-0">
        {done && (progresso?.livello ? <Badge tone="success">{LIVELLO_NOME[progresso.livello]}</Badge> : <Badge tone="success">Fatto</Badge>)}
        {done && valore && <span className="text-body-sm font-semibold tabular-nums text-forest-400">{valore}</span>}
        {!done && <ChevronRight size={18} className={`text-muted transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden />}
      </span>
    </button>
  );
}

export default function BatteriaTest() {
  const router = useRouter();
  const [tests, setTests] = useState<TestInfo[]>([]);
  const [amrapCircuit, setAmrapCircuit] = useState<AmrapStation[]>([]);
  const [ladders, setLadders] = useState<LadderInfo[]>([]);
  const [testsV2, setTestsV2] = useState<TestV2Info[]>([]);
  // Livelli, record e miglioramenti (17/12): per test, dal server
  const [progressi, setProgressi] = useState<Record<string, ProgressoTest>>({});
  const progressiRef = useRef<Record<string, ProgressoTest>>({});
  // Ri-test integrato (26/10): cosa sta dentro le sedute questa settimana, e perché resistenza e velocità sono chiuse
  const [ritest, setRitest] = useState<{ settimanaRitest: boolean; partenza?: boolean; settimana?: boolean; inSeduta: { giorno: number; id: string; nome: string; tipo: string }[]; inAttesa: { id: string; nome: string }[]; lontano: Record<string, { ok: boolean; motivi: string[] }>; velocitaOggi?: Record<string, string | null>; proposte: { giorno: number; tests: { id: string; nome: string }[] }[] } | null>(null);
  const [pesoCorporeo, setPesoCorporeo] = useState<number | null>(null);
  // I test principali (22/12, lib/testPrincipali): sempre gli stessi, anche in season
  const [principali, setPrincipali] = useState<{ chiave: string; nome: string; ids: string[]; video: string | null; dove: 'casa' | 'campo'; stato: 'mai' | 'da_rifare' | 'fatto'; data: string | null }[]>([]);
  const apertoDaLink = useRef(false);
  const apriDaLinkRef = useRef<((id: string) => void) | null>(null);
  // I test per i suoi obiettivi (11/11): stanno in cima, il resto della batteria sotto «Tutti i test»
  const [profiloTest, setProfiloTest] = useState<{ focus: string[]; attrezzatura: string[]; fase: string | null }>({ focus: [], attrezzatura: [], fase: null });
  const [v2Current, setV2Current] = useState<string | null>(null); // test v2 aperto
  const [liftPeso, setLiftPeso] = useState('');
  const [liftReps, setLiftReps] = useState('');
  const [current, setCurrent] = useState<string | null>(null); // test id aperto
  const [skillCurrent, setSkillCurrent] = useState<string | null>(null); // esercizio scala aperto
  const [valore, setValore] = useState(''); // input libero a testo, parse al salvataggio
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  // Le tre strade per i test (Ste, 11/11): «Li so già», «Li faccio adesso», «Li faccio negli allenamenti»
  const [strada, setStrada] = useState<'so' | 'allenamenti' | null>(null);
  const [risultatiSo, setRisultatiSo] = useState<Record<string, string>>({});
  const [progressoMsg, setProgressoMsg] = useState<string | null>(null); // "+8 in Forza parte bassa" dopo un test
  const romboBaseRef = useRef<{ key: string; label: string; score: number | null }[]>([]);
  const [openBlocks, setOpenBlocks] = useState<Set<number>>(new Set()); // blocchi aperti (di default solo quello del prossimo test)
  const [loading, setLoading] = useState(true);
  // Timer AMRAP (20') e per i test a tempo
  const [timerLeft, setTimerLeft] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useWakeLock(timerLeft !== null);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { router.push('/login'); return; }
    const res = await authFetch('/api/training/state');
    if (res.status === 403) { router.push('/allenamento'); return; }
    if (res.ok) {
      const data = await res.json();
      setTests(data.tests);
      setAmrapCircuit(data.amrapCircuit || []);
      setLadders(data.ladders || []);
      setTestsV2(data.testsV2 || []);
      setProgressi(data.progressi || {});
      progressiRef.current = data.progressi || {};
      setRitest(data.ritest ?? null);
      setPrincipali(data.principali ?? []);
      setPesoCorporeo(data.setup?.pesoKg ?? null);
      setProfiloTest({ focus: data.setup?.focus ?? [], attrezzatura: data.setup?.attrezzatura ?? [], fase: data.setup?.fase ?? null });
      romboBaseRef.current = data.romboBase || [];
    }
    setLoading(false);
  }, [router]);

  useEffect(() => { load(); }, [load]);

  /** Ricarica lo stato e, se un gruppo della Card è salito, lo dice ("+8 in Forza parte bassa"). */
  const ricaricaConProgresso = useCallback(async () => {
    const prima = new Map(romboBaseRef.current.map((g) => [g.key, g.score]));
    await load();
    const saliti = romboBaseRef.current
      .map((g) => ({ label: g.label, delta: g.score !== null && prima.get(g.key) != null ? g.score - (prima.get(g.key) as number) : null }))
      .filter((g): g is { label: string; delta: number } => g.delta !== null && g.delta > 0);
    if (saliti.length) {
      setProgressoMsg(saliti.map((g) => `+${g.delta} in ${g.label}`).join(' · '));
      setTimeout(() => setProgressoMsg(null), 5000);
    }
  }, [load]);
  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  const startTimer = (minutes: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setTimerLeft(minutes * 60);
    timerRef.current = setInterval(() => {
      setTimerLeft((prev) => {
        if (prev === null || prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          try { navigator.vibrate?.([200, 100, 200, 100, 400]); } catch { /* no-op */ }
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const valoreNum = parseInt(valore, 10);
  const valoreValido = !isNaN(valoreNum) && valoreNum >= 0;

  const salva = async (testId: string) => {
    if (!valoreValido) return;
    setSaving(true);
    try {
      const res = await authFetch('/api/training/test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test_id: testId, valore: valoreNum }),
      });
      if (res.ok) {
        setCurrent(null);
        setValore('');
        await ricaricaConProgresso();
        const p = progressiRef.current[testId];
        const t = tests.find((x) => x.id === testId);
        setSavedMsg(p && !t?.scelte ? fraseDopoIlTest(p, t?.unita ?? '') : 'Salvato.');
        setTimeout(() => setSavedMsg(null), 6000);
      }
    } finally { setSaving(false); }
  };

  const valoreDec = parseFloat(valore.replace(',', '.'));
  const valoreDecValido = Number.isFinite(valoreDec) && valoreDec >= 0;

  const salvaV2 = async (t: TestV2Info) => {
    const body = t.lift
      ? { test_id: t.id, peso: parseFloat(liftPeso.replace(',', '.')), reps: parseInt(liftReps, 10) }
      : { test_id: t.id, valore: valoreDec };
    if (t.lift ? !(Number.isFinite(body.peso) && Number.isInteger(body.reps)) : !valoreDecValido) return;
    setSaving(true);
    try {
      const res = await authFetch('/api/training/test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setV2Current(null); setValore(''); setLiftPeso(''); setLiftReps('');
        await ricaricaConProgresso();
        const p = progressiRef.current[t.id];
        const dopo = p ? fraseDopoIlTest(p, t.lift ? 'kg' : t.unita) : 'Salvato.';
        setSavedMsg(t.lift
          ? `Massimale stimato ${data.valore} kg. ${data.dettaglio?.rapporto ? dopo : 'Per il livello metti il peso corporeo nel setup.'}`
          : dopo);
        setTimeout(() => setSavedMsg(null), 6000);
      } else {
        setSavedMsg(data.error || 'Errore'); setTimeout(() => setSavedMsg(null), 3500);
      }
    } finally { setSaving(false); }
  };

  const salvaSkill = async (esercizioId: string) => {
    if (!valoreValido) return;
    setSaving(true);
    try {
      const res = await authFetch('/api/training/test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skill_esercizio_id: esercizioId, valore: valoreNum }),
      });
      if (res.ok) {
        setSavedMsg('Salvato: scala aggiornata.');
        setTimeout(() => setSavedMsg(null), 2500);
        setSkillCurrent(null);
        setValore('');
        await load();
      }
    } finally { setSaving(false); }
  };

  // «Li so già»: un risultato per riga, salvati uno dopo l'altro; quelli lasciati vuoti finiscono nelle sedute
  const salvaSo = async () => {
    const voci = Object.entries(risultatiSo).map(([id, v]) => [id, parseFloat(v.replace(',', '.'))] as const).filter(([, v]) => Number.isFinite(v) && v >= 0);
    if (!voci.length) return;
    setSaving(true);
    let ok = 0;
    try {
      for (const [id, v] of voci) {
        const isV1 = tests.some((t) => t.id === id);
        const res = await authFetch('/api/training/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test_id: id, valore: isV1 ? Math.round(v) : v }) });
        if (res.ok) ok++;
      }
      setSavedMsg(ok === voci.length ? `Salvati ${ok} risultati` : `Salvati ${ok} su ${voci.length}: riprova quelli che mancano`);
      setTimeout(() => setSavedMsg(null), 3500);
      setRisultatiSo({}); setStrada(null);
      await ricaricaConProgresso();
    } finally { setSaving(false); }
  };

  const chiudiBatteria = async () => {
    await authFetch('/api/training/test', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'complete' }),
    });
    router.push('/allenamento');
  };

  useEffect(() => {
    if (loading || apertoDaLink.current) return;
    apertoDaLink.current = true;
    const id = new URLSearchParams(window.location.search).get('test');
    if (id) setTimeout(() => apriDaLinkRef.current?.(id), 0);
  }, [loading]);

  if (loading) {
    return <AppLoader />;
  }

  const fatti = tests.filter((t) => t.done).length;
  const amrapDone = tests.find((t) => t.id === 'test-amrap')?.done;
  const amrapTest = tests.find((t) => t.id === 'test-amrap');
  const catenaTests = tests.filter((t) => t.id !== 'test-amrap');
  const gruppoV1 = (ids: (id: string) => boolean) => catenaTests.filter((t) => ids(t.id));
  const forzaV1 = gruppoV1((id) => ['test-push', 'test-pull', 'test-core', 'test-lombari', 'test-squat', 'test-affondi', 'test-rdl', 'test-bridge'].includes(id));
  const tecnicaV1 = gruppoV1((id) => id.startsWith('test-pall') || id === 'test-piramide' || id.startsWith('test-muro'));
  const fasciaV1 = gruppoV1((id) => id.startsWith('test-fascia'));
  const altriV1 = catenaTests.filter((t) => !forzaV1.includes(t) && !tecnicaV1.includes(t) && !fasciaV1.includes(t));
  const v2Cats = Array.from(new Set(testsV2.map((t) => t.categoria)));
  const nBase = 4; // blocchi fissi prima della batteria v2
  const nAmrap = nBase + v2Cats.length + 1;
  const totaleFatti = fatti + testsV2.filter((t) => t.done).length;
  const totaleTest = tests.length + testsV2.length;
  // 19/12: senza la scala skill (blocco 2) i numeri non saltano da 1 a 3
  const num = (n: number) => (ladders.length > 0 || n < 3 ? n : n - 1);

  // Il prossimo test = il primo non fatto tra quelli dei suoi obiettivi, poi nell'ordine della batteria (v1 → v2 → AMRAP)
  const tuttiCandidati: { id: string; nome: string; blocco: number; categoria: string; kind: 'v1' | 'v2' | 'amrap'; done: boolean }[] = [
    ...forzaV1.map((t) => ({ id: t.id, nome: t.nome, blocco: 1, categoria: 'Forza a corpo libero', kind: 'v1' as const, done: t.done })),
    ...tecnicaV1.map((t) => ({ id: t.id, nome: t.nome, blocco: 3, categoria: 'Tecnica con la palla', kind: 'v1' as const, done: t.done })),
    ...fasciaV1.map((t) => ({ id: t.id, nome: t.nome, blocco: 4, categoria: 'Fascia e piede', kind: 'v1' as const, done: t.done })),
    ...v2Cats.flatMap((cat, ci) => testsV2.filter((t) => t.categoria === cat).map((t) => ({ id: t.id, nome: t.nome, blocco: nBase + ci + 1, categoria: t.categoriaLabel, kind: 'v2' as const, done: t.done }))),
    ...(amrapTest ? [{ id: amrapTest.id, nome: amrapTest.nome, blocco: nAmrap, categoria: 'Il test finale', kind: 'amrap' as const, done: amrapTest.done }] : []),
  ];
  const idObiettivi = testPerObiettivi(profiloTest);
  const perObiettivi = idObiettivi.map((id) => tuttiCandidati.find((c) => c.id === id)).filter((c): c is (typeof tuttiCandidati)[number] => !!c);
  const candidati = [...perObiettivi, ...tuttiCandidati.filter((c) => !idObiettivi.includes(c.id))].filter((c) => !c.done);
  const prossimo = candidati[0] ?? null;
  const obiettiviDaFare = perObiettivi.filter((c) => !c.done);
  const minutiObiettivi = minutiTesto(minutiTest(obiettiviDaFare.map((c) => c.id)));

  const isOpen = (n: number) => openBlocks.has(n) || (openBlocks.size === 0 && prossimo?.blocco === n);
  const toggleBlocco = (n: number) => setOpenBlocks((prev) => {
    const next = new Set(prev.size === 0 && prossimo ? [prossimo.blocco] : prev);
    if (next.has(n)) next.delete(n); else next.add(n);
    return next;
  });
  /** Apre un test (chiudendo gli altri) e precompila l'ultimo valore. */
  const apriV1 = (t: TestInfo) => { setCurrent(t.id); setSkillCurrent(null); setV2Current(null); setValore(t.lastValue != null ? String(t.lastValue) : ''); };
  const apriV2 = (t: TestV2Info) => {
    setV2Current(t.id); setCurrent(null); setSkillCurrent(null);
    setValore(t.lastValue != null && !t.lift ? String(t.lastValue) : '');
    setLiftPeso(t.dettaglio?.peso != null ? String(t.dettaglio.peso) : ''); setLiftReps(t.dettaglio?.reps != null ? String(t.dettaglio.reps) : '');
  };
  const vaiAlTest = (c: { id: string; blocco: number; kind: 'v1' | 'v2' | 'amrap' } | null) => {
    if (!c) return;
    setOpenBlocks(new Set([c.blocco]));
    if (c.kind === 'v1') { const t = tests.find((x) => x.id === c.id); if (t) apriV1(t); }
    else if (c.kind === 'v2') { const t = testsV2.find((x) => x.id === c.id); if (t) apriV2(t); }
    else { setCurrent('test-amrap'); setSkillCurrent(null); setV2Current(null); setValore(''); }
    setTimeout(() => document.getElementById(`blocco-${c.blocco}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const vaiAlProssimo = () => vaiAlTest(prossimo);
  // Da un link (22/12, «Hai 10 minuti?»): /allenamento/test?test=<id> apre quel test (l'effetto sta prima del caricamento)
  apriDaLinkRef.current = (id: string) => vaiAlTest(tuttiCandidati.find((x) => x.id === id) ?? null);

  const cardV1 = (t: TestInfo) => {
    const aperto = current === t.id;
    const valoreTxt = t.done
      ? (t.scelte ? String(t.scelte.find((s) => s.valore === t.lastValue)?.label ?? t.lastValue) : `${t.lastValue} ${t.unita}`)
      : undefined;
    return (
      <div key={t.id}>
        <RigaTest nome={t.nome} done={t.done} valore={valoreTxt} open={aperto} progresso={t.scelte ? undefined : progressi[t.id]} onClick={() => (aperto ? setCurrent(null) : apriV1(t))} />
        {aperto && (
          <div className="pb-3 pt-2">
            {progressi[t.id] && !t.scelte && <ProgressoTestBox p={progressi[t.id]} unita={t.unita} className="mb-3" />}
            <TestIstruzioni t={t} />
            {t.scelte ? (
              <div className="grid grid-cols-2 gap-2 mb-4">
                {t.scelte.map((s) => (
                  <Chip key={s.valore} size="lg" selected={valore === String(s.valore)} onClick={() => setValore(String(s.valore))} className="w-full">
                    {s.label}
                  </Chip>
                ))}
              </div>
            ) : (
              <>
                {(t.unita === 'secondi') && timerLeft === null && (
                  <div className="mb-2 -ml-4">
                    <Button variant="ghost" size="sm" icon={<Timer size={16} />} onClick={() => startTimer(5)}>Cronometro 5&apos; di appoggio</Button>
                  </div>
                )}
                <div className="mb-4">
                  <RisultatoInput value={valore} onChange={setValore} unita={t.unita} ariaLabel={`Risultato in ${t.unita}`} />
                </div>
              </>
            )}
            <Button size="lg" fullWidth loading={saving} disabled={!valoreValido} onClick={() => salva(t.id)}>Salva</Button>
          </div>
        )}
      </div>
    );
  };

  // 19/12: con i test per partire da fare, questa sezione va in cima (prima di livelli e video)
  const sezioneObiettivi = (
    <>
        {/* I test per i suoi obiettivi (11/11): i primi da fare; gli altri restano tutti sotto */}
        {perObiettivi.length > 0 && (
          <section className="mb-6">
            <div className="flex items-baseline justify-between gap-3 mb-2 px-1">
              <h2 className="text-title-3 font-bold text-app">Per i tuoi obiettivi</h2>
              <span className="text-body-sm text-muted shrink-0 tabular-nums">{perObiettivi.length - obiettiviDaFare.length} di {perObiettivi.length}</span>
            </div>
            {savedMsg && (
              <p role="status" className="mb-3 px-1 text-body-sm font-semibold text-forest-300 flex items-center gap-2"><Check size={16} className="shrink-0" aria-hidden /> {savedMsg}</p>
            )}
            {obiettiviDaFare.length > 0 && (() => {
              // «Li so già»: solo i test con un numero (i questionari e i massimali dalla lista sotto)
              const daScrivere = obiettiviDaFare.flatMap((c) => {
                const v1 = c.kind === 'v1' ? tests.find((t) => t.id === c.id) : undefined;
                const v2 = c.kind === 'v2' ? testsV2.find((t) => t.id === c.id) : undefined;
                if (v1 && !v1.scelte) return [{ id: c.id, nome: c.nome, unita: v1.unita, decimal: false }];
                if (v2 && !v2.lift) return [{ id: c.id, nome: c.nome, unita: v2.unita, decimal: true }];
                return [];
              });
              return (
                <div className="mb-3">
                  <p className="px-1 mb-2 text-body-sm text-muted">Come vuoi farli? Quelli che mancano: {minutiObiettivi}.</p>
                  <div className="grid grid-cols-3 gap-2">
                    <Chip selected={strada === 'so'} onClick={() => setStrada(strada === 'so' ? null : 'so')} className="w-full">Li so già</Chip>
                    <Chip selected={false} onClick={() => { setStrada(null); vaiAlTest(obiettiviDaFare[0]); }} className="w-full">Li faccio adesso</Chip>
                    <Chip selected={strada === 'allenamenti'} onClick={() => setStrada(strada === 'allenamenti' ? null : 'allenamenti')} className="w-full">Negli allenamenti</Chip>
                  </div>
                  {strada === 'allenamenti' && (
                    <p className="mt-3 px-1 text-body-sm text-muted leading-relaxed">Quelli di forza e da campo che non hai fatto entrano da soli nelle sedute, al posto dello stesso esercizio (al massimo 2 per seduta, mai vicino alla partita). Le domande sulla fascia, l&apos;equilibrio e la tecnica restano qui: falli quando vuoi.</p>
                  )}
                  {strada === 'so' && (
                    <Card padding="sm" className="mt-3">
                      {daScrivere.length === 0 ? <p className="text-body-sm text-muted">Questi test li trovi nella lista qui sotto.</p> : (
                        <>
                          <p className="text-body-sm text-muted mb-3">Scrivi quelli che sai. Lascia vuoti quelli che non sai: arrivano negli allenamenti.</p>
                          <div className="space-y-3">
                            {daScrivere.map((t) => (
                              <div key={t.id}>
                                <p className="text-body-sm font-semibold text-app mb-1">{t.nome}</p>
                                <RisultatoInput value={risultatiSo[t.id] ?? ''} onChange={(v) => setRisultatiSo({ ...risultatiSo, [t.id]: v })} unita={t.unita} ariaLabel={`${t.nome}, risultato in ${t.unita}`} decimal={t.decimal} placeholder="" />
                              </div>
                            ))}
                          </div>
                          <Button className="mt-4" fullWidth loading={saving} disabled={!Object.values(risultatiSo).some((v) => v.trim() !== '')} onClick={salvaSo}>Salva quelli che sai</Button>
                        </>
                      )}
                    </Card>
                  )}
                </div>
              );
            })()}
            <div className="rounded-[20px] bg-surface divide-y divide-divider">
              {perObiettivi.map((c) => (
                <button key={c.id} type="button" onClick={() => vaiAlTest(c)} className="w-full min-h-[56px] flex items-center justify-between gap-3 px-4 py-2 text-left">
                  <span className="min-w-0">
                    <span className="block text-body font-semibold text-app">{c.nome}</span>
                    <span className="block text-caption text-muted">{c.categoria}{inCampo(c.id) ? ' · in campo' : ''}</span>
                  </span>
                  {c.done ? <Badge tone="success">Fatto</Badge> : <ChevronRight size={18} className="text-muted shrink-0" aria-hidden />}
                </button>
              ))}
            </div>
            <p className="mt-2 px-1 text-body-sm text-muted">Scelti dagli obiettivi del tuo setup. Gli altri test servono a rendere il piano più preciso: falli quando vuoi.</p>
          </section>
        )}
    </>
  );

  return (
    <main className="min-h-screen bg-app pb-tabbar-lg">
      <PalestraTestata parte="corpo" scheda="test" corpoBloccato={false} />
      <div className="max-w-md mx-auto px-5 mt-4">

        {/* Il prossimo test: l'azione di adesso, sopra la piega */}
        {/* 19/12: con i test per partire ancora da fare, la prima cosa è «Come vuoi farli?» (sotto), non un test da fare subito */}
        {obiettiviDaFare.length > 0 ? null : prossimo ? (
          <CardPlay funzione="test" onClick={vaiAlProssimo} label={`Fai il test: ${prossimo.nome}`} className="mb-2"
            sopra={`Il prossimo test · ${totaleFatti} fatti`} titolo={prossimo.nome} />
        ) : (
          <Card variant="accent" className="mb-3">
            <p className="text-body font-semibold text-forest-300 flex items-center gap-2"><Check size={18} aria-hidden /> Batteria completa. Puoi rifare un test quando vuoi.</p>
          </Card>
        )}
        {obiettiviDaFare.length === 0 && <p className="mb-5 px-1 text-body-sm text-muted">Uno alla volta, anche in giorni diversi.</p>}

        {obiettiviDaFare.length > 0 && sezioneObiettivi}

        {/* I tuoi livelli (17/12): quanti test a ogni livello e i record delle ultime 4 settimane */}
        {(() => {
          const conLivello = Object.values(progressi).filter((p) => p.livello);
          if (conLivello.length === 0) return null;
          const record = recordRecenti(progressi, new Date()).length;
          return (
            <Card padding="sm" className="mb-5">
              <p className="text-body font-bold text-app mb-2">I tuoi livelli</p>
              <div className="grid grid-cols-4 gap-2 text-center">
                {LIVELLI.map((l) => {
                  const n = conLivello.filter((p) => p.livello === l).length;
                  return (
                    <div key={l} className={`rounded-btn py-2 ${n > 0 ? 'bg-forest-500/15' : 'bg-surface-2'}`}>
                      <p className={`text-title-3 font-bold tabular-nums ${n > 0 ? 'text-forest-300' : 'text-faint'}`}>{n}</p>
                      <p className="text-caption text-muted">{LIVELLO_NOME[l]}</p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-body-sm text-muted flex items-center gap-1.5">
                <Trophy size={14} className={record > 0 ? 'text-forest-400' : 'text-faint'} aria-hidden />
                {record > 0 ? `${record === 1 ? 'Un record' : `${record} record`} nelle ultime 4 settimane` : 'Rifai un test per battere il tuo record'}
              </p>
            </Card>
          );
        })()}

        {/* I test principali (22/12): la lista di Ste, da rifare ogni 4 settimane */}
        {principali.length > 0 && (
          <section className="mb-5">
            <h2 className="mb-1 px-1 text-title-3 font-bold text-app">I test principali</h2>
            <p className="mb-2 px-1 text-body-sm text-muted">Sempre questi, anche in stagione: da rifare ogni 4 settimane. Quelli di forza, il salto in lungo e il T-test entrano da soli negli allenamenti.</p>
            <div className="rounded-[20px] bg-surface divide-y divide-divider">
              {principali.map((p) => {
                const riga = p.stato === 'mai' ? 'Da fare' : p.stato === 'da_rifare' ? `Da rifare · l'ultima volta il ${dataBreve(p.data)}` : `Fatto il ${dataBreve(p.data)}`;
                const dentro = (
                  <>
                    <span className="min-w-0">
                      <span className="block text-body font-semibold text-app">{p.nome}</span>
                      <span className="block text-caption text-muted">{riga}{p.dove === 'campo' ? ' · in campo' : ''}</span>
                    </span>
                    {p.stato === 'fatto' ? <Badge tone="success">Fatto</Badge> : <ChevronRight size={18} className="text-muted shrink-0" aria-hidden />}
                  </>
                );
                const cls = 'w-full min-h-[56px] flex items-center justify-between gap-3 px-4 py-2 text-left';
                if (p.video) return <Link key={p.chiave} href={`/allenamento/test/video?test=${p.video}`} className={cls}>{dentro}</Link>;
                const c = tuttiCandidati.find((x) => p.ids.includes(x.id) && !x.done) ?? tuttiCandidati.find((x) => p.ids.includes(x.id)) ?? null;
                return <button key={p.chiave} type="button" onClick={() => vaiAlTest(c)} className={cls}>{dentro}</button>;
              })}
            </div>
          </section>
        )}

        {/* I test dal video (14/12): drop jump, pogo, una gamba, equilibrio, caviglia */}
        <Link href="/allenamento/test/video" className="mb-6 flex min-h-[56px] items-center gap-3 rounded-[20px] bg-surface px-4 py-3">
          <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-forest-400"><Video size={22} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-body font-semibold text-app">Test dal video</span>
            <span className="block text-caption text-muted">Salti, equilibrio e caviglia misurati dal telefono</span>
          </span>
          <ChevronRight size={18} className="text-muted shrink-0" aria-hidden />
        </Link>

        {obiettiviDaFare.length === 0 && sezioneObiettivi}
        <h2 className="mb-2 px-1 text-title-3 font-bold text-app">Tutti i test</h2>

        {/* Ri-test integrato (26/10): le serie test della settimana stanno dentro le sedute */}
        {(ritest?.settimanaRitest || ritest?.partenza) && (ritest.inSeduta.length > 0 || ritest.proposte.length > 0) && (
          <Card variant="accent" padding="sm" className="mb-4">
            <p className="text-body font-semibold text-forest-300 mb-1">Questa settimana, dentro le sedute</p>
            {ritest.partenza && <p className="text-body-sm text-muted mb-1">{ritest.settimana ? 'Il test della settimana: lo fai in un allenamento, oppure qui adesso.' : 'I test che non hai ancora fatto: li fai negli allenamenti, oppure qui adesso.'}</p>}
            <ul className="text-body-sm text-muted list-disc pl-5 leading-relaxed">
              {ritest.inSeduta.map((t) => <li key={t.id}><span className="text-app">{DAY_NAMES[t.giorno]}</span>: {t.nome}</li>)}
              {ritest.proposte.map((p) => <li key={p.giorno}><span className="text-app">{DAY_NAMES[p.giorno]}</span>: {p.tests.map((t) => t.nome).join(' e ')} (off season, a parte)</li>)}
            </ul>
            {ritest.inAttesa.length > 0 && <p className="text-caption text-muted mt-1">In attesa di una seduta libera: {ritest.inAttesa.map((t) => t.nome).join(', ')}.</p>}
          </Card>
        )}
        {savedMsg && perObiettivi.length === 0 && (
          <Card variant="accent" padding="sm" className="mb-4">
            <p className="text-body-sm font-semibold text-forest-300 flex items-center gap-2"><Check size={16} className="shrink-0" aria-hidden /> {savedMsg}</p>
          </Card>
        )}
        {progressoMsg && (
          <Card variant="accent" padding="sm" className="mb-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-body-sm font-bold text-forest-300 flex items-center gap-2"><TrendingUp size={16} className="shrink-0" aria-hidden /> {progressoMsg}</p>
              <Button variant="ghost" size="sm" href="/carta?vista=corpo" className="-mr-2">Vedi la tua Carta</Button>
            </div>
          </Card>
        )}

        <BloccoTest n={1} titolo="Forza a corpo libero" sottotitolo="Piegamenti, trazioni, plank, lombari, squat, affondi, RDL, bridge: il tuo punto di partenza" fatti={forzaV1.filter((t) => t.done).length} totali={forzaV1.length} open={isOpen(1)} onToggle={() => toggleBlocco(1)}>
          <div className="divide-y divide-divider">{forzaV1.map(cardV1)}</div>
        </BloccoTest>
        {ladders.length > 0 && (
          <BloccoTest n={2} titolo="Scala skill" sottotitolo="Prova il max sull'esercizio proposto: sopra la soglia sali di gradino. Falla da fresco, anche in giorni diversi. Tocca un risultato per rifarlo." fatti={ladders.filter((l) => !l.next).length} totali={ladders.length} open={isOpen(2)} onToggle={() => toggleBlocco(2)}>
            <div className="space-y-2.5">
              {ladders.map((l) => (
                <Card key={l.area} padding="sm">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-body font-bold text-app">{AREA_LABEL[l.area] || l.area}</p>
                    <p className="text-caption text-muted">soglia {fmtVal(l.soglia, l.points[0]?.unita || 'reps')}{SOGLIE_A_SCALARE.has(l.area) ? ', meno sui gradini alti' : ''}</p>
                  </div>
                  <div className="mb-2">
                    {l.points.map((p) => (
                      <div key={p.esercizioId}>
                        <button type="button" onClick={() => {
                          setSkillCurrent(skillCurrent === p.esercizioId ? null : p.esercizioId);
                          setCurrent(null); setV2Current(null); setValore(String(p.valore));
                        }} className="w-full min-h-[56px] flex items-center justify-between gap-3 text-left py-1" aria-expanded={skillCurrent === p.esercizioId}>
                          <span className="text-body text-app">{p.nome}</span>
                          <span className={`text-body-sm font-semibold tabular-nums shrink-0 inline-flex items-center gap-1 ${p.valore >= p.soglia ? 'text-forest-400' : 'text-muted'}`}>
                            {fmtVal(p.valore, p.unita)} {p.valore >= p.soglia ? <Check size={14} aria-hidden /> : null}
                          </span>
                        </button>
                        {skillCurrent === p.esercizioId && (
                          <div className="py-2 space-y-3">
                            <RisultatoInput value={valore} onChange={setValore} unita={p.unita} ariaLabel={`Ritesta ${p.nome}`} />
                            <Button size="lg" fullWidth loading={saving} disabled={!valoreValido} onClick={() => salvaSkill(p.esercizioId)}>Salva</Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {l.next ? (
                    <Card variant="raised" padding="sm">
                      <p className="text-body font-semibold text-app mb-0.5">Prossimo: {l.next.nome}</p>
                      {l.next.descrizione && <p className="text-body-sm text-muted leading-relaxed mb-2">{l.next.descrizione}</p>}
                      <p className="text-body-sm text-forest-400 font-semibold mb-2">Obiettivo: ≥ {fmtVal(l.next.soglia, l.next.unita)} per salire ancora</p>
                      {skillCurrent === l.next.id ? (
                        <div className="space-y-3">
                          <RisultatoInput value={valore} onChange={setValore} unita={l.next.unita} ariaLabel={`Risultato ${l.next.nome}`} />
                          <Button size="lg" fullWidth loading={saving} disabled={!valoreValido} onClick={() => salvaSkill(l.next!.id)}>Salva</Button>
                        </div>
                      ) : (
                        <div className="-ml-4">
                          <Button variant="ghost" size="sm" icon={<Plus size={16} />} onClick={() => { setSkillCurrent(l.next!.id); setCurrent(null); setV2Current(null); setValore(''); }}>Inserisci il max</Button>
                        </div>
                      )}
                    </Card>
                  ) : (
                    <p className="text-body-sm font-semibold text-forest-300 flex items-center gap-1.5">
                      <Check size={14} aria-hidden /> Scala completa{l.amrap ? ` — per l'AMRAP: ${l.amrap.nome}` : ''}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          </BloccoTest>
        )}
        <BloccoTest n={3} numero={num(3)} titolo="Tecnica con la palla" sottotitolo="Palleggi e passaggi al muro" fatti={tecnicaV1.filter((t) => t.done).length} totali={tecnicaV1.length} open={isOpen(3)} onToggle={() => toggleBlocco(3)}>
          <div className="divide-y divide-divider">{tecnicaV1.map(cardV1)}</div>
        </BloccoTest>
        <BloccoTest n={4} numero={num(4)} titolo="Fascia e piede" sottotitolo="Equilibrio, dove senti la fatica, dolori: serve per la prevenzione" fatti={fasciaV1.filter((t) => t.done).length} totali={fasciaV1.length} open={isOpen(4)} onToggle={() => toggleBlocco(4)}>
          <div className="divide-y divide-divider">{fasciaV1.map(cardV1)}</div>
        </BloccoTest>
        {altriV1.length > 0 && <Card padding="sm" className="mb-3"><div className="divide-y divide-divider">{altriV1.map(cardV1)}</div></Card>}

        {/* Batteria v2 — test da campo (File_DB) + palestra (massimali Brzycki) */}
        {testsV2.length > 0 && (
          <>
            {pesoCorporeo === null && (
              <Card variant="warn" padding="sm" className="mb-3">
                <p className="text-body-sm text-warning flex gap-2"><AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden /><span>Per il livello in palestra serve il peso corporeo: inseriscilo in Profilo › Corpo › &quot;Il tuo setup&quot;.</span></p>
              </Card>
            )}
            {v2Cats.map((cat, ci) => {
              const grp = testsV2.filter((t) => t.categoria === cat);
              const n = nBase + ci + 1;
              return (
                <BloccoTest key={cat} n={n} numero={num(n)} titolo={grp[0].categoriaLabel}
                  sottotitolo={cat === 'palestra' ? 'Peso e ripetizioni di una serie pulita (5-10): l\'app stima il massimale' : undefined}
                  fatti={grp.filter((t) => t.done).length} totali={grp.length} open={isOpen(n)} onToggle={() => toggleBlocco(n)}>
                  <div className="divide-y divide-divider">
                    {grp.map((t) => {
                      const aperto = v2Current === t.id;
                      const valoreTxt = t.done ? (t.lift ? `${t.lastValue} kg` : fmtVal(t.lastValue!, t.unita)) : undefined;
                      // Resistenza e velocità (26/10): mai a caso in season. Sotto i guardrail il test è chiuso, con il perché
                      const gruppo = gruppoLontano(t.id);
                      // il T-test (velocità corta) in season per tutti (22/12): senza l'obiettivo e il tetto della squadra
                      const g0 = gruppo && ritest ? (t.id === 't2-t-sprint' && ritest.lontano.velocita_corta ? ritest.lontano.velocita_corta : ritest.lontano[gruppo]) : null;
                      // La velocità vicino alla partita (21/12): test per test, anche in off season
                      const vicino = ritest?.velocitaOggi?.[t.id] ?? null;
                      const guardrail = g0 || vicino ? { ok: (g0?.ok ?? true) && !vicino, motivi: [...(g0?.motivi ?? []), ...(vicino ? [vicino] : [])] } : null;
                      const chiuso = !!guardrail && !guardrail.ok;
                      return (
                        <div key={t.id}>
                          <RigaTest nome={t.nome} done={t.done} valore={valoreTxt} open={aperto} progresso={progressi[t.id]} onClick={() => (aperto ? setV2Current(null) : apriV2(t))} />
                          {aperto && chiuso && (
                            <div className="pb-3 pt-1">
                              <p className="text-body-sm text-muted leading-relaxed flex gap-2"><Lock size={16} className="text-faint shrink-0 mt-0.5" aria-hidden /><span>{t.id === 't2-t-sprint' ? 'Questo test si fa solo da fresco e lontano dalla partita.' : 'Questo test si fa solo da fresco, lontano dalla partita e se alleni questa qualità.'} Oggi no: {guardrail!.motivi.join('; ')}.</span></p>
                            </div>
                          )}
                          {aperto && !chiuso && (
                            <div className="pb-3 pt-2">
                              {progressi[t.id] && <ProgressoTestBox p={progressi[t.id]} unita={t.lift ? 'kg' : t.unita} className="mb-3" />}
                              <TestIstruzioni t={t} />
                              {t.lift ? (
                                <div className="grid grid-cols-2 gap-3 mb-4">
                                  <div>
                                    <label htmlFor={`lift-peso-${t.id}`} className="block text-label font-semibold text-app mb-1.5">Peso (kg)</label>
                                    <Input id={`lift-peso-${t.id}`} type="text" inputMode="decimal" value={liftPeso} placeholder="0"
                                      onChange={(e) => setLiftPeso(e.target.value.replace(/[^0-9.,]/g, ''))}
                                      className="text-center !text-title-1 font-display font-bold tabular-nums !min-h-[64px]" />
                                  </div>
                                  <div>
                                    <label htmlFor={`lift-reps-${t.id}`} className="block text-label font-semibold text-app mb-1.5">Ripetizioni (1-12)</label>
                                    <Input id={`lift-reps-${t.id}`} type="text" inputMode="numeric" pattern="[0-9]*" value={liftReps} placeholder="0"
                                      onChange={(e) => setLiftReps(e.target.value.replace(/[^0-9]/g, ''))}
                                      className="text-center !text-title-1 font-display font-bold tabular-nums !min-h-[64px]" />
                                  </div>
                                </div>
                              ) : (
                                <div className="mb-4">
                                  <RisultatoInput value={valore} onChange={setValore} decimal unita={`${t.unita}${t.verso === 'min' ? ' (meno è meglio)' : ''}`} ariaLabel={`Risultato ${t.nome}`} />
                                </div>
                              )}
                              <Button size="lg" fullWidth loading={saving} disabled={t.lift ? (!liftPeso || !liftReps) : !valoreDecValido} onClick={() => salvaV2(t)}>Salva</Button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </BloccoTest>
              );
            })}
          </>
        )}

        {/* AMRAP — ultimo blocco (usa gli esercizi della scala) */}
        <BloccoTest n={nAmrap} numero={num(nAmrap)} titolo="AMRAP 20 minuti" sottotitolo="Il test finale: quanti giri del circuito in 20 minuti" fatti={amrapDone ? 1 : 0} totali={1} open={isOpen(nAmrap)} onToggle={() => toggleBlocco(nAmrap)}>
          <div>
            {amrapTest && <TestIstruzioni t={amrapTest} />}
            {amrapCircuit.length > 0 ? (
              <Card variant="raised" padding="sm" className="mb-3">
                <p className="text-overline uppercase tracking-wider font-semibold text-faint mb-1.5">1 giro =</p>
                {amrapCircuit.map((s, i) => (
                  <p key={i} className="text-body text-app">• {s.quantita}{s.unita === 'secondi' ? '"' : ''} {s.nome}</p>
                ))}
              </Card>
            ) : (
              <p className="text-body-sm text-warning mb-3">Completa prima i test di forza per vedere il tuo circuito.</p>
            )}
            {timerLeft !== null ? (
              <div className="text-center py-3">
                <p className="font-display text-display font-bold text-app tabular-nums" aria-live="polite">{Math.floor(timerLeft / 60)}:{String(timerLeft % 60).padStart(2, '0')}</p>
                <div className="mt-1"><Button variant="ghost" size="sm" onClick={() => { if (timerRef.current) clearInterval(timerRef.current); setTimerLeft(null); }}>Ferma il timer</Button></div>
              </div>
            ) : (
              <Button variant="secondary" fullWidth icon={<Timer size={18} />} disabled={amrapCircuit.length === 0} onClick={() => startTimer(20)} className="mb-4">
                Parti: 20 minuti
              </Button>
            )}
            <div className="space-y-3">
              <RisultatoInput value={current === 'test-amrap' ? valore : ''} unita="giri" ariaLabel="Giri completati"
                onChange={(v) => { setCurrent('test-amrap'); setSkillCurrent(null); setV2Current(null); setValore(v); }} />
              <Button size="lg" fullWidth loading={saving} disabled={current !== 'test-amrap' || !valoreValido || amrapCircuit.length === 0} onClick={() => salva('test-amrap')}>Salva</Button>
            </div>
          </div>
        </BloccoTest>

        {fatti > 0 && (
          <Button variant="secondary" size="lg" fullWidth onClick={chiudiBatteria} className="mt-2">Ho finito: torna all&apos;allenamento</Button>
        )}
        <p className="text-caption text-muted text-center mt-3 leading-relaxed">
          Fermati subito se senti dolore.
        </p>
      </div>
    </main>
  );
}
