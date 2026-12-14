'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Circle, Copy, RotateCcw, Square, Upload } from 'lucide-react';
import { alTempoVero, analizzaTest, trattiDaRileggere, type Fotogramma, unisciFotogrammi, avvisoRallentatore, fattoreRallentatore, letturaLati, segnali, stimaRallentamento, type RisultatoTest, type TestSalto } from '@/lib/analisiSalti';
import type { VideoTracciato } from '@/lib/tracciamentoVideo';
import { fpsDalFile } from '@/lib/fpsDalFile';
import { analizzaMovimento, righeMovimento } from '@/lib/movimentoSalti';
import { Banner, Button, Card, Chip, Testata } from '@/components/ui';

/**
 * Pagina di PROVA dei test dal video (13/12, Ste: «prova a fare un'interfaccia di prova con i test e il tracciamento»;
 * «dobbiamo fare in modo di usarli anche a 30 fps e dal basso a terra»).
 * Si sceglie il test, si registra o si sceglie un video, il telefono legge la posa (MediaPipe, `lib/tracciamentoVideo.ts`)
 * e `lib/analisiSalti.ts` trova stacchi, atterraggi e tempi. Il video resta sul telefono; niente viene salvato.
 * Non è linkata: si apre a mano su /prova/test-video.
 */

const TEST: { id: TestSalto; nome: string; come: string }[] = [
  { id: 'drop_jump', nome: 'Drop jump', come: 'Sali sul box, scendi senza saltare giù e appena tocchi terra rimbalza in alto, il più veloce possibile. Box e piedi sempre nell\'inquadratura.' },
  { id: 'salto_fermo', nome: 'Salto da fermo', come: 'In piedi, piega e salta in alto sul posto, non in avanti. 3 salti con una pausa tra uno e l\'altro. Braccia sempre allo stesso modo (libere o sui fianchi).' },
  { id: 'pogo', nome: 'Pogo', come: 'Saltelli sulle punte a ginocchia quasi tese, il più rapidi possibile, 10-15 di fila.' },
  { id: 'salto_una_gamba', nome: 'Salto su una gamba', come: 'Su una gamba sola, salta in alto sul posto 3 volte. Poi l\'altra gamba in un altro video.' },
  { id: 'atterraggio_una_gamba', nome: 'Atterraggio su una gamba', come: 'Scendi dal box e atterra su una gamba, tieni la posizione 3 secondi. Poi l\'altra gamba in un altro video.' },
];
const UNA_GAMBA: TestSalto[] = ['salto_una_gamba', 'atterraggio_una_gamba'];

type Fase = 'scelta' | 'analisi' | 'risultato' | 'errore';
type Lato = 'dx' | 'sx';

const cm = (m: number) => `${Math.round(m * 100)} cm`;
const s3 = (x: number | null) => (x == null ? '–' : `${x.toFixed(2)} s`);

export default function ProvaTestVideoPage() {
  const [test, setTest] = useState<TestSalto>('drop_jump');
  const [lato, setLato] = useState<Lato>('dx');
  // come è stato girato il video: velocità normale (null) o Rallentatore del telefono a 120 / 240
  const [rallentatore, setRallentatore] = useState<120 | 240 | null>(null);
  // tempo del video / tempo vero (8 per un 240 reso a 30 fotogrammi al secondo), e la stima dal volo
  const [fattore, setFattore] = useState(1);
  const [stimaK, setStimaK] = useState<number | null>(null);
  const [fase, setFase] = useState<Fase>('scelta');
  const [errore, setErrore] = useState('');
  const [progresso, setProgresso] = useState(0);
  // il browser non fa partire il video da solo (Risparmio energetico): serve un tocco
  const [serveTocco, setServeTocco] = useState(false);
  // seconda lettura, un fotogramma alla volta (Rallentatore)
  const [aPassi, setAPassi] = useState(false);
  const [riletti, setRiletti] = useState<{ letti: number; attesi: number; fps: number; picco: number | null; modo: string } | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [tracciato, setTracciato] = useState<VideoTracciato | null>(null);
  const [risultato, setRisultato] = useState<RisultatoTest | null>(null);
  const [inclusi, setInclusi] = useState<boolean[]>([]);
  const [ora, setOra] = useState(0);
  const [copiato, setCopiato] = useState(false);
  // per i video registrati in app: quanti fotogrammi dava la fotocamera durante la registrazione
  const [notaCamera, setNotaCamera] = useState<string | null>(null);
  // il valore di ogni lato per i test su una gamba (altezza migliore o oscillazione), per la differenza
  const [lati, setLati] = useState<Partial<Record<TestSalto, Partial<Record<Lato, number>>>>>({});

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const annullaRef = useRef({ fermo: false });
  // i fotogrammi al secondo scritti nel file (null se non si capisce, es. i video registrati in app)
  const fpsFileRef = useRef<number | null>(null);
  // il file scelto: con WebCodecs i tratti dei salti si rileggono decodificandolo (14/12)
  const fileRef = useRef<Blob | null>(null);
  const ossaRef = useRef<[number, number][]>([]);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const scegliFile = async (f: File | null | undefined) => {
    if (!f) return;
    fileRef.current = f;
    const n = await fpsDalFile(f);
    fpsFileRef.current = n == null ? null : ([24, 25, 30, 48, 50, 60, 90, 100, 120, 240].find((x) => Math.abs(x / n - 1) < 0.03) ?? Math.round(n));
    if (url) URL.revokeObjectURL(url);
    const u = URL.createObjectURL(f);
    setUrl(u);
    setTracciato(null);
    setRisultato(null);
    setErrore('');
    setCopiato(false);
    setProgresso(0);
    setServeTocco(false);
    setAPassi(false);
    setRiletti(null);
    setFase('analisi');
  };

  // l'analisi parte quando il video è nel DOM
  useEffect(() => {
    if (fase !== 'analisi' || !url) return;
    const v = videoRef.current;
    if (!v) return;
    annullaRef.current = { fermo: false };
    let vivo = true;
    (async () => {
      try {
        const mod = await import('@/lib/tracciamentoVideo');
        ossaRef.current = mod.OSSA;
        const tocco = (x: boolean) => vivo && setServeTocco(x);
        const fpsFile = fpsFileRef.current;
        // Un video con più fotogrammi al secondo di quelli che Safari consegna riproducendo (l'iPhone a 120: 30-60;
        // 13/12). Dopo la lettura veloce, il tratto attorno a ogni salto si riproduce di nuovo alla velocità più bassa e
        // i fotogrammi nuovi entrano al ritmo del file. Saltare a ogni fotogramma costava 2 secondi l'uno e Safari ne
        // mostrava alcuni spostati di uno o due fotogrammi (14/12). Il ritmo: quello scritto nel file, o il Rallentatore
        // scelto se il file ha i tempi veri
        let tr = await mod.tracciaVideo(v, (f) => vivo && setProgresso(f), annullaRef.current, tocco, { rallenta: false });
        if (!vivo) return;
        const lettiAlSecondo = tr.fotogrammi.length / Math.max(0.1, tr.durata);
        const ritmo = fpsFile != null && fpsFile > 65 ? fpsFile
          : rallentatore && fattoreRallentatore(rallentatore, tr.fpsPicco ?? tr.fps) === 1 ? rallentatore : null;
        // Mancano fotogrammi (il video a 120): la rilettura serve ai tempi. Altrimenti, con il file in mano, si rilegge
        // lo stesso attorno ai salti con il modello grande a risoluzione piena: serve agli angoli (14/12)
        const servonoTempi = !!ritmo && lettiAlSecondo < ritmo * 0.7;
        const prima = analizzaTest(test, tr.fotogrammi, { altezzaImmagine: tr.altezza });
        const tratti = trattiDaRileggere(prima);
        if (tratti.length && (servonoTempi || fileRef.current)) {
          const fps = servonoTempi ? Math.min(240, ritmo as number) : (fpsFile ?? tr.fps);
          setAPassi(true); setProgresso(0);
          const secondi = tratti.reduce((n, [a, b]) => n + b - a, 0);
          // Prima dal file, fotogramma per fotogramma (WebCodecs) e con il modello grande: tutti i fotogrammi con il loro
          // tempo. Se il browser non sa farlo (o le misure non tornano con quelle del video) e mancano fotogrammi, si
          // rilegge riproducendo lentamente
          let lenti: { fotogrammi: Fotogramma[] } | null = null;
          let perche = '';
          if (fileRef.current) {
            try {
              const df = await mod.tracciaDalFile(fileRef.current, tratti, (f) => vivo && setProgresso(f), annullaRef.current, { preciso: true });
              if (df.larghezza === tr.larghezza && df.altezza === tr.altezza && df.letti >= secondi * fps * 0.5) {
                lenti = df;
                setRiletti({ letti: df.letti, attesi: Math.round(secondi * fps), fps: mod.frequenza(df.fotogrammi.map((x) => x.t)).fps, picco: null, modo: `dal file (${df.codec}), modello grande` });
              } else perche = `dal file non torna: ${df.larghezza}×${df.altezza}, ${df.letti} fotogrammi`;
            } catch (e) {
              if ((e as Error)?.message === 'annullato') throw e;
              perche = `dal file no: ${(e as Error)?.message ?? e}`;
            }
            if (!vivo) return;
          }
          if (!lenti && servonoTempi) {
            setProgresso(0);
            const r2 = await mod.tracciaVideo(v, (f) => vivo && setProgresso(f), annullaRef.current, tocco, { tratti, preciso: true });
            if (!vivo) return;
            lenti = r2;
            setRiletti({ letti: r2.fotogrammi.length, attesi: Math.round(secondi * fps), fps: r2.fps, picco: r2.fpsPicco, modo: `lentamente, modello grande${perche ? `; ${perche}` : ''}` });
          } else if (!lenti && perche) {
            setRiletti({ letti: 0, attesi: Math.round(secondi * fps), fps, picco: null, modo: `non riletti (${perche})` });
          }
          if (lenti) tr = { ...tr, fotogrammi: unisciFotogrammi(tr.fotogrammi, lenti.fotogrammi, fps) };
        }
        const k = fattoreRallentatore(rallentatore, fpsFile ?? tr.fpsPicco ?? tr.fps);
        const stima = stimaRallentamento(tr.fotogrammi);
        const r = analizzaTest(test, alTempoVero(tr.fotogrammi, k), { altezzaImmagine: tr.altezza });
        const avviso = avvisoRallentatore(k, stima);
        if (avviso) r.avvisi.unshift(avviso);
        setFattore(k);
        setStimaK(stima?.fattore ?? null);
        setTracciato(tr);
        setRisultato(r);
        setInclusi(r.salti.map((x) => !x.dubbio));
        setFase('risultato');
      } catch (e) {
        if (!vivo || (e as Error)?.message === 'annullato') return;
        console.error('analisi video', e);
        const motivo = e instanceof Error ? e.message : String(e);
        setErrore(`Non sono riuscito ad analizzare il video. Riprova; se succede ancora, prova un video più corto. (${motivo || 'errore senza messaggio'})`);
        setFase('errore');
      }
    })();
    return () => { vivo = false; annullaRef.current.fermo = true; };
  }, [fase, url, test, rallentatore]);

  // lo scheletro sopra il video mentre si riguarda
  const disegna = useCallback((t: number) => {
    const c = canvasRef.current, tr = tracciato;
    if (!c || !tr) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    const F = tr.fotogrammi;
    let lo = 0, hi = F.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (F[m].t < t) lo = m + 1; else hi = m; }
    const f = F[lo];
    if (!f?.punti || Math.abs(f.t - t) > 0.1) return;
    const p = f.punti;
    ctx.lineWidth = Math.max(3, tr.larghezza / 180);
    for (const [a, b] of ossaRef.current) {
      ctx.strokeStyle = (a % 2 === 1 && b % 2 === 1) ? '#2dd17a' : '#6fa3d6'; // sinistra verde, destra blu
      ctx.beginPath(); ctx.moveTo(p[a].x, p[a].y); ctx.lineTo(p[b].x, p[b].y); ctx.stroke();
    }
    const r = risultato, tv = t / fattore; // i tempi dei salti sono quelli veri
    if (r) {
      const inVolo = r.salti.some((x) => tv >= x.stacco && tv <= x.atterraggio);
      const aTerra = r.salti.some((x) => x.arrivo != null && tv >= x.arrivo && tv < x.stacco);
      if (inVolo || aTerra) {
        ctx.font = `bold ${Math.round(tr.larghezza / 14)}px sans-serif`;
        ctx.fillStyle = inVolo ? '#2dd17a' : '#f5b041';
        ctx.fillText(inVolo ? 'IN VOLO' : 'CONTATTO', tr.larghezza * 0.04, tr.altezza * 0.08);
      }
    }
  }, [tracciato, risultato, fattore]);

  useEffect(() => {
    if (fase !== 'risultato') return;
    const v = videoRef.current as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (n: number, m: { mediaTime: number }) => void) => number }) | null;
    if (!v) return;
    let vivo = true;
    const giro = (_n: number, m: { mediaTime: number }) => { if (!vivo) return; disegna(m.mediaTime); setOra(m.mediaTime / fattore); v.requestVideoFrameCallback?.(giro); };
    v.requestVideoFrameCallback?.(giro);
    const suSeek = () => { disegna(v.currentTime); setOra(v.currentTime / fattore); };
    v.addEventListener('seeked', suSeek);
    suSeek();
    return () => { vivo = false; v.removeEventListener('seeked', suSeek); };
  }, [fase, disegna, fattore]);

  const vai = (t: number) => { const v = videoRef.current; if (!v) return; v.pause(); v.currentTime = Math.max(0, t) * fattore; };

  const scelti = useMemo(() => (risultato ? risultato.salti.filter((_, i) => inclusi[i]) : []), [risultato, inclusi]);
  const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  // il valore del lato, per la differenza tra destra e sinistra
  useEffect(() => {
    if (!risultato || !UNA_GAMBA.includes(risultato.test)) return;
    const val = risultato.test === 'salto_una_gamba'
      ? Math.max(0, ...scelti.map((x) => x.altezza))
      : (media(risultato.stabilita.map((x) => x.oscillazione)) ?? 0);
    if (!val) return;
    setLati((p) => ({ ...p, [risultato.test]: { ...(p[risultato.test] ?? {}), [lato]: val } }));
  }, [risultato, scelti, lato]);

  const curva = useMemo(() => (tracciato ? segnali(alTempoVero(tracciato.fotogrammi, fattore)) : null), [tracciato, fattore]);
  // il movimento (ginocchio, anca, busto, braccia) nei salti trovati: per ora solo numeri
  const movimento = useMemo(() => (tracciato && risultato ? righeMovimento(analizzaMovimento(alTempoVero(tracciato.fotogrammi, fattore), risultato)) : []), [tracciato, risultato, fattore]);

  const testoCopia = () => {
    if (!risultato || !tracciato || !curva) return '';
    const r = risultato;
    return [
      `Prova test dal video For You Football, ${new Date().toLocaleString('it-IT')}`,
      `Test: ${TEST.find((x) => x.id === r.test)?.nome}${UNA_GAMBA.includes(r.test) ? ` (${lato === 'dx' ? 'destra' : 'sinistra'})` : ''}`,
      `Video: ${tracciato.larghezza}×${tracciato.altezza}, ${tracciato.durata.toFixed(1)} s, ${tracciato.fps} fps, fotogrammi letti ${tracciato.fotogrammi.length}, persi ${tracciato.persi}${tracciato.fpsPicco ? `, frequenza variabile (a tratti ${tracciato.fpsPicco})` : ''}, velocità di analisi ${tracciato.velocita.toFixed(2)}`,
      `Fotogrammi al secondo scritti nel file: ${fpsFileRef.current ?? 'non letti'}${riletti ? ` · riletti attorno ai salti ${riletti.modo}: ${riletti.letti} fotogrammi su ${riletti.attesi} (passo ${riletti.fps} al secondo${riletti.picco ? `, a tratti ${riletti.picco}` : ''})` : ''}`,
      ...(notaCamera ? [`Registrato in app: ${notaCamera}`] : []),
      `Girato: ${rallentatore ? `rallentatore ${rallentatore}` : 'velocità normale'} · fattore usato ${fattore.toFixed(2)} · dal volo sembra ×${stimaK?.toFixed(2) ?? '-'}`,
      ...r.salti.map((x, i) => `Salto ${i + 1}${inclusi[i] ? '' : ' (escluso)'}: stacco ${x.stacco.toFixed(3)} s · contatto ${x.contatto?.toFixed(3) ?? '-'} · volo ${x.volo.toFixed(3)} · altezza ${cm(x.altezza)} · RSI ${x.rsi?.toFixed(2) ?? '-'}${x.dubbio ? ` · dubbio: ${x.dubbio}` : ''}`),
      ...r.stabilita.map((x, i) => `Atterraggio ${i + 1} a ${x.atterraggio.toFixed(2)} s: oscillazione ${x.oscillazione.toFixed(1)} % · stabile dopo ${x.tempoStabile?.toFixed(2) ?? '-'} s`),
      `Avvisi: ${r.avvisi.join(' ') || '-'}`,
      ...movimento.map((x) => `Movimento · ${x}`),
      `Telefono: ${navigator.userAgent}`,
      `Piede più basso sopra il pavimento (in gambe), tempo:valore: ${curva.t.map((t, i) => `${t.toFixed(3)}:${curva.h[i]?.toFixed(2) ?? '-'}`).join(' ')}`,
    ].join('\n');
  };
  const copia = async () => { try { await navigator.clipboard.writeText(testoCopia()); setCopiato(true); } catch { setCopiato(false); } };

  const infoTest = TEST.find((x) => x.id === test)!;

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 pb-tabbar-lg pt-6">
      <Testata titolo="Test dal video" sopra="Pagina di prova" sotto="Il video resta sul telefono e niente viene salvato." />

      {(fase === 'scelta' || fase === 'errore') && (
        <>
          <div className="space-y-2">
            <p className="text-body-sm text-muted">Il test</p>
            <div className="flex flex-wrap gap-2">
              {TEST.map((x) => <Chip key={x.id} selected={test === x.id} onClick={() => setTest(x.id)}>{x.nome}</Chip>)}
            </div>
          </div>
          {UNA_GAMBA.includes(test) && (
            <div className="space-y-2">
              <p className="text-body-sm text-muted">Su che gamba</p>
              <div className="flex gap-2">
                <Chip selected={lato === 'dx'} onClick={() => setLato('dx')}>Destra</Chip>
                <Chip selected={lato === 'sx'} onClick={() => setLato('sx')}>Sinistra</Chip>
              </div>
            </div>
          )}
          <div className="space-y-2">
            <p className="text-body-sm text-muted">Come l&apos;hai girato</p>
            <div className="flex flex-wrap gap-2">
              <Chip selected={rallentatore == null} onClick={() => setRallentatore(null)}>Velocità normale</Chip>
              <Chip selected={rallentatore === 120} onClick={() => setRallentatore(120)}>Rallentatore 120</Chip>
              <Chip selected={rallentatore === 240} onClick={() => setRallentatore(240)}>Rallentatore 240</Chip>
            </div>
            {rallentatore != null && (
              <p className="text-caption text-muted">
                Giralo con la Fotocamera in Rallentatore, poi sceglilo dalla galleria. Il salto deve stare nella parte lenta:
                nell&apos;app Foto, con Modifica, allarga la parte lenta a tutto il video. Taglialo corto sul salto, l&apos;analisi è più veloce.
              </p>
            )}
          </div>
          <Card>
            <p className="text-body text-app">{infoTest.come}</p>
            <p className="mt-3 text-body-sm text-muted">
              Telefono fermo e appoggiato, anche a terra. Tutto il corpo e i piedi dentro l&apos;inquadratura anche durante il salto.
              Va bene a 30 fotogrammi al secondo; a 60 i tempi sono più precisi. Per drop jump, pogo e salti su una gamba i tempi a terra più giusti vengono dal Rallentatore.
            </p>
          </Card>
          <DestraSinistra lati={lati} />
          {fase === 'errore' && <Banner tone="danger" title="Analisi non riuscita">{errore}</Banner>}
          <label className="block">
            <input type="file" accept="video/*" className="sr-only" onChange={(e) => { setNotaCamera(null); scegliFile(e.target.files?.[0]); e.target.value = ''; }} />
            <span className="flex min-h-[56px] w-full cursor-pointer items-center justify-center gap-2 rounded-btn bg-gradient-to-b from-forest-500 to-forest-600 px-5 text-body-lg font-semibold text-white shadow-e1">
              <Upload size={20} /> Registra o scegli il video
            </span>
          </label>
          <RegistraQui onVideo={(f, nota) => { setRallentatore(null); setNotaCamera(nota); scegliFile(f); }} />
        </>
      )}

      {(fase === 'analisi' || fase === 'risultato') && url && (
        <div className="relative overflow-hidden rounded-card bg-black" style={tracciato ? { aspectRatio: `${tracciato.larghezza} / ${tracciato.altezza}` } : undefined}>
          <video ref={videoRef} src={url} playsInline muted controls={fase === 'risultato'} preload="auto"
            className={fase === 'risultato' ? 'h-full w-full' : 'h-56 w-full object-contain opacity-60'} />
          {fase === 'risultato' && tracciato && (
            <canvas ref={canvasRef} width={tracciato.larghezza} height={tracciato.altezza} className="pointer-events-none absolute inset-0 h-full w-full" />
          )}
        </div>
      )}

      {fase === 'analisi' && (
        <Card>
          <p className="text-body text-app">
            {aPassi ? `Rileggo i salti fotogramma per fotogramma… ${Math.round(progresso * 100)} %`
              : progresso === 0 ? 'Preparo il tracciamento…' : `Leggo i movimenti… ${Math.round(progresso * 100)} %`}
          </p>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-2">
            <div className="h-full bg-forest-500 transition-[width]" style={{ width: `${Math.round(progresso * 100)}%` }} />
          </div>
          <p className="mt-2 text-caption text-muted">
            Il video si riproduce lento mentre il telefono legge la posa. Tieni aperta questa pagina: se passi a un&apos;altra app
            l&apos;analisi si ferma e riprende quando torni.
          </p>
          {serveTocco && (
            <div className="mt-3 space-y-2">
              <p className="text-body-sm text-app">Il telefono non fa partire il video da solo (succede con il Risparmio energetico).</p>
              <Button variant="primary" fullWidth onClick={() => { videoRef.current?.play().catch(() => {}); }}>Tocca per continuare l&apos;analisi</Button>
            </div>
          )}
          <Button variant="ghost" fullWidth onClick={() => { annullaRef.current.fermo = true; setFase('scelta'); }}>Annulla</Button>
        </Card>
      )}

      {fase === 'risultato' && risultato && tracciato && (
        <>
          {risultato.avvisi.map((a) => <Banner key={a} tone="warn" title="Attenzione">{a}</Banner>)}

          <Card variant="accent">
            <p className="text-body-sm text-muted">{infoTest.nome}{UNA_GAMBA.includes(test) ? ` · ${lato === 'dx' ? 'destra' : 'sinistra'}` : ''}</p>
            <Sintesi test={risultato.test} scelti={scelti} risultato={risultato} />
            <p className="mt-2 text-caption text-muted">
              {fattore > 1 ? `Rallentatore: ${Math.round(tracciato.fps * fattore)} fotogrammi al secondo (il video è ${Math.round(fattore)} volte più lento del vero)` : `${tracciato.fps} fotogrammi al secondo${tracciato.fpsPicco ? ` (a tratti ${tracciato.fpsPicco}: frequenza variabile, con più luce sale)` : ''}`}
              {tracciato.persi ? ` · ${tracciato.persi} persi nell'analisi` : ''}
            </p>
          </Card>

          <DestraSinistra lati={lati} />

          {curva && <Grafico curva={curva} risultato={risultato} inclusi={inclusi} ora={ora} onTocca={vai} />}

          {risultato.salti.length > 0 && (
            <Card>
              <p className="text-body-sm text-muted">Salti trovati: tocca per vederlo nel video, togli la spunta per escluderlo</p>
              <ul className="mt-2 divide-y divide-divider">
                {risultato.salti.map((x, i) => (
                  <li key={i} className="flex min-h-[48px] items-center gap-3 py-2">
                    <input type="checkbox" className="h-6 w-6 shrink-0 accent-forest-500" checked={!!inclusi[i]}
                      onChange={(e) => setInclusi((p) => p.map((v, k) => (k === i ? e.target.checked : v)))} aria-label={`Conta il salto ${i + 1}`} />
                    <button type="button" className="flex-1 text-left" onClick={() => vai((x.arrivo ?? x.stacco) - 0.4)}>
                      <span className="text-body text-app">{cm(x.altezza)} · volo {s3(x.volo)}{x.contatto != null ? ` · contatto ${s3(x.contatto)}` : ''}{x.rsi != null ? ` · RSI ${x.rsi.toFixed(2)}` : ''}</span>
                      <span className="block text-caption text-muted">a {x.stacco.toFixed(1)} s{x.dubbio ? ` · da controllare: ${x.dubbio}` : ''}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {risultato.stabilita.length > 0 && (
            <Card>
              <p className="text-body-sm text-muted">Atterraggi: tocca per vederlo</p>
              <ul className="mt-2 divide-y divide-divider">
                {risultato.stabilita.map((x, i) => (
                  <li key={i}>
                    <button type="button" className="min-h-[48px] w-full py-2 text-left" onClick={() => vai(x.atterraggio - 0.4)}>
                      <span className="text-body text-app">Oscillazione {x.oscillazione.toFixed(1)} % della gamba · stabile dopo {x.tempoStabile != null ? `${x.tempoStabile.toFixed(2)} s` : 'più di 2 s'}</span>
                      <span className="block text-caption text-muted">a {x.atterraggio.toFixed(1)} s</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {movimento.length > 1 && (
            <Card>
              <p className="text-body-sm text-muted">Il movimento (solo numeri, per ora)</p>
              <ul className="mt-2 space-y-2">
                {movimento.map((x) => <li key={x} className="text-body-sm text-app">{x}</li>)}
              </ul>
              <p className="mt-2 text-caption text-muted">Piega 0° = gamba distesa. Polsi e bacino in lunghezze della gamba. Di lato: ginocchio, anca, busto, braccia; di fronte: ginocchio verso l&apos;interno (+) o l&apos;esterno (−).</p>
            </Card>
          )}

          <div className="flex gap-2">
            <Button variant="primary" fullWidth icon={<RotateCcw size={18} />} onClick={() => setFase('scelta')}>Un altro video</Button>
            <Button variant="secondary" fullWidth icon={<Copy size={18} />} onClick={copia}>{copiato ? 'Copiato' : 'Copia i numeri'}</Button>
          </div>
        </>
      )}
    </main>
  );
}

/** Spinta e controllo per lato, uno accanto all'altro (Ste, 13/12: «va visto tutto insieme, non solo singolo»).
 *  Si riempie facendo i due test su una gamba, destra e sinistra, nella stessa visita della pagina. */
function DestraSinistra({ lati }: { lati: Partial<Record<TestSalto, Partial<Record<'dx' | 'sx', number>>>> }) {
  const spinta = lati.salto_una_gamba ?? {}, controllo = lati.atterraggio_una_gamba ?? {};
  if ([spinta.dx, spinta.sx, controllo.dx, controllo.sx].every((x) => x == null)) return null;
  const l = letturaLati(spinta, controllo);
  const cella = (v: number | undefined, f: (x: number) => string) => (v == null ? '–' : f(v));
  const riga = (nome: string, k: 'dx' | 'sx') => (
    <tr className="border-t border-divider">
      <td className="py-2 pr-2 text-body font-semibold text-app">{nome}</td>
      <td className="py-2 pr-2 text-body text-app tabular-nums">{cella(spinta[k], (x) => `${Math.round(x * 100)} cm`)}</td>
      <td className="py-2 text-body text-app tabular-nums">{cella(controllo[k], (x) => `oscilla ${x.toFixed(1)} %`)}</td>
    </tr>
  );
  return (
    <Card>
      <p className="text-body-sm text-muted">Destra e sinistra, insieme</p>
      <table className="mt-1 w-full text-left">
        <thead><tr><th /><th className="pb-1 text-caption font-normal text-muted">Spinta (salto)</th><th className="pb-1 text-caption font-normal text-muted">Controllo (atterraggio)</th></tr></thead>
        <tbody>{riga('Destra', 'dx')}{riga('Sinistra', 'sx')}</tbody>
      </table>
      {l.frase && <p className="mt-2 text-body text-app">{l.frase}</p>}
      <p className="mt-1 text-caption text-muted">Con un tentativo per lato è un indizio, non una misura: meglio 3 per lato. Soglie da definire.</p>
    </Card>
  );
}

function Num({ v, l }: { v: string; l: string }) {
  return <div><p className="font-display text-title-1 font-bold tabular-nums text-app">{v}</p><p className="text-caption text-muted">{l}</p></div>;
}

function Sintesi({ test, scelti, risultato }: { test: TestSalto; scelti: RisultatoTest['salti']; risultato: RisultatoTest }) {
  const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  if (test === 'atterraggio_una_gamba') {
    const o = media(risultato.stabilita.map((x) => x.oscillazione));
    const ts = risultato.stabilita.map((x) => x.tempoStabile).filter((x): x is number => x != null);
    return (
      <div className="mt-1 grid grid-cols-2 gap-3">
        <Num v={o == null ? '–' : `${o.toFixed(1)} %`} l="oscillazione del bacino" />
        <Num v={ts.length ? `${(media(ts) as number).toFixed(2)} s` : '–'} l="per stabilizzarti" />
      </div>
    );
  }
  if (!scelti.length) return <p className="mt-1 text-body text-app">Nessun salto contato.</p>;
  const alt = scelti.map((x) => x.altezza);
  const con = scelti.map((x) => x.contatto).filter((x): x is number => x != null);
  const rsi = scelti.map((x) => x.rsi).filter((x): x is number => x != null);
  if (test === 'drop_jump' || test === 'pogo') {
    const mc = media(con);
    const cv = mc && con.length > 2 ? Math.sqrt(media(con.map((c) => (c - mc) ** 2)) as number) / mc * 100 : null;
    return (
      <div className="mt-1 grid grid-cols-3 gap-3">
        <Num v={rsi.length ? Math.max(...rsi).toFixed(2) : '–'} l={test === 'pogo' ? 'RSI migliore' : 'indice di forza reattiva'} />
        <Num v={mc != null ? `${mc.toFixed(2)} s` : '–'} l={test === 'pogo' ? `contatto medio${cv != null ? ` (±${Math.round(cv)} %)` : ''}` : 'contatto'} />
        <Num v={`${Math.round(Math.max(...alt) * 100)} cm`} l="salto migliore" />
      </div>
    );
  }
  return (
    <div className="mt-1 grid grid-cols-3 gap-3">
      <Num v={`${Math.round(Math.max(...alt) * 100)} cm`} l="salto migliore" />
      <Num v={`${Math.round((media(alt) as number) * 100)} cm`} l={`media di ${alt.length}`} />
      <Num v={rsi.length ? Math.max(...rsi).toFixed(2) : '–'} l="RSI (se rimbalzi)" />
    </div>
  );
}

/** Il piede più basso sopra il pavimento nel tempo: i voli in verde, i contatti in arancio, la riga dove sei nel video */
function Grafico({ curva, risultato, inclusi, ora, onTocca }: {
  curva: ReturnType<typeof segnali>; risultato: RisultatoTest; inclusi: boolean[]; ora: number; onTocca: (t: number) => void;
}) {
  const w = 600, h = 160, pad = 6;
  const t0 = curva.t[0] ?? 0, t1 = curva.t[curva.t.length - 1] ?? 1;
  const hs = curva.h.map((x) => (x == null ? null : Math.max(-0.2, Math.min(1.6, x))));
  const max = Math.max(0.5, ...hs.filter((x): x is number => x != null));
  const X = (t: number) => pad + ((t - t0) / Math.max(0.1, t1 - t0)) * (w - 2 * pad);
  const Y = (v: number) => h - pad - ((v + 0.2) / (max + 0.2)) * (h - 2 * pad);
  let d = '';
  hs.forEach((v, i) => { if (v == null) return; d += `${d && hs[i - 1] != null ? 'L' : 'M'}${X(curva.t[i]).toFixed(1)},${Y(v).toFixed(1)} `; });
  return (
    <Card>
      <p className="text-body-sm text-muted">Il piede più basso sopra il pavimento (tocca per andare a quel punto)</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-32 w-full cursor-pointer rounded-btn bg-surface-2" role="img" aria-label="Altezza dei piedi nel tempo"
        onClick={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); onTocca(t0 + ((e.clientX - r.left) / r.width) * (t1 - t0)); }}>
        {risultato.salti.map((x, i) => (
          <g key={i} opacity={inclusi[i] ? 1 : 0.35}>
            {x.arrivo != null && <rect x={X(x.arrivo)} y={0} width={Math.max(1, X(x.stacco) - X(x.arrivo))} height={h} fill="#f5b041" opacity={0.25} />}
            <rect x={X(x.stacco)} y={0} width={Math.max(1, X(x.atterraggio) - X(x.stacco))} height={h} fill="#2dd17a" opacity={0.25} />
          </g>
        ))}
        <line x1={pad} x2={w - pad} y1={Y(0)} y2={Y(0)} stroke="currentColor" className="text-divider" strokeWidth={1} />
        <path d={d} fill="none" stroke="#6fa3d6" strokeWidth={2.5} />
        <line x1={X(ora)} x2={X(ora)} y1={0} y2={h} stroke="#ffffff" strokeWidth={1.5} />
      </svg>
      <p className="mt-1 text-caption text-muted">Verde = in volo · arancio = contatto a terra</p>
    </Card>
  );
}

/**
 * La fotocamera dell'app (13/12, Ste: «per l'app non è meglio registrare direttamente in app?»). Chiede al browser
 * più fotogrammi possibile e dice quanti ne dà davvero: serve a sapere se registrare dentro l'app basta per i tempi
 * a terra, o se per drop jump e pogo resta il Rallentatore del telefono. Poi il video registrato va all'analisi.
 */
const CONTO_SECONDI = 5;
const REGISTRAZIONE_SECONDI = 10;

function RegistraQui({ onVideo }: { onVideo: (f: File, nota: string) => void }) {
  const [stato, setStato] = useState<'chiusa' | 'apro' | 'pronta' | 'conto' | 'registro' | 'errore'>('chiusa');
  const [conto, setConto] = useState(0);
  const [torcia, setTorcia] = useState(false);
  const [restano, setRestano] = useState(0);
  // risoluzione bassa: meno lavoro per il telefono, può tenere 60 regolari (13/12, Ste: «non ci sono soluzioni migliori?»)
  const [bassa, setBassa] = useState(false);
  // i fotogrammi dell'anteprima contati per 2 secondi: dicono se la fotocamera è regolare prima di registrare
  const [anteprima, setAnteprima] = useState<{ fps: number; ritardi: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [info, setInfo] = useState<{ fps: number | null; max: number | null; w: number | null; h: number | null } | null>(null);
  const [messaggio, setMessaggio] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const pezzi = useRef<Blob[]>([]);

  const chiudi = useCallback(() => {
    timer.current.forEach(clearTimeout); timer.current = [];
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStato('chiusa');
  }, []);
  useEffect(() => () => { timer.current.forEach(clearTimeout); streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  const apri = async (bassaRis = bassa) => {
    setStato('apro'); setMessaggio(''); setAnteprima(null);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, frameRate: { ideal: 240 }, width: { ideal: bassaRis ? 640 : 1280 }, height: { ideal: bassaRis ? 480 : 720 } },
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const caps = (track.getCapabilities?.() ?? {}) as { frameRate?: { max?: number } };
      const max = caps.frameRate?.max ?? null;
      // se la fotocamera dice di poter andare più veloce, si chiede il massimo
      // almeno 60 se la fotocamera li ha: con poca luce l'iPhone scende da solo a 30 (13/12, il drop jump in casa la sera)
      if (max && (track.getSettings().frameRate ?? 0) < max) {
        try { await track.applyConstraints({ frameRate: { min: Math.min(60, max), ideal: max } }); }
        catch { try { await track.applyConstraints({ frameRate: { ideal: max } }); } catch { /* resta quello che c'è */ } }
      }
      const capsT = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
      setTorcia(!!capsT.torch);
      const st = track.getSettings();
      setInfo({ fps: st.frameRate ?? null, max, w: st.width ?? null, h: st.height ?? null });
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}); }
      setStato('pronta');
      misuraAnteprima();
    } catch {
      setMessaggio('Non riesco ad aprire la fotocamera: controlla il permesso nelle impostazioni del browser.');
      setStato('errore');
    }
  };

  const misuraAnteprima = () => {
    const v = videoRef.current as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (n: number, m: { presentedFrames: number }) => void) => number }) | null;
    if (!v?.requestVideoFrameCallback) return;
    const tempi: number[] = [];
    let primo: { t: number; f: number } | null = null;
    const giro = (now: number, m: { presentedFrames: number }) => {
      if (!streamRef.current) return;
      if (!primo) primo = { t: now, f: m.presentedFrames };
      tempi.push(now);
      if (now - primo.t < 2000) { v.requestVideoFrameCallback!(giro); return; }
      const fps = ((m.presentedFrames - primo.f) / (now - primo.t)) * 1000;
      const d = tempi.slice(1).map((t, i) => t - tempi[i]).sort((a, b) => a - b);
      const med = d[Math.floor(d.length / 2)] ?? 0;
      const ritardi = d.length ? Math.round((d.filter((x) => x > med * 1.6).length / d.length) * 100) : 0;
      setAnteprima({ fps: Math.round(fps), ritardi });
    };
    // mezzo secondo per assestarsi, poi 2 secondi di conto
    timer.current.push(setTimeout(() => v.requestVideoFrameCallback!(giro), 500));
  };

  // il flash e il bip del conto alla rovescia (13/12, Ste: «il timer che parte dopo 5 secondi, con il flash che dà
  // il conteggio e l'inizio»): un lampo corto a ogni secondo, uno lungo quando parte la registrazione
  const lampo = (ms: number) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torcia) return;
    track.applyConstraints({ advanced: [{ torch: true } as MediaTrackConstraintSet] }).catch(() => {});
    timer.current.push(setTimeout(() => { track.applyConstraints({ advanced: [{ torch: false } as MediaTrackConstraintSet] }).catch(() => {}); }, ms));
  };
  const audio = useRef<AudioContext | null>(null);
  const bip = (ms: number, hz: number) => {
    try {
      const ctx = audio.current; if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz; g.gain.value = 0.3; o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + ms / 1000);
    } catch { /* senza suono */ }
  };

  const avvia = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') { setMessaggio('Questo browser non sa registrare il video.'); setStato('errore'); return; }
    try { audio.current = audio.current ?? new AudioContext(); audio.current.resume().catch(() => {}); } catch { /* senza suono */ }
    setStato('conto');
    for (let k = 0; k < CONTO_SECONDI; k++) {
      timer.current.push(setTimeout(() => { setConto(CONTO_SECONDI - k); lampo(150); bip(120, 880); }, k * 1000));
    }
    timer.current.push(setTimeout(() => { lampo(700); bip(500, 1320); registra(); }, CONTO_SECONDI * 1000));
  };

  /** Conta i fotogrammi dell'anteprima da adesso: la funzione che torna dice quanti al secondo e quanti in ritardo */
  const contaFotogrammi = () => {
    const v = videoRef.current as (HTMLVideoElement & { requestVideoFrameCallback?: (cb: (n: number, m: { presentedFrames: number }) => void) => number }) | null;
    const tempi: number[] = [];
    let primo: number | null = null, ultimo = 0, attivo = true;
    const giro = (now: number, m: { presentedFrames: number }) => {
      if (!attivo) return;
      if (primo == null) primo = m.presentedFrames;
      ultimo = m.presentedFrames; tempi.push(now);
      v?.requestVideoFrameCallback?.(giro);
    };
    v?.requestVideoFrameCallback?.(giro);
    return () => {
      attivo = false;
      if (tempi.length < 10 || primo == null) return null;
      const durata = tempi[tempi.length - 1] - tempi[0];
      const d = tempi.slice(1).map((t, i) => t - tempi[i]).sort((a, b) => a - b);
      const med = d[Math.floor(d.length / 2)];
      return { fps: Math.round(((ultimo - primo) / durata) * 1000), ritardi: Math.round((d.filter((x) => x > med * 1.6).length / d.length) * 100) };
    };
  };

  const registra = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const tipo = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported?.(t));
    // qualità più bassa: meno lavoro per il telefono (13/12: l'anteprima era a 60 regolari, il video registrato no)
    const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo, videoBitsPerSecond: 2_500_000 } : undefined);
    // i fotogrammi che la fotocamera dà mentre si registra, contati sull'anteprima
    const conti = contaFotogrammi();
    pezzi.current = [];
    rec.ondataavailable = (e) => { if (e.data.size) pezzi.current.push(e.data); };
    rec.onstop = () => {
      const mime = rec.mimeType || tipo || 'video/mp4';
      const blob = new Blob(pezzi.current, { type: mime });
      chiudi();
      const c = conti();
      const nota = c ? `durante la registrazione la fotocamera dava ${c.fps} al secondo, ${c.ritardi <= 5 ? 'regolari' : `irregolari (${c.ritardi} % in ritardo)`}; ${mime}, ${(blob.size / 1e6).toFixed(1)} MB` : `${mime}, ${(blob.size / 1e6).toFixed(1)} MB`;
      onVideo(new File([blob], `registrato.${mime.includes('mp4') ? 'mp4' : 'webm'}`, { type: mime }), nota);
    };
    recRef.current = rec;
    rec.start();
    setStato('registro');
    // si ferma da sola: chi fa il test è lontano dal telefono
    for (let k = 0; k <= REGISTRAZIONE_SECONDI; k++) {
      timer.current.push(setTimeout(() => setRestano(REGISTRAZIONE_SECONDI - k), k * 1000));
    }
    timer.current.push(setTimeout(() => { if (rec.state === 'recording') { lampo(150); bip(300, 660); rec.stop(); } }, REGISTRAZIONE_SECONDI * 1000));
  };

  if (stato === 'chiusa' || stato === 'errore') {
    return (
      <>
        <Button variant="secondary" fullWidth icon={<Camera size={18} />} onClick={() => apri()}>Registra qui, con la fotocamera dell&apos;app</Button>
        {stato === 'errore' && <Banner tone="danger" title="Fotocamera">{messaggio}</Banner>}
      </>
    );
  }
  return (
    <Card>
      <video ref={videoRef} playsInline muted autoPlay className="w-full rounded-btn bg-black" />
      <p className="mt-2 text-body text-app">
        {stato === 'apro' || !info ? 'Apro la fotocamera…'
          : `La fotocamera dell'app dà ${info.fps ? Math.round(info.fps) : '?'} fotogrammi al secondo${info.max ? ` (al massimo ${Math.round(info.max)})` : ''}${info.w && info.h ? ` · ${info.w}×${info.h}` : ''}.`}
      </p>
      {stato !== 'apro' && (
        <p className="text-body-sm text-muted">
          {anteprima ? `Contati nell'anteprima: ${anteprima.fps} al secondo, ${anteprima.ritardi <= 5 ? 'regolari' : `irregolari (${anteprima.ritardi} % in ritardo)`}.` : 'Conto i fotogrammi dell\'anteprima…'}
        </p>
      )}
      {(stato === 'pronta' || stato === 'apro') && (
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip selected={!bassa} onClick={() => { if (!bassa) return; setBassa(false); apri(false); }}>Risoluzione alta</Chip>
          <Chip selected={bassa} onClick={() => { if (bassa) return; setBassa(true); apri(true); }}>Bassa (640×480)</Chip>
        </div>
      )}
      {stato === 'conto' && <p className="mt-2 text-center font-display text-display font-bold tabular-nums text-app">{conto}</p>}
      <p className="mt-1 text-caption text-muted">
        Telefono fermo, tutto il corpo e i piedi dentro, tanta luce (con poca luce il telefono rallenta). Premi Avvia e
        mettiti in posizione: {torcia ? 'il flash lampeggia' : 'un bip suona'} a ogni secondo, {torcia ? 'un lampo lungo' : 'un bip lungo'} quando parte.
        Si ferma da sola dopo {REGISTRAZIONE_SECONDI} secondi e il video va all&apos;analisi.
      </p>
      <div className="mt-3 flex gap-2">
        {stato === 'registro'
          ? <Button variant="primary" fullWidth icon={<Square size={18} />} onClick={() => recRef.current?.stop()}>Ferma e analizza ({restano}&quot;)</Button>
          : <Button variant="primary" fullWidth icon={<Circle size={18} />} disabled={stato !== 'pronta'} onClick={avvia}>
              {stato === 'conto' ? `Parte tra ${conto}…` : `Avvia (parte tra ${CONTO_SECONDI} secondi)`}
            </Button>}
        <Button variant="ghost" onClick={() => { if (recRef.current?.state === 'recording') { recRef.current.onstop = null; recRef.current.stop(); } setStato('chiusa'); chiudi(); }}>Chiudi</Button>
      </div>
    </Card>
  );
}
