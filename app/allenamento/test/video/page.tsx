'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, RotateCcw, Upload, Video } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { authFetch } from '@/lib/authFetch';
import { useWakeLock } from '@/lib/useWakeLock';
import { alTempoVero, differenzaLati, type RisultatoTest } from '@/lib/analisiSalti';
import { analizzaSalto, fpsStandard, leggiMovimentoLento } from '@/lib/analisiVideoClient';
import { fpsDalFile } from '@/lib/fpsDalFile';
import { analizzaMovimento, righeMovimento } from '@/lib/movimentoSalti';
import { analizzaEquilibrio, righeEquilibrio } from '@/lib/equilibrioVideo';
import { analizzaCaviglia, righeCaviglia } from '@/lib/cavigliaVideo';
import { elasticitaPogo, righePogo } from '@/lib/pogoVideo';
import { idSalvataggio, latoTesto, TEST_VIDEO, testVideoById, valoreTesto, type IdTestVideo, type Lato, type TestVideo } from '@/lib/testVideo';
import RegistraVideo from '@/components/RegistraVideo';
import { Banner, Button, Card, Chip, Elenco, RigaElenco, Testata } from '@/components/ui';

/**
 * I test dal video nel Corpo (14/12, Ste: «andiamo avanti con tutto»). Si sceglie il test, si vede dove mettere il
 * telefono, si registra in app (con il controllo dell'inquadratura) o si sceglie un video, il telefono lo analizza e
 * si salvano i numeri. Il video resta sul telefono. Fuori da rombo, livelli e planner finché Ste non decide le soglie;
 * l'equilibrio a occhi chiusi va nel test che c'era già.
 */

type Fase = 'lista' | 'test' | 'analisi' | 'risultato' | 'errore';
interface Riga { test_id: string; valore: number; created_at: string; dettaglio?: Record<string, unknown> | null }
interface Esito { valore: number | null; righe: string[]; movimento?: string[]; avvisi: string[]; dettaglio: Record<string, unknown> }

const data = (s: string) => new Date(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const media = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Dal risultato di un test di salto al numero da salvare e alle righe da mostrare */
function esitoSalto(t: TestVideo, r: RisultatoTest, mov: string[], extra: { pesoKg: number | null; pieghe: number[] }, info: Record<string, unknown>): Esito {
  const salti = r.salti.filter((x) => !x.dubbio);
  const base = { avvisi: r.avvisi, dettaglio: { ...info, salti: salti.map((x) => ({ contatto: x.contatto == null ? null : r2(x.contatto), volo: r2(x.volo), cm: Math.round(x.altezza * 100), rsi: x.rsi == null ? null : r2(x.rsi) })), movimento: mov.slice(0, 14) } };
  if (t.id === 'atterraggio_una_gamba') {
    const o = media(r.stabilita.map((x) => x.oscillazione));
    const ts = media(r.stabilita.map((x) => x.tempoStabile).filter((x): x is number => x != null));
    return { ...base, valore: o == null ? null : Math.round(o * 10) / 10, righe: [
      ...(o != null ? [`Oscillazione del bacino: ${o.toFixed(1)} % della gamba (media di ${r.stabilita.length})`] : []),
      ...(ts != null ? [`Per fermarti: ${ts.toFixed(2)} s`] : []),
    ], movimento: mov, dettaglio: { ...base.dettaglio, atterraggi: r.stabilita.map((x) => ({ oscillazione: Math.round(x.oscillazione * 10) / 10, stabile: x.tempoStabile == null ? null : r2(x.tempoStabile) })) } };
  }
  if (!salti.length) return { ...base, valore: null, righe: [] };
  const rsi = salti.map((x) => x.rsi).filter((x): x is number => x != null);
  if (t.id === 'pogo') {
    const e = elasticitaPogo(salti, { pesoKg: extra.pesoKg, piegheGinocchio: extra.pieghe });
    return { ...base, valore: e.rsiMedio, righe: righePogo(e), movimento: mov, dettaglio: { ...base.dettaglio, elasticita: e } };
  }
  if (t.id === 'drop_jump') {
    const migliore = salti.reduce((a, b) => ((b.rsi ?? 0) > (a.rsi ?? 0) ? b : a));
    return { ...base, valore: rsi.length ? r2(Math.max(...rsi)) : null, righe: [
      `Il migliore: RSI ${migliore.rsi?.toFixed(2) ?? '–'}, ${migliore.contatto?.toFixed(2) ?? '–'} s a terra, ${Math.round(migliore.altezza * 100)} cm`,
      `Salti contati: ${salti.length}`,
    ], movimento: mov };
  }
  const alt = salti.map((x) => x.altezza);
  return { ...base, valore: Math.round(Math.max(...alt) * 100), righe: [
    `Il migliore: ${Math.round(Math.max(...alt) * 100)} cm · media ${Math.round((media(alt) as number) * 100)} cm su ${alt.length}`,
  ], movimento: mov };
}

export default function Pagina() {
  return <Suspense fallback={null}><TestVideoPage /></Suspense>;
}

function TestVideoPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [fase, setFase] = useState<Fase>('lista');
  const [id, setId] = useState<IdTestVideo | null>(null);
  const [lato, setLato] = useState<Lato>('dx');
  const [rallentatore, setRallentatore] = useState<120 | 240 | null>(null);
  const [storico, setStorico] = useState<Riga[]>([]);
  const [pesoKg, setPesoKg] = useState<number | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [progresso, setProgresso] = useState(0);
  const [rilettura, setRilettura] = useState(false);
  const [serveTocco, setServeTocco] = useState(false);
  const [errore, setErrore] = useState('');
  const [esito, setEsito] = useState<Esito | null>(null);
  const [salvato, setSalvato] = useState<'no' | 'salvo' | 'si' | 'errore'>('no');
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<Blob | null>(null);
  const fpsFileRef = useRef<number | null>(null);
  const annullaRef = useRef({ fermo: false });
  const test = id ? testVideoById(id) ?? null : null;

  useWakeLock(fase === 'analisi');

  const carica = useCallback(async () => {
    const res = await authFetch('/api/training/test?video=1');
    if (res.ok) setStorico(((await res.json()).risultati ?? []) as Riga[]);
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push('/login'); return; }
      carica();
      const { data: p } = await supabase.from('profiles').select('training_peso_kg').eq('user_id', session.user.id).maybeSingle();
      if (p?.training_peso_kg != null) setPesoKg(Number(p.training_peso_kg));
    })();
    const q = params.get('test');
    if (q && testVideoById(q)) { setId(q as IdTestVideo); setFase('test'); }
  }, [router, carica, params]);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const scegli = (t: IdTestVideo) => { setId(t); setRallentatore(null); setFase('test'); window.scrollTo(0, 0); };

  const usaVideo = async (f: File | null | undefined, daApp: boolean) => {
    if (!f || !test) return;
    fileRef.current = f;
    fpsFileRef.current = daApp ? null : fpsStandard(await fpsDalFile(f));
    if (daApp) setRallentatore(null);
    if (url) URL.revokeObjectURL(url);
    setUrl(URL.createObjectURL(f));
    setEsito(null); setErrore(''); setProgresso(0); setRilettura(false); setServeTocco(false); setSalvato('no');
    setFase('analisi');
  };

  // l'analisi parte quando il video è nel DOM
  useEffect(() => {
    if (fase !== 'analisi' || !url || !test) return;
    const v = videoRef.current;
    if (!v) return;
    annullaRef.current = { fermo: false };
    let vivo = true;
    const richiami = { progresso: (f: number) => vivo && setProgresso(f), serveTocco: (x: boolean) => vivo && setServeTocco(x), annulla: annullaRef.current };
    (async () => {
      try {
        const info: Record<string, unknown> = { lato: test.perLato ? lato : null };
        let e: Esito;
        if (test.salto) {
          const a = await analizzaSalto({ video: v, file: fileRef.current, fpsFile: fpsFileRef.current, rallentatore, test: test.salto, rilettura: (x) => vivo && setRilettura(x), ...richiami });
          if (!vivo) return;
          const fotogrammi = alTempoVero(a.tracciato.fotogrammi, a.fattore);
          const m = analizzaMovimento(fotogrammi, a.risultato);
          const pieghe = m.vista === 'lato' ? m.salti.map((x) => (x.ginocchio ? 180 - x.ginocchio.minimo : NaN)).filter(Number.isFinite) : [];
          info.fps = Math.round(a.tracciato.fps * a.fattore);
          info.vista = m.vista;
          e = esitoSalto(test, a.risultato, righeMovimento(m), { pesoKg, pieghe }, info);
          if (test.tempiFini && (info.fps as number) < 50) e.avvisi.push(`Il video ha ${info.fps} fotogrammi al secondo: i tempi a terra sono indicativi. Con la fotocamera a 60 o con il Rallentatore sono più precisi.`);
        } else {
          const tr = await leggiMovimentoLento({ video: v, fps: test.id === 'equilibrio' ? 10 : 15, ...richiami });
          if (!vivo) return;
          if (test.id === 'equilibrio') {
            const r = analizzaEquilibrio(tr.fotogrammi);
            const { avvisi, ...resto } = r;
            e = { valore: r.inizio == null ? null : Math.round(r.secondi), righe: righeEquilibrio(r), avvisi, dettaglio: { ...info, ...resto } };
          } else {
            const r = analizzaCaviglia(tr.fotogrammi);
            e = { valore: r.angolo == null ? null : Math.round(r.angolo), righe: righeCaviglia(r), avvisi: r.avvisi, dettaglio: { ...info, ripetizioni: r.ripetizioni } };
          }
        }
        setEsito(e);
        setFase('risultato');
      } catch (err) {
        if (!vivo || (err as Error)?.message === 'annullato') return;
        console.error('test dal video', err);
        setErrore(`Non sono riuscito ad analizzare il video. Riprova; se succede ancora, prova un video più corto. (${(err as Error)?.message || 'errore'})`);
        setFase('errore');
      }
    })();
    return () => { vivo = false; annullaRef.current.fermo = true; };
    // l'analisi riparte solo con un video nuovo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, url]);

  const salva = async () => {
    if (!test || !esito || esito.valore == null) return;
    setSalvato('salvo');
    const res = await authFetch('/api/training/test', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ test_id: idSalvataggio(test.id, test.perLato ? lato : null), valore: esito.valore, dettaglio: { ...esito.dettaglio, dalVideo: true } }),
    }).catch(() => null);
    if (res?.ok) { setSalvato('si'); carica(); } else setSalvato('errore');
  };

  // il risultato più recente per ogni test e lato
  const ultimo = useMemo(() => {
    const m = new Map<string, Riga>();
    for (const r of storico) if (!m.has(r.test_id)) m.set(r.test_id, r);
    return m;
  }, [storico]);
  const rigaUltimo = (t: TestVideo) => {
    const ids = t.perLato ? [idSalvataggio(t.id, 'dx'), idSalvataggio(t.id, 'sx')] : [idSalvataggio(t.id, null)];
    const v = ids.map((x) => ultimo.get(x));
    if (v.every((x) => !x)) return 'Mai fatto';
    if (!t.perLato) return `${valoreTesto(t, (v[0] as Riga).valore)} · ${data((v[0] as Riga).created_at)}`;
    return `D ${v[0] ? valoreTesto(t, v[0].valore) : '–'} · S ${v[1] ? valoreTesto(t, v[1].valore) : '–'}`;
  };

  if (fase === 'lista' || !test) {
    return (
      <main className="mx-auto max-w-md space-y-5 px-4 pb-tabbar-lg pt-6">
        <Testata indietro={{ href: '/allenamento/test', label: 'Test' }} sopra="Test" titolo="Test dal video"
          sotto="Il telefono guarda il movimento e misura. Il video resta sul telefono: si salvano solo i numeri." />
        <Elenco>
          {TEST_VIDEO.map((t) => (
            <RigaElenco key={t.id} onClick={() => scegli(t.id)} icona={<Video />} titolo={t.nome} valore={rigaUltimo(t)} />
          ))}
        </Elenco>
        <p className="text-caption text-muted">
          Per ora i numeri si guardano rispetto a te stesso, nel tempo e tra destra e sinistra. Non cambiano ancora il tuo
          programma.
        </p>
      </main>
    );
  }

  const idLato = idSalvataggio(test.id, test.perLato ? lato : null);
  const precedenti = storico.filter((r) => r.test_id === idLato && (test.id !== 'equilibrio' || (r.dettaglio as { dalVideo?: boolean } | null)?.dalVideo));
  const altroLato: Lato = lato === 'dx' ? 'sx' : 'dx';
  const dx = ultimo.get(idSalvataggio(test.id, 'dx')), sx = ultimo.get(idSalvataggio(test.id, 'sx'));

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 pb-tabbar-lg pt-6">
      <Testata indietro={{ onClick: () => { annullaRef.current.fermo = true; setFase('lista'); }, label: 'Test dal video' }}
        sopra="Test dal video" titolo={test.nome} sotto={test.cosa} />

      {(fase === 'test' || fase === 'errore') && (
        <>
          {test.perLato && (
            <div className="space-y-2">
              <p className="text-body-sm text-muted">Su che gamba</p>
              <div className="flex gap-2">
                <Chip selected={lato === 'dx'} onClick={() => setLato('dx')}>Destra</Chip>
                <Chip selected={lato === 'sx'} onClick={() => setLato('sx')}>Sinistra</Chip>
              </div>
            </div>
          )}
          <Card>
            <p className="text-body-sm font-semibold text-app">Il telefono</p>
            <SchemaTelefono vista={test.vista} distanza={test.distanza} />
            <p className="mt-2 text-body text-app">{test.telefono}</p>
          </Card>
          <Card>
            <p className="text-body-sm font-semibold text-app">Come si fa</p>
            <ol className="mt-2 space-y-2">
              {test.passi.map((p, i) => (
                <li key={i} className="flex gap-3 text-body text-app">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-caption font-bold text-forest-300">{i + 1}</span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          </Card>
          {fase === 'errore' && <Banner tone="danger" title="Analisi non riuscita">{errore}</Banner>}
          <RegistraVideo secondi={test.secondi} vista={test.vista} spazio={test.spazio} etichetta="Registra con l'app" onVideo={(f) => usaVideo(f, true)} />
          <label className="block">
            <input type="file" accept="video/*" className="sr-only" onChange={(e) => { usaVideo(e.target.files?.[0], false); e.target.value = ''; }} />
            <span className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-btn bg-surface-2 px-5 text-body font-semibold text-app">
              <Upload size={18} /> Scegli un video dalla galleria
            </span>
          </label>
          {test.tempiFini && (
            <div className="space-y-2">
              <p className="text-caption text-muted">Se dalla galleria scegli un video girato con il Rallentatore, dimmi quale:</p>
              <div className="flex flex-wrap gap-2">
                <Chip selected={rallentatore == null} onClick={() => setRallentatore(null)}>Normale</Chip>
                <Chip selected={rallentatore === 120} onClick={() => setRallentatore(120)}>Rallentatore 120</Chip>
                <Chip selected={rallentatore === 240} onClick={() => setRallentatore(240)}>Rallentatore 240</Chip>
              </div>
            </div>
          )}
          <Precedenti t={test} righe={precedenti} />
        </>
      )}

      {fase === 'analisi' && url && (
        <>
          <div className="overflow-hidden rounded-card bg-black">
            <video ref={videoRef} src={url} playsInline muted preload="auto" className="h-56 w-full object-contain opacity-60" />
          </div>
          <Card>
            <p className="text-body text-app">
              {rilettura ? `Rileggo i salti con più precisione… ${Math.round(progresso * 100)} %`
                : progresso === 0 ? 'Preparo l\'analisi…' : `Guardo il movimento… ${Math.round(progresso * 100)} %`}
            </p>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div className="h-full bg-forest-500 transition-[width]" style={{ width: `${Math.round(progresso * 100)}%` }} />
            </div>
            <p className="mt-2 text-caption text-muted">Tieni aperta questa pagina: se passi a un&apos;altra app l&apos;analisi si ferma e riprende quando torni.</p>
            {serveTocco && (
              <Button variant="primary" fullWidth className="mt-3" onClick={() => { videoRef.current?.play().catch(() => {}); }}>Tocca per continuare l&apos;analisi</Button>
            )}
            <Button variant="ghost" fullWidth onClick={() => { annullaRef.current.fermo = true; setFase('test'); }}>Annulla</Button>
          </Card>
        </>
      )}

      {fase === 'risultato' && esito && (
        <>
          {esito.avvisi.map((a) => <Banner key={a} tone="warn" title="Attenzione">{a}</Banner>)}
          <Card variant="accent">
            <p className="text-body-sm text-muted">{test.misura.nome}{test.perLato ? ` · ${latoTesto(lato)}` : ''}</p>
            <p className="font-display text-display font-bold tabular-nums text-app">{esito.valore == null ? '–' : valoreTesto(test, esito.valore)}</p>
            {esito.valore != null && <p className="text-body-sm text-muted">{test.misura.leggi}</p>}
            {esito.valore == null && <p className="text-body text-app">Non sono riuscito a misurarlo: guarda gli avvisi e rifallo.</p>}
            {precedenti[0] && esito.valore != null && (
              <p className="text-body-sm text-muted">L&apos;ultima volta: {valoreTesto(test, precedenti[0].valore)} ({data(precedenti[0].created_at)})</p>
            )}
          </Card>
          {esito.righe.length > 0 && (
            <Card>
              <ul className="space-y-2">{esito.righe.map((x) => <li key={x} className="text-body-sm text-app">{x}</li>)}</ul>
            </Card>
          )}
          {(esito.movimento?.length ?? 0) > 1 && (
            <details className="rounded-card bg-surface p-4">
              <summary className="min-h-[44px] cursor-pointer text-body font-semibold text-app">Il movimento, nel dettaglio</summary>
              <ul className="mt-2 space-y-2">{esito.movimento!.map((x) => <li key={x} className="text-body-sm text-muted">{x}</li>)}</ul>
              <p className="mt-2 text-caption text-muted">Per ora solo numeri: servono a confrontarti con te stesso nel tempo.</p>
            </details>
          )}
          {esito.valore != null && salvato !== 'si' && (
            <Button variant="primary" fullWidth loading={salvato === 'salvo'} icon={<Check size={18} />} onClick={salva}>Salva il risultato</Button>
          )}
          {salvato === 'errore' && <Banner tone="danger" title="Non salvato">Riprova tra poco.</Banner>}
          {salvato === 'si' && (
            <Banner tone="accent" title="Salvato">
              {test.perLato && !ultimo.get(idSalvataggio(test.id, altroLato)) ? `Ora fai la gamba ${latoTesto(altroLato)}.` : 'Lo trovi nello storico dei test.'}
            </Banner>
          )}
          {test.perLato && dx && sx && <Lati t={test} dx={dx.valore} sx={sx.valore} />}
          <div className="flex gap-2">
            {salvato === 'si' && test.perLato && !ultimo.get(idSalvataggio(test.id, altroLato))
              ? <Button variant="primary" fullWidth onClick={() => { setLato(altroLato); setFase('test'); }}>Gamba {latoTesto(altroLato)}</Button>
              : <Button variant="secondary" fullWidth icon={<RotateCcw size={18} />} onClick={() => setFase('test')}>Rifallo</Button>}
            <Button variant="ghost" fullWidth onClick={() => setFase('lista')}>Altri test</Button>
          </div>
        </>
      )}
    </main>
  );
}

/** Destra e sinistra, l'ultimo di ciascuna: la differenza sul lato migliore */
function Lati({ t, dx, sx }: { t: TestVideo; dx: number; sx: number }) {
  const migliore = t.misura.verso === 'max' ? Math.max(dx, sx) : Math.min(dx, sx);
  const diff = t.misura.verso === 'max' ? differenzaLati(dx, sx) : migliore > 0 ? Math.round((Math.abs(dx - sx) / migliore) * 100) : 0;
  const peggio = (t.misura.verso === 'max' ? dx < sx : dx > sx) ? 'destra' : 'sinistra';
  return (
    <Card>
      <p className="text-body-sm text-muted">Destra e sinistra (l&apos;ultimo di ciascuna)</p>
      <p className="mt-1 text-body text-app">Destra {valoreTesto(t, dx)} · sinistra {valoreTesto(t, sx)}</p>
      <p className="text-body-sm text-muted">{diff <= 10 ? 'Quasi uguali.' : `La ${peggio} è indietro del ${diff} %.`} Con un video per lato è un indizio: meglio rifarli un paio di volte.</p>
    </Card>
  );
}

/** I risultati di prima per questo test e lato */
function Precedenti({ t, righe }: { t: TestVideo; righe: Riga[] }) {
  if (!righe.length) return null;
  return (
    <Card>
      <p className="text-body-sm text-muted">Le volte prima</p>
      <ul className="mt-1 divide-y divide-divider">
        {righe.slice(0, 6).map((r) => (
          <li key={r.created_at} className="flex justify-between py-2 text-body text-app">
            <span>{data(r.created_at)}</span><span className="tabular-nums">{valoreTesto(t, r.valore)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Dove mettere il telefono: un disegno semplice, a terra, di lato o di fronte */
function SchemaTelefono({ vista, distanza }: { vista: 'lato' | 'fronte'; distanza: string }) {
  return (
    <svg viewBox="0 0 300 110" className="mt-2 w-full" role="img" aria-label={vista === 'lato' ? 'Il telefono a terra, di lato' : 'Il telefono a terra, di fronte'}>
      <line x1="10" x2="290" y1="98" y2="98" stroke="currentColor" className="text-divider" strokeWidth="2" />
      {/* il telefono, in piedi a terra */}
      <rect x="24" y="66" width="18" height="32" rx="3" fill="none" stroke="#6fa3d6" strokeWidth="3" />
      <circle cx="33" cy="72" r="2" fill="#6fa3d6" />
      <line x1="46" x2="150" y1="82" y2="82" stroke="currentColor" className="text-muted" strokeWidth="1.5" strokeDasharray="4 4" />
      <text x="98" y="76" textAnchor="middle" className="fill-current text-muted" fontSize="12">{distanza}</text>
      {vista === 'lato' ? (
        // di profilo: guarda verso destra
        <g stroke="#2dd17a" strokeWidth="4" strokeLinecap="round" fill="none">
          <circle cx="215" cy="22" r="9" />
          <line x1="215" y1="31" x2="215" y2="62" />
          <line x1="215" y1="40" x2="228" y2="54" />
          <line x1="215" y1="62" x2="222" y2="96" />
          <line x1="215" y1="62" x2="208" y2="96" />
          <line x1="222" y1="96" x2="232" y2="96" />
        </g>
      ) : (
        // di fronte: braccia e gambe aperte verso il telefono
        <g stroke="#2dd17a" strokeWidth="4" strokeLinecap="round" fill="none">
          <circle cx="215" cy="22" r="9" />
          <line x1="215" y1="31" x2="215" y2="62" />
          <line x1="215" y1="40" x2="201" y2="58" /><line x1="215" y1="40" x2="229" y2="58" />
          <line x1="215" y1="62" x2="205" y2="96" /><line x1="215" y1="62" x2="225" y2="96" />
        </g>
      )}
      <text x="215" y="12" textAnchor="middle" className="fill-current text-muted" fontSize="11">{vista === 'lato' ? 'di lato' : 'di fronte'}</text>
    </svg>
  );
}
