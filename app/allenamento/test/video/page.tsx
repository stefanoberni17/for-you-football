'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, RotateCcw, Upload, Video } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { authFetch } from '@/lib/authFetch';
import { useWakeLock } from '@/lib/useWakeLock';
import { alTempoVero, differenzaLati, type RisultatoTest } from '@/lib/analisiSalti';
import { analizzaCorsaVideo, analizzaSalto, fpsStandard, leggiMovimentoLento } from '@/lib/analisiVideoClient';
import { CONI_METRI, coniValidi, righeCorsa, type Cono } from '@/lib/corsaVideo';
import { fpsDalFile } from '@/lib/fpsDalFile';
import { analizzaMovimento, righeMovimento } from '@/lib/movimentoSalti';
import { analizzaEquilibrio, righeEquilibrio } from '@/lib/equilibrioVideo';
import { analizzaCaviglia, angoloDaPunti, ISTRUZIONI_CAVIGLIA, righeAutomatiche, righeCaviglia, type PuntiCaviglia } from '@/lib/cavigliaVideo';
import { elasticitaPogo, righePogo } from '@/lib/pogoVideo';
import { GRUPPI_TEST_VIDEO, idSalvataggio, inTestEsistente, latoTesto, TEST_VIDEO, testVideoById, valoreTesto, type IdTestVideo, type Lato, type TestVideo } from '@/lib/testVideo';
import { analizzaTenuta, righeTenuta } from '@/lib/tenuteVideo';
import RegistraVideo from '@/components/RegistraVideo';
import CronometroCorsa, { type CorsaFatta } from '@/components/CronometroCorsa';
import { valoreCorsa } from '@/lib/cronometroCorsa';
import ProgressoTestBox from '@/components/ProgressoTestBox';
import { fraseDopoIlTest, progressoTest } from '@/lib/testProgressi';
import { Banner, Button, Card, Chip, Elenco, RigaElenco, Testata, TitoloGruppo } from '@/components/ui';

/**
 * I test dal video nel Corpo (14/12, Ste: «andiamo avanti con tutto»). Si sceglie il test, si vede dove mettere il
 * telefono, si registra in app (con il controllo dell'inquadratura) o si sceglie un video, il telefono lo analizza e
 * si salvano i numeri. Il video resta sul telefono. Fuori da rombo, livelli e planner finché Ste non decide le soglie;
 * l'equilibrio a occhi chiusi va nel test che c'era già.
 */

type Fase = 'lista' | 'test' | 'coni' | 'punti' | 'analisi' | 'risultato' | 'errore';
interface Riga { test_id: string; valore: number; created_at: string; dettaglio?: Record<string, unknown> | null }
interface Esito { valore: number | null; righe: string[]; movimento?: string[]; avvisi: string[]; dettaglio: Record<string, unknown>;
  /** la caviglia: il fotogramma misurato con i punti, da guardare e, se serve, sistemare */
  fotogramma?: { t: number; punti: PuntiCaviglia };
  /** la corsa: la velocità nel tempo, per il grafico */
  curva?: { t: number; v: number }[] }

const puntiInOrdine = (p: PuntiCaviglia) => [p.caviglia, p.ginocchio];
/** la tibia, da caviglia a ginocchio; il pavimento è l'orizzontale dell'immagine che passa per la caviglia */
const LINEE_CAVIGLIA: [number, number][] = [[0, 1]];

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

/** Il tempo sui 20 m di una corsa di accelerazione con la linea dei 20, o null */
function venti(t: TestVideo, e: Esito): number | null {
  if (t.id !== 'accelerazione') return null;
  const p = (e.dettaglio as { passaggi?: { m: number; t: number }[] }).passaggi?.find((x) => x.m === 20);
  return p && Number.isFinite(p.t) && p.t > 0 ? r2(p.t) : null;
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
  // I test di velocità vicino alla partita (21/12): il motivo del lucchetto di oggi, per test
  const [velocitaOggi, setVelocitaOggi] = useState<Record<string, string | null>>({});
  const [pesoKg, setPesoKg] = useState<number | null>(null);
  const [sesso, setSesso] = useState<'M' | 'F' | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [progresso, setProgresso] = useState(0);
  const [rilettura, setRilettura] = useState(false);
  const [serveTocco, setServeTocco] = useState(false);
  const [errore, setErrore] = useState('');
  const [esito, setEsito] = useState<Esito | null>(null);
  const [coni, setConi] = useState<Cono[]>([]);
  const [salvato, setSalvato] = useState<'no' | 'salvo' | 'si' | 'errore'>('no');
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<Blob | null>(null);
  const fpsFileRef = useRef<number | null>(null);
  const annullaRef = useRef({ fermo: false });
  const test = id ? testVideoById(id) ?? null : null;
  const bloccoCorsa = test?.corsa ? velocitaOggi[idSalvataggio(test.id, null)] ?? null : null;

  useWakeLock(fase === 'analisi');

  const carica = useCallback(async () => {
    const res = await authFetch('/api/training/test?video=1');
    if (res.ok) { const d = await res.json(); setStorico((d.risultati ?? []) as Riga[]); setVelocitaOggi(d.velocitaOggi ?? {}); }
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.push('/login'); return; }
      carica();
      const { data: p } = await supabase.from('profiles').select('training_peso_kg, sesso').eq('user_id', session.user.id).maybeSingle();
      if (p?.training_peso_kg != null) setPesoKg(Number(p.training_peso_kg));
      if (p?.sesso === 'M' || p?.sesso === 'F') setSesso(p.sesso); // le soglie delle ragazze
    })();
    const q = params.get('test');
    const tq = q ? testVideoById(q) : undefined;
    // i 20 m si fanno con l'accelerazione
    if (tq) { setId(tq.nascosto ? 'accelerazione' : tq.id); setFase('test'); }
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
    // la corsa: prima si toccano i cinesini sul fotogramma
    setFase(test.corsa ? 'coni' : 'analisi');
  };

  // il cronometro dal vivo (20/12): la corsa scelta diventa il risultato, come quella dal video
  const usaCronometro = ({ risultato: r, metri, fps, obiettivo, corse }: CorsaFatta) => {
    setEsito({ valore: valoreCorsa(r), righe: righeCorsa(r), avvisi: r.avvisi, curva: r.curva, dettaglio: {
      modo: 'cronometro', linee: metri, fps, obiettivo, corse,
      passaggi: r.passaggi.map((p) => ({ m: p.m, t: r2(p.t) })), tempo: r.tempo == null ? null : r2(r.tempo),
      velocitaMax: r.velocitaMax == null ? null : r2(r.velocitaMax),
      partenza: r.partenza && { vmax: r2(r.partenza.vmax), tau: r2(r.partenza.tau), scarto: r2(r.partenza.scarto) },
      profilo: r.profilo && { vmax: r2(r.profilo.vmax), tau: r2(r.profilo.tau), forzaKg: r2(r.profilo.forzaKg), potenzaKg: r2(r.profilo.potenzaKg) },
    } });
    setSalvato('no'); setFase('risultato'); window.scrollTo(0, 0);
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
        if (test.corsa) {
          const l = ultimo.get(idSalvataggio('lanciata', null));
          const a = await analizzaCorsaVideo({ video: v, file: fileRef.current, fpsFile: fpsFileRef.current, rallentatore, tipo: test.corsa, coni, vLanciata: l ? l.valore / 3.6 : null, rilettura: (x) => vivo && setRilettura(x), ...richiami });
          if (!vivo) return;
          const r = a.risultato;
          const valore = test.corsa === 'accelerazione' ? (r.tempo == null ? null : r2(r.tempo)) : (r.velocitaMedia == null ? null : Math.round(r.velocitaMedia * 36) / 10);
          e = { valore, righe: righeCorsa(r), avvisi: r.avvisi, curva: r.curva, dettaglio: {
            ...info, fps: Math.round(r.fps), passaggi: r.passaggi.map((p) => ({ m: p.m, t: r2(p.t) })), velocitaMax: r.velocitaMax == null ? null : r2(r.velocitaMax),
            partenza: r.partenza && { vmax: r2(r.partenza.vmax), tau: r2(r.partenza.tau), scarto: r2(r.partenza.scarto) },
            profilo: r.profilo && { vmax: r2(r.profilo.vmax), tau: r2(r.profilo.tau), forzaKg: r2(r.profilo.forzaKg), potenzaKg: r2(r.profilo.potenzaKg) },
            coni: coni.map((c) => ({ x: Math.round(c.x), y: Math.round(c.y), m: c.m })), tratto: a.tratto.map(r2), lettura: a.modo,
          } };
        } else if (test.salto) {
          const a = await analizzaSalto({ video: v, file: fileRef.current, fpsFile: fpsFileRef.current, rallentatore, test: test.salto, rilettura: (x) => vivo && setRilettura(x), ...richiami });
          if (!vivo) return;
          const fotogrammi = alTempoVero(a.tracciato.fotogrammi, a.fattore);
          const m = analizzaMovimento(fotogrammi, a.risultato);
          // il primo saltello parte da fermo, con un piegamento: non è un contatto del pogo
          const pieghe = m.vista === 'lato' ? m.salti.filter((x) => x.conArrivo).map((x) => (x.ginocchio ? 180 - x.ginocchio.minimo : NaN)).filter(Number.isFinite) : [];
          info.fps = Math.round(a.tracciato.fps * a.fattore);
          info.vista = m.vista;
          e = esitoSalto(test, a.risultato, righeMovimento(m), { pesoKg, pieghe }, info);
          if (test.tempiFini && (info.fps as number) < 50) e.avvisi.push(`Il video ha ${info.fps} fotogrammi al secondo: i tempi a terra sono indicativi. Con la fotocamera a 60 o con il Rallentatore sono più precisi.`);
        } else {
          // le tenute durano minuti: 6 letture al secondo bastano per i secondi e la forma; la caviglia 10, come l'equilibrio
          const tr = await leggiMovimentoLento({ video: v, fps: test.tenuta ? 6 : 10, preciso: test.id === 'caviglia', ...richiami });
          if (!vivo) return;
          if (test.id === 'caviglia') {
            const r = analizzaCaviglia(tr.fotogrammi, { larghezza: tr.larghezza, altezza: tr.altezza });
            e = { valore: r.angolo == null ? null : Math.round(r.angolo), righe: righeAutomatiche(r), avvisi: r.avvisi,
              fotogramma: r.migliore ? { t: r.migliore.t, punti: r.migliore.punti } : undefined, dettaglio: {
                ...info, metodo: 'automatico', angolo: r.angolo, gamba: r.gamba,
                momenti: r.momenti.map((m) => ({ da: r2(m.da), a: r2(m.a), angolo: m.angolo })),
                t: r.migliore ? r2(r.migliore.t) : null,
              } };
          } else if (test.tenuta) {
            const r = analizzaTenuta(test.tenuta, tr.fotogrammi);
            e = { valore: r.inizio == null ? null : Math.round(r.secondi), righe: righeTenuta(r), avvisi: r.avvisi, dettaglio: {
              ...info, inizio: r.inizio == null ? null : r2(r.inizio), ceduta: r.ceduta, motivo: r.motivo,
              partenza: r.partenza == null ? null : Math.round(r.partenza), fine: r.fine == null ? null : Math.round(r.fine),
            } };
          } else {
            const r = analizzaEquilibrio(tr.fotogrammi);
            const { avvisi, ...resto } = r;
            e = { valore: r.inizio == null ? null : Math.round(r.secondi), righe: righeEquilibrio(r), avvisi, dettaglio: { ...info, ...resto } };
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
    // i 20 m della stessa corsa, a parte (22/12: tra i test principali)
    const t20 = venti(test, esito);
    if (res?.ok && t20 != null) {
      await authFetch('/api/training/test', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test_id: idSalvataggio('sprint_20', null), valore: t20, dettaglio: { ...esito.dettaglio, dalVideo: true, daTest: 'accelerazione' } }),
      }).catch(() => null);
    }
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
        {GRUPPI_TEST_VIDEO.map((g) => (
          <section key={g} className="space-y-2">
            <TitoloGruppo>{g}</TitoloGruppo>
            <Elenco>
              {TEST_VIDEO.filter((t) => t.gruppo === g && !t.nascosto).map((t) => (
                <RigaElenco key={t.id} onClick={() => scegli(t.id)} icona={<Video />} titolo={t.nome} valore={rigaUltimo(t)} />
              ))}
            </Elenco>
          </section>
        ))}
        <p className="text-caption text-muted">
          I livelli vengono dagli studi sui calciatori. Dal video la misura cambia un po&apos; con il telefono, la luce e
          l&apos;inquadratura: conta come vai nel tempo, girandolo sempre allo stesso modo. Questi numeri non cambiano ancora il
          tuo programma, tranne equilibrio e tenute: vanno nei test che c&apos;erano già, come se li avessi fatti con il cronometro.
        </p>
      </main>
    );
  }

  const idLato = idSalvataggio(test.id, test.perLato ? lato : null);
  const precedenti = storico.filter((r) => r.test_id === idLato && (!inTestEsistente(test.id) || (r.dettaglio as { dalVideo?: boolean } | null)?.dalVideo));
  const altroLato: Lato = lato === 'dx' ? 'sx' : 'dx';
  // Livello (dove il test ce l'ha), record e miglioramento (17/12)
  const livelloTest = progressoTest(idLato, storico, { pesoCorporeo: pesoKg, sesso });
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
            {test.corsa ? <SchemaCorsa distanza={test.distanza} lanciata={test.corsa === 'lanciata'} /> : <SchemaTelefono vista={test.vista} distanza={test.distanza} sdraiato={test.tenuta === 'plank'} />}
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
          {bloccoCorsa && <Banner tone="warn" title="Oggi niente test di velocità">{bloccoCorsa[0].toUpperCase() + bloccoCorsa.slice(1)}. Se hai un video girato un altro giorno, puoi sceglierlo dalla galleria.</Banner>}
          {/* la registrazione dell'app c'è sempre tranne che per la corsa (orizzontale, 0,5×, 60 o Rallentatore: serve la
              fotocamera del telefono); la guida a voce dove serve il corpo intero, non per le tenute, che si girano anche in
              orizzontale, e non per la caviglia, che si può girare da vicino (15/12, Ste: «perché non mi dà più registra con app?») */}
          {!test.corsa && (
            <RegistraVideo secondi={test.secondi} vista={test.fotocamera || test.id === 'caviglia' ? undefined : test.vista} spazio={test.spazio}
              istruzioni={test.id === 'caviglia' ? 'Telefono fermo, a terra di lato: dentro il piede e il ginocchio della gamba davanti.' : test.tenuta ? 'Telefono fermo e appoggiato, di lato, anche in orizzontale: tutto il corpo dentro, dalla testa ai piedi.' : undefined}
              etichetta="Registra con l'app" onVideo={(f) => usaVideo(f, true)} />
          )}
          {/* la corsa (20/12): il cronometro dal vivo, come l'app del video di Ste; il video resta come seconda strada */}
          {test.corsa && !bloccoCorsa && (
            <CronometroCorsa tipo={test.corsa} onUsa={usaCronometro}
              vLanciata={(() => { const l = ultimo.get(idSalvataggio('lanciata', null)); return l ? l.valore / 3.6 : null; })()} />
          )}
          {test.corsa && !bloccoCorsa && <p className="text-caption text-muted">Oppure gira un video e lo analizzo dopo: tocchi i tre cinesini sul fotogramma.</p>}
          {test.fotocamera && !bloccoCorsa && (
            <label className="block">
              <input type="file" accept="video/*" capture="environment" className="sr-only" onChange={(e) => { usaVideo(e.target.files?.[0], false); e.target.value = ''; }} />
              <span className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-btn bg-surface-2 px-5 text-body font-semibold text-app">
                <Video size={18} /> {test.corsa ? 'Registra un video' : 'Oppure con la fotocamera del telefono'}
              </span>
            </label>
          )}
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
          {livelloTest && <ProgressoTestBox p={livelloTest} unita={test.misura.unita} />}
          <Precedenti t={test} righe={precedenti} />
        </>
      )}

      {fase === 'coni' && url && (
        <PuntiSulFotogramma url={url} istruzioni={['Tocca la base del cinesino della partenza (0 m).', 'Tocca la base del cinesino dei 5 m.', 'Tocca la base del cinesino dei 10 m.']}
          etichette={CONI_METRI.map((m) => `${m} m`)} spiegazione="In ordine: partenza, 5 m, 10 m. Se in questo fotogramma non si vedono bene, sposta il cursore."
          valida={(p, W) => (coniValidi(p.map((q, i) => ({ ...q, m: CONI_METRI[i] })), W) ? null : 'I tre punti non sono in fila: ricomincia.')}
          bottone="Analizza la corsa" onAnnulla={() => setFase('test')}
          onFatto={(p) => { setConi(p.map((q, i) => ({ ...q, m: CONI_METRI[i] }))); setFase('analisi'); }} />
      )}

      {fase === 'punti' && url && esito?.fotogramma && (
        // la caviglia: il riconoscimento ha messo i punti, il ragazzo li sistema se sono sbagliati e l'angolo si rifà
        <PuntiSulFotogramma url={url} istruzioni={ISTRUZIONI_CAVIGLIA} etichette={['caviglia', 'ginocchio']} linee={LINEE_CAVIGLIA} assi={0}
          iniziali={{ t: esito.fotogramma.t, punti: puntiInOrdine(esito.fotogramma.punti) }}
          spiegazione="Trascina i punti: mentre li sposti vedi l'ingrandimento. La linea tratteggiata è il pavimento. Se serve, sposta il cursore sul momento con il ginocchio al muro e il tallone giù."
          valida={(p) => (angoloDaPunti(p[0], p[1]) ? null : 'I punti non tornano: il ginocchio deve stare sopra la caviglia.')}
          bottone="Misura di nuovo" onAnnulla={() => setFase('risultato')}
          onFatto={(p, t) => {
            const m = angoloDaPunti(p[0], p[1]);
            if (!m) return;
            setEsito({ valore: Math.round(m.angolo), righe: righeCaviglia(m), avvisi: [],
              fotogramma: { t, punti: { caviglia: p[0], ginocchio: p[1] } }, dettaglio: {
                lato: test.perLato ? lato : null, t: r2(t), metodo: 'corretto a mano', angolo: Math.round(m.angolo * 10) / 10,
                automatico: esito.dettaglio.angolo ?? null, punti: p.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) })),
              } });
            setSalvato('no'); setFase('risultato');
          }} />
      )}

      {fase === 'analisi' && url && (
        <>
          <div className="overflow-hidden rounded-card bg-black">
            <video ref={videoRef} src={url} playsInline muted preload="auto" className="h-56 w-full object-contain opacity-60" />
          </div>
          <Card>
            <p className="text-body text-app">
              {rilettura ? `Rileggo ${test.corsa ? 'la corsa' : 'i salti'} con più precisione… ${Math.round(progresso * 100)} %`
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
          {esito.fotogramma && url && (
            <Card>
              <p className="text-body-sm text-muted">Il momento misurato: la linea piena è la tibia, quella tratteggiata il pavimento</p>
              <div className="mt-2"><FotogrammaConPunti url={url} t={esito.fotogramma.t} punti={puntiInOrdine(esito.fotogramma.punti)} /></div>
              <Button variant="secondary" fullWidth className="mt-3" onClick={() => setFase('punti')}>I punti non sono giusti? Sistemali</Button>
            </Card>
          )}
          {esito.righe.length > 0 && (
            <Card>
              <ul className="space-y-2">{esito.righe.map((x) => <li key={x} className="text-body-sm text-app">{x}</li>)}</ul>
            </Card>
          )}
          {(esito.curva?.length ?? 0) > 5 && <CurvaVelocita punti={esito.curva!} />}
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
              {livelloTest ? `${fraseDopoIlTest(livelloTest, test.misura.unita)} ` : ''}{venti(test, esito) != null ? `Salvato anche il tempo sui 20 metri: ${valoreTesto(testVideoById('sprint_20')!, venti(test, esito)!)}. ` : ''}{test.perLato && !ultimo.get(idSalvataggio(test.id, altroLato)) ? `Ora fai la gamba ${latoTesto(altroLato)}.` : 'Lo trovi nello storico dei test.'}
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

/** La velocità nella corsa: come sale dalla partenza e dove arriva (20/12, come l'app del video di Ste) */
function CurvaVelocita({ punti }: { punti: { t: number; v: number }[] }) {
  const W = 300, H = 120, tMax = Math.max(...punti.map((p) => p.t)), vMax = Math.max(...punti.map((p) => p.v));
  if (!(tMax > 0) || !(vMax > 0)) return null;
  const top = vMax * 1.15;
  const x = (t: number) => 28 + (t / tMax) * (W - 36);
  const y = (v: number) => H - 18 - (v / top) * (H - 28);
  const picco = punti.reduce((a, b) => (b.v > a.v ? b : a));
  const linea = punti.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  return (
    <Card>
      <p className="text-body-sm text-muted">La tua velocità nella corsa</p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="La velocità nel tempo">
        <line x1="28" x2={W - 8} y1={H - 18} y2={H - 18} stroke="currentColor" className="text-divider" />
        <text x={x(picco.t)} y={y(picco.v) - 8} textAnchor="end" className="fill-current text-muted" fontSize="10">{(picco.v * 3.6).toFixed(0)} km/h</text>
        <text x={W - 8} y={H - 4} textAnchor="end" className="fill-current text-muted" fontSize="10">{tMax.toFixed(1).replace('.', ',')} s</text>
        <text x="28" y={H - 4} className="fill-current text-muted" fontSize="10">0</text>
        <polyline points={linea} fill="none" stroke="#6fa3d6" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx={x(picco.t)} cy={y(picco.v)} r="4" fill="#6fa3d6" />
      </svg>
      <p className="text-body-sm text-app">Punta: {(picco.v * 3.6).toLocaleString('it-IT', { maximumFractionDigits: 1 })} km/h, dopo {picco.t.toLocaleString('it-IT', { maximumFractionDigits: 1 })} s</p>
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
function SchemaTelefono({ vista, distanza, sdraiato = false }: { vista: 'lato' | 'fronte'; distanza: string; sdraiato?: boolean }) {
  return (
    <svg viewBox="0 0 300 110" className="mt-2 w-full" role="img" aria-label={vista === 'lato' ? 'Il telefono a terra, di lato' : 'Il telefono a terra, di fronte'}>
      <line x1="10" x2="290" y1="98" y2="98" stroke="currentColor" className="text-divider" strokeWidth="2" />
      {/* il telefono, in piedi a terra */}
      {sdraiato ? (
        // in orizzontale
        <><rect x="14" y="80" width="32" height="18" rx="3" fill="none" stroke="#6fa3d6" strokeWidth="3" /><circle cx="20" cy="89" r="2" fill="#6fa3d6" /></>
      ) : (
        <><rect x="24" y="66" width="18" height="32" rx="3" fill="none" stroke="#6fa3d6" strokeWidth="3" /><circle cx="33" cy="72" r="2" fill="#6fa3d6" /></>
      )}
      <line x1="46" x2="150" y1="82" y2="82" stroke="currentColor" className="text-muted" strokeWidth="1.5" strokeDasharray="4 4" />
      <text x="98" y="76" textAnchor="middle" className="fill-current text-muted" fontSize="12">{distanza}</text>
      {sdraiato ? (
        // in plank, di profilo: avambracci a terra, corpo in linea
        <g stroke="#2dd17a" strokeWidth="4" strokeLinecap="round" fill="none">
          <circle cx="178" cy="72" r="8" />
          <line x1="186" y1="76" x2="270" y2="90" />
          <line x1="190" y1="78" x2="190" y2="96" /><line x1="190" y1="96" x2="172" y2="96" />
          <line x1="270" y1="90" x2="282" y2="96" />
        </g>
      ) : vista === 'lato' ? (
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
      <text x="215" y={sdraiato ? 60 : 12} textAnchor="middle" className="fill-current text-muted" fontSize="11">{vista === 'lato' ? 'di lato' : 'di fronte'}</text>
    </svg>
  );
}

type Xy = { x: number; y: number };

/** Il video in un riquadro con i punti sopra, nelle coordinate del video (il video è contenuto, con le bande) */
function useRiquadroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [dim, setDim] = useState<{ W: number; H: number; durata: number } | null>(null);
  const [schermo, setSchermo] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setSchermo({ w: v.clientWidth, h: v.clientHeight }));
    ro.observe(v);
    return () => ro.disconnect();
  }, []);
  const scala = (w: number, h: number) => {
    if (!dim) return null;
    const k = Math.min(w / dim.W, h / dim.H);
    return { k, ox: (w - dim.W * k) / 2, oy: (h - dim.H * k) / 2 };
  };
  const b = schermo ? scala(schermo.w, schermo.h) : null;
  const aSchermo = (q: Xy) => ({ x: (b?.ox ?? 0) + q.x * (b?.k ?? 1), y: (b?.oy ?? 0) + q.y * (b?.k ?? 1) });
  /** dal tocco alle coordinate del video, null fuori dall'immagine */
  const daTocco = (e: React.PointerEvent<HTMLElement>): Xy | null => {
    const r = (ref.current ?? e.currentTarget).getBoundingClientRect();
    const s = scala(r.width, r.height);
    if (!s || !dim) return null;
    const x = (e.clientX - r.left - s.ox) / s.k, y = (e.clientY - r.top - s.oy) / s.k;
    return x < 0 || y < 0 || x > dim.W || y > dim.H ? null : { x, y };
  };
  return { ref, dim, setDim, schermo, b, aSchermo, daTocco };
}

function PuntiSopra({ punti, etichette, linee, schermo, aSchermo, assi }: {
  punti: Xy[]; etichette?: string[]; linee: [number, number][]; schermo: { w: number; h: number }; aSchermo: (q: Xy) => Xy;
  /** il punto da cui passa il pavimento (l'orizzontale, tratteggiata): la caviglia */
  assi?: number;
}) {
  const base = assi != null && punti[assi] ? aSchermo(punti[assi]) : null;
  return (
    <>
      <svg className="pointer-events-none absolute inset-0" width={schermo.w} height={schermo.h}>
        {base && <line x1={0} y1={base.y} x2={schermo.w} y2={base.y} stroke="#ffffff" strokeOpacity="0.8" strokeWidth="2" strokeDasharray="8 6" />}
        {linee.filter(([a, c]) => punti[a] && punti[c]).map(([a, c]) => (
          <line key={`${a}-${c}`} x1={aSchermo(punti[a]).x} y1={aSchermo(punti[a]).y} x2={aSchermo(punti[c]).x} y2={aSchermo(punti[c]).y} stroke="#6fa3d6" strokeWidth="3" />
        ))}
      </svg>
      {punti.map((q, i) => (
        <span key={i} className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          style={{ left: aSchermo(q).x, top: aSchermo(q).y }}>
          <span className="relative h-7 w-7 rounded-full border-2 border-white bg-white/10 shadow-e1">
            <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
          </span>
          {etichette?.[i] && <span className="mt-1 rounded bg-black/70 px-1 text-caption font-bold text-white">{etichette[i]}</span>}
        </span>
      ))}
    </>
  );
}

/** Il fotogramma misurato, fermo, con i punti e le linee: per guardare cosa ha visto l'analisi */
function FotogrammaConPunti({ url, t, punti }: { url: string; t: number; punti: Xy[] }) {
  const { ref, setDim, schermo, b, aSchermo } = useRiquadroVideo();
  return (
    <div className="relative overflow-hidden rounded-card bg-black">
      <video ref={ref} src={url} playsInline muted preload="auto" className="block max-h-[50vh] w-full object-contain"
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          setDim({ W: v.videoWidth, H: v.videoHeight, durata: v.duration });
          v.play().then(() => { v.pause(); v.currentTime = t; }).catch(() => { v.currentTime = t; });
        }} />
      {b && schermo && <PuntiSopra punti={punti} linee={LINEE_CAVIGLIA} assi={0} schermo={schermo} aSchermo={aSchermo} />}
    </div>
  );
}

/** I punti su un fotogramma (i cinesini della corsa, i punti della caviglia): il cursore sceglie il fotogramma, i
 *  tocchi mettono i punti in ordine e un punto già messo si trascina. Con `iniziali` si parte dai punti trovati
 *  dall'analisi, da sistemare. Le coordinate tornano in pixel del video */
function PuntiSulFotogramma({ url, istruzioni, etichette, spiegazione, linee = [], assi, iniziali, valida, bottone, onFatto, onAnnulla }: {
  url: string; istruzioni: readonly string[]; etichette: string[]; spiegazione: string; linee?: [number, number][]; assi?: number;
  iniziali?: { t: number; punti: Xy[] };
  /** null = va bene, altrimenti cosa non torna */
  valida: (punti: Xy[], larghezza: number) => string | null;
  bottone: string; onFatto: (punti: Xy[], t: number) => void; onAnnulla: () => void;
}) {
  const { ref, dim, setDim, schermo, b, aSchermo, daTocco } = useRiquadroVideo();
  const riquadro = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(iniziali?.t ?? 0);
  const [punti, setPunti] = useState<Xy[]>(iniziali?.punti ?? []);
  const trascino = useRef<number | null>(null);
  // la lente: il fotogramma ingrandito attorno al punto che si sta spostando, sopra il dito che lo copre
  const lente = useRef<HTMLCanvasElement>(null);
  const [lentePos, setLentePos] = useState<{ x: number; y: number } | null>(null);
  const LENTE = 120, ZOOM = 3;
  const disegnaLente = (q: Xy) => {
    const c = lente.current, v = ref.current;
    if (!c || !v || !b) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const r = LENTE / 2 / (ZOOM * b.k); // mezzo lato in pixel del video
    ctx.clearRect(0, 0, LENTE, LENTE);
    try { ctx.drawImage(v, q.x - r, q.y - r, 2 * r, 2 * r, 0, 0, LENTE, LENTE); } catch { /* fotogramma non pronto */ }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(LENTE / 2, LENTE / 2 - 14); ctx.lineTo(LENTE / 2, LENTE / 2 + 14); ctx.moveTo(LENTE / 2 - 14, LENTE / 2); ctx.lineTo(LENTE / 2 + 14, LENTE / 2); ctx.stroke();
  };
  const giu = (e: React.PointerEvent<HTMLDivElement>) => {
    const q = daTocco(e);
    if (!q || !b) return;
    // un punto vicino al dito (44 px sullo schermo) si trascina; se sono già tutti messi, il più vicino
    let vicino = -1, d = 44 / b.k;
    punti.forEach((p, i) => { const x = Math.hypot(p.x - q.x, p.y - q.y); if (x < d) { d = x; vicino = i; } });
    if (vicino < 0 && punti.length === istruzioni.length) {
      d = Infinity;
      punti.forEach((p, i) => { const x = Math.hypot(p.x - q.x, p.y - q.y); if (x < d) { d = x; vicino = i; } });
    }
    if (vicino >= 0) {
      trascino.current = vicino;
      e.currentTarget.setPointerCapture(e.pointerId);
      setLentePos(aSchermo(punti[vicino]));
      requestAnimationFrame(() => disegnaLente(punti[vicino]));
      return;
    }
    setPunti([...punti, q]);
  };
  // il punto si sposta di quanto si sposta il dito (non salta sotto il dito, così si vede dove va)
  const ultimo = useRef<Xy | null>(null);
  const muovi = (e: React.PointerEvent<HTMLDivElement>) => {
    if (trascino.current == null || !b) return;
    const q = daTocco(e);
    if (!q) return;
    const prima = ultimo.current ?? q;
    ultimo.current = q;
    const i = trascino.current;
    const nuovo = { x: punti[i].x + (q.x - prima.x), y: punti[i].y + (q.y - prima.y) };
    setPunti((v) => v.map((p, k) => (k === i ? nuovo : p)));
    setLentePos(aSchermo(nuovo));
    disegnaLente(nuovo);
  };
  const su = () => { trascino.current = null; ultimo.current = null; setLentePos(null); };
  const pronti = punti.length === istruzioni.length;
  const errore = pronti && dim ? valida(punti, dim.W) : null;
  return (
    <>
      <Card>
        <p className="text-body text-app">{pronti ? (errore ?? (iniziali ? 'Trascina i punti al posto giusto, poi misura di nuovo.' : 'Fatto. Se i punti sono al posto giusto, vai avanti.')) : istruzioni[punti.length]}</p>
        <p className="mt-1 text-caption text-muted">{spiegazione}</p>
      </Card>
      <div ref={riquadro} className="relative touch-none select-none overflow-hidden rounded-card bg-black"
        onPointerDown={giu} onPointerMove={muovi} onPointerUp={su} onPointerCancel={su}>
        <video ref={ref} src={url} playsInline muted preload="auto" className="pointer-events-none block max-h-[55vh] w-full object-contain"
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setDim({ W: v.videoWidth, H: v.videoHeight, durata: v.duration });
            // il fotogramma tutto sopra la barra in basso: i piedi stanno in fondo
            riquadro.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
            const t0 = iniziali?.t ?? 0.1;
            // iPhone mostra il fotogramma solo dopo un play
            v.play().then(() => { v.pause(); v.currentTime = t0; }).catch(() => { v.currentTime = t0; });
          }} />
        {b && schermo && <PuntiSopra punti={punti} etichette={etichette} linee={linee} assi={assi} schermo={schermo} aSchermo={aSchermo} />}
        <canvas ref={lente} width={LENTE} height={LENTE}
          className={`pointer-events-none absolute rounded-full border-2 border-white shadow-e3 ${lentePos ? '' : 'hidden'}`}
          style={lentePos ? { left: Math.max(4, Math.min((schermo?.w ?? 0) - LENTE - 4, lentePos.x - LENTE / 2)), top: lentePos.y - LENTE - 36 < 4 ? lentePos.y + 36 : lentePos.y - LENTE - 36 } : undefined} />
      </div>
      {dim && (
        <input type="range" min={0} max={dim.durata || 0} step={1 / 30} value={t} aria-label="Fotogramma"
          className="w-full" onChange={(e) => { const x = Number(e.target.value); setT(x); if (ref.current) ref.current.currentTime = x; }} />
      )}
      <Button variant="primary" fullWidth disabled={!pronti || !!errore} onClick={() => onFatto(punti, t)}>{bottone}</Button>
      <div className="flex gap-2">
        <Button variant="secondary" fullWidth icon={<RotateCcw size={18} />} disabled={!punti.length} onClick={() => setPunti(iniziali && punti.length === istruzioni.length ? [] : punti.slice(0, -1))}>
          {iniziali && punti.length === istruzioni.length ? 'Rimetti tutti i punti' : 'Togli l\'ultimo'}
        </Button>
        <Button variant="ghost" fullWidth onClick={onAnnulla}>Annulla</Button>
      </div>
    </>
  );
}

/** La corsa vista dall'alto: tre cinesini in fila, il telefono davanti a quello dei 5 m */
function SchemaCorsa({ distanza, lanciata }: { distanza: string; lanciata: boolean }) {
  // da fermo: 0, 5, 10 e 20 m, il telefono davanti ai 10 (20/12, il cronometro dal vivo)
  const coni = lanciata ? [{ x: 90, m: '0' }, { x: 160, m: '5' }, { x: 230, m: '10 m' }] : [{ x: 40, m: '0' }, { x: 95, m: '5' }, { x: 150, m: '10' }, { x: 260, m: '20 m' }];
  const tel = lanciata ? 160 : 150;
  return (
    <svg viewBox="0 0 300 120" className="mt-2 w-full" role="img" aria-label={lanciata ? 'Il telefono di lato, davanti al cinesino dei 5 metri' : 'Il telefono di lato, davanti al cinesino dei 10 metri'}>
      <line x1="10" x2="290" y1="30" y2="30" stroke="currentColor" className="text-divider" strokeWidth="2" />
      {lanciata && <text x="14" y="22" className="fill-current text-muted" fontSize="11">rincorsa 20 m</text>}
      {/* la freccia della corsa */}
      <line x1={lanciata ? 14 : 30} x2="282" y1="30" y2="30" stroke="#2dd17a" strokeWidth="3" />
      <path d="M282 30 l-8 -5 v10 z" fill="#2dd17a" />
      {coni.map((c) => (
        <g key={c.m}>
          <ellipse cx={c.x} cy="30" rx="7" ry="4" fill="#f59e0b" />
          <text x={c.x} y="50" textAnchor="middle" className="fill-current text-muted" fontSize="11">{c.m}</text>
        </g>
      ))}
      {/* il telefono, in orizzontale */}
      <rect x={tel - 15} y="92" width="30" height="16" rx="3" fill="none" stroke="#6fa3d6" strokeWidth="3" />
      <line x1={tel} x2={tel} y1="88" y2="56" stroke="currentColor" className="text-muted" strokeWidth="1.5" strokeDasharray="4 4" />
      <text x={tel + 8} y="76" className="fill-current text-muted" fontSize="12">{distanza}</text>
    </svg>
  );
}
