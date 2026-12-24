/**
 * Livelli, record e miglioramenti sui test (17/12, Ste: «un minimo di classificazione/livello gamification sui test,
 * come fatto con il rombo delle qualità e i miglioramenti»). Puro, test in tests/testProgressi.test.ts.
 *
 * Per ogni test fatto almeno una volta:
 *  - il livello dell'ultimo risultato con le regole di adesso (Base, Intermedio, Avanzato, PRO: le soglie del test,
 *    quelle delle ragazze con `sesso`), come il rombo;
 *  - quanto manca al livello dopo, nell'unità del test (per i massimali in kg, dal rapporto col peso corporeo);
 *  - il record personale, «Nuovo record» quando l'ultimo batte tutti quelli prima;
 *  - il cambio dall'ultima volta, con il verso del test (nei tempi meno è meglio).
 * Il confronto è solo con sé stesso: niente punti, classifiche o livello della persona.
 *
 * I test dal video (`video:…`) hanno le soglie della ricerca del 17/12 (docs/ricerca-soglie-test-video-2026-12.md,
 * decise da Ste: «perfette»), convertite al modo in cui misura l'app, per ragazzi e ragazze; la caviglia senza PRO
 * (oltre i 40-45° nessun vantaggio), l'atterraggio su una gamba senza livelli (solo record e miglioramenti). Le misure dal
 * video cambiano con telefono, luce e inquadratura: conta l'andamento (Ste, 17/12), e il riquadro lo dice (`dalVideo`).
 */
import { punteggioLivelli, testById, type TestLivello } from './trainingCatalog';
import { testV2ById } from './trainingTestsV2';
import { soglieTest, type Sesso } from './sesso';
import { testDaIdSalvato } from './testVideo';

type Soglie = { intermedio: number; avanzato: number; pro: number };

/** Le soglie di un test dal video; `pro: null` = il livello più alto è Avanzato */
type SoglieVideo = { intermedio: number; avanzato: number; pro: number | null };

/**
 * Soglie dei test dal video (ricerca del 17/12, decise da Ste il 17/12), M = ragazzi, F = ragazze, nell'unità che salva
 * l'app: RSI = altezza / contatto in m/s, salto in cm, caviglia in gradi della tibia dalla verticale, 10 m in secondi dal
 * primo movimento, lanciata in km/h. Atterraggio su una gamba: nessuna soglia (nessuno studio valida l'oscillazione dal video).
 */
export const SOGLIE_VIDEO: Record<string, { M: SoglieVideo; F: SoglieVideo }> = {
  drop_jump: { M: { intermedio: 1.5, avanzato: 1.75, pro: 2.0 }, F: { intermedio: 1.2, avanzato: 1.4, pro: 1.6 } },
  pogo: { M: { intermedio: 1.0, avanzato: 1.25, pro: 1.5 }, F: { intermedio: 0.8, avanzato: 1.0, pro: 1.2 } },
  salto_una_gamba: { M: { intermedio: 17, avanzato: 21, pro: 25 }, F: { intermedio: 12, avanzato: 15, pro: 18 } },
  caviglia: { M: { intermedio: 35, avanzato: 40, pro: null }, F: { intermedio: 35, avanzato: 40, pro: null } },
  accelerazione: { M: { intermedio: 2.28, avanzato: 2.15, pro: 2.05 }, F: { intermedio: 2.5, avanzato: 2.36, pro: 2.24 } },
  lanciata: { M: { intermedio: 28.5, avanzato: 30.5, pro: 32 }, F: { intermedio: 24, avanzato: 26, pro: 27.5 } },
  // 22/12 (ricerca del 22/12 in docs/test-principali-proposta-2026-12.md): CMJ a mani sui fianchi dal tempo di volo;
  // 20 m dal primo movimento = il tempo con le fotocellule + 0,25 s
  cmj: { M: { intermedio: 32, avanzato: 36, pro: 40 }, F: { intermedio: 27, avanzato: 30, pro: 33 } },
  sprint_20: { M: { intermedio: 3.5, avanzato: 3.37, pro: 3.27 }, F: { intermedio: 3.85, avanzato: 3.7, pro: 3.6 } },
};

/** Le soglie per il punteggio: senza PRO se ne mette una finta un gradino sopra Avanzato (il livello si ferma lo stesso) */
function soglieDaVideo(s: SoglieVideo): { soglie: Soglie; tetto: TestLivello } {
  if (s.pro !== null) return { soglie: { intermedio: s.intermedio, avanzato: s.avanzato, pro: s.pro }, tetto: 'pro' };
  return { soglie: { intermedio: s.intermedio, avanzato: s.avanzato, pro: s.avanzato + (s.avanzato - s.intermedio) }, tetto: 'avanzato' };
}

/** Le misure dal video cambiano con telefono, luce e inquadratura (Ste, 17/12) */
export const NOTA_VIDEO = 'Dal video la misura cambia un po\' con il telefono, la luce e l\'inquadratura: conta come vai nel tempo, girandolo sempre allo stesso modo.';

export const LIVELLI: TestLivello[] = ['base', 'intermedio', 'avanzato', 'pro'];
export const LIVELLO_NOME: Record<TestLivello, string> = { base: 'Base', intermedio: 'Intermedio', avanzato: 'Avanzato', pro: 'PRO' };

/**
 * Quanto può cambiare un test solo per errore di misura (24/12): sotto, non è un progresso né un passo indietro. Salto in
 * lungo, navetta e sprint a mano dalla ricerca del 20/10 (docs/ricerca-metodo-2026-10.md §9); gli altri sono prudenza, da
 * tarare con le prove ripetute. `pct` sul risultato prima, `val` nell'unità del test. I test senza riga: conta ogni cambio.
 */
export const ERRORE_TEST: Record<string, { pct?: number; val?: number }> = {
  't2-broad-jump': { pct: 10 }, 't2-ankle-jump': { pct: 10 }, 't2-navetta-30': { pct: 10 },
  't2-50m': { pct: 5 }, 't2-t-sprint': { pct: 5 }, 't2-1km': { pct: 3 }, 't2-3km': { pct: 3 },
  'video:cmj': { val: 2 }, 'video:salto_una_gamba': { val: 2 }, 'video:drop_jump': { pct: 10 }, 'video:pogo': { pct: 10 },
  'video:accelerazione': { val: 0.06 }, 'video:sprint_20': { val: 0.06 }, 'video:lanciata': { pct: 3 }, 'video:caviglia': { val: 3 },
};
/** L'errore di misura di un test nella sua unità, dato il risultato prima; 0 se non ce n'è uno. */
export function erroreDelTest(testId: string, precedente: number): number {
  const e = ERRORE_TEST[testId.replace(/-(dx|sx)$/, '')];
  if (!e) return 0;
  return e.val ?? Math.abs(precedente) * ((e.pct ?? 0) / 100);
}

/** Una riga salvata, dalla più recente */
export interface RigaTest { test_id: string; valore: number; created_at?: string | null; dettaglio?: Record<string, unknown> | null }

export interface ProgressoTest {
  testId: string;
  volte: number;
  ultimo: number;
  data: string | null;
  verso: 'max' | 'min';
  /** null = il test non ha soglie (o è un massimale senza il peso corporeo) */
  livello: TestLivello | null;
  /** Il livello più alto che questo test dà (Avanzato per la caviglia) */
  livelloMax: TestLivello;
  /** Misurato dal video */
  dalVideo: boolean;
  /** 0-100, ancorato alle soglie come il rombo (40 intermedio, 60 avanzato, 80 PRO) */
  punteggio: number | null;
  /** Il livello dopo: la soglia nell'unità del test e quanto manca (sempre positivo). null a PRO o senza soglie */
  prossimo: { livello: TestLivello; soglia: number; manca: number } | null;
  /** Il punteggio dentro il livello di adesso, 0-1: la barra verso il livello dopo */
  barra: number | null;
  record: number;
  /** L'ultimo batte tutti quelli prima (serve almeno un risultato prima) */
  nuovoRecord: boolean;
  precedente: number | null;
  /** Il cambio dall'ultima volta: + = meglio, anche nei tempi (−0,1 s = +0,1). null alla prima volta */
  miglioramento: number | null;
  /** Lo stesso in percentuale sul precedente */
  miglioramentoPct: number | null;
  /** Il cambio sta dentro l'errore di misura del test: è come l'ultima volta (24/12) */
  dentroErrore: boolean;
  /** Il livello è salito rispetto al risultato prima */
  livelloSalito: boolean;
}

const meglio = (a: number, b: number, verso: 'max' | 'min') => (verso === 'max' ? a > b : a < b);

/** Soglie, verso e trasformazione del valore per un test salvato. null = test che non si classifica (scala skill, sconosciuto) */
export interface RegoleTest {
  verso: 'max' | 'min'; soglie: Soglie | null; lift: boolean; scelte: boolean;
  /** Il livello più alto che il test dà (la caviglia si ferma ad Avanzato) */
  tetto: TestLivello;
  /** Misurato dal video: la misura dipende da telefono, luce e inquadratura */
  dalVideo: boolean;
}

export function regoleTest(testId: string, sesso?: Sesso | null): RegoleTest | null {
  const base = { lift: false, scelte: false, tetto: 'pro' as TestLivello, dalVideo: false };
  const v1 = testById(testId);
  if (v1) return { ...base, verso: 'max', soglie: soglieTest(v1.id, v1.soglie, sesso), scelte: !!v1.scelte };
  const v2 = testV2ById(testId);
  if (v2) return { ...base, verso: v2.verso, soglie: soglieTest(v2.id, v2.soglie, sesso), lift: !!v2.lift };
  const vid = testDaIdSalvato(testId);
  if (vid) {
    const s = SOGLIE_VIDEO[vid.test.id];
    const sv = s ? soglieDaVideo(sesso === 'F' ? s.F : s.M) : null;
    return { ...base, verso: vid.test.misura.verso, soglie: sv?.soglie ?? null, tetto: sv?.tetto ?? 'pro', dalVideo: true };
  }
  if (testId.startsWith('skill:')) return { ...base, verso: 'max', soglie: null };
  return null;
}

/** Il peso corporeo di un massimale: quello salvato nella riga, poi quello di adesso */
function pesoDellaRiga(r: RigaTest, pesoCorporeo: number | null | undefined): number | null {
  const d = r.dettaglio ?? {};
  const rap = Number(d.rapporto);
  if (Number.isFinite(rap) && rap > 0 && Number(r.valore) > 0) return Number(r.valore) / rap;
  const p = Number(d.peso_corporeo);
  if (Number.isFinite(p) && p > 0) return p;
  return pesoCorporeo && pesoCorporeo > 0 ? pesoCorporeo : null;
}

function livelloDaPunteggio(p: number): TestLivello {
  return p >= 80 ? 'pro' : p >= 60 ? 'avanzato' : p >= 40 ? 'intermedio' : 'base';
}

const arrotonda = (v: number) => (Math.abs(v) >= 20 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);

/**
 * Il progresso di un test dalle sue righe (dalla più recente). `pesoCorporeo` serve ai massimali salvati senza.
 * null se il test non c'è o non si classifica (i questionari a scelte hanno il livello ma niente record).
 */
export function progressoTest(testId: string, righe: RigaTest[], opts: { sesso?: Sesso | null; pesoCorporeo?: number | null } = {}): ProgressoTest | null {
  const regole = regoleTest(testId, opts.sesso);
  const mie = righe.filter((r) => r.test_id === testId && Number.isFinite(Number(r.valore)));
  if (!regole || mie.length === 0) return null;
  const { verso } = regole;
  const ultimoR = mie[0];
  const ultimo = Number(ultimoR.valore);
  const precedenteR = mie[1] ?? null;
  const precedente = precedenteR ? Number(precedenteR.valore) : null;

  // il valore che si confronta con le soglie: per i massimali il rapporto col peso corporeo
  const valoreSoglia = (r: RigaTest): number | null => {
    if (!regole.lift) return Number(r.valore);
    const peso = pesoDellaRiga(r, opts.pesoCorporeo);
    return peso ? Number(r.valore) / peso : null;
  };
  const punteggioDi = (r: RigaTest): number | null => {
    if (!regole.soglie) return null;
    const v = valoreSoglia(r);
    return v === null ? null : punteggioLivelli(regole.soglie, verso, v);
  };

  const iTetto = LIVELLI.indexOf(regole.tetto);
  const livelloDi = (p: number): TestLivello => LIVELLI[Math.min(LIVELLI.indexOf(livelloDaPunteggio(p)), iTetto)];
  const punteggio = punteggioDi(ultimoR);
  const livello = punteggio === null ? null : livelloDi(punteggio);
  let prossimo: ProgressoTest['prossimo'] = null;
  let barra: number | null = null;
  if (livello && regole.soglie && punteggio !== null) {
    const i = LIVELLI.indexOf(livello);
    if (i < iTetto) {
      const liv = LIVELLI[i + 1] as Exclude<TestLivello, 'base'>;
      let soglia = regole.soglie[liv];
      if (regole.lift) {
        const peso = pesoDellaRiga(ultimoR, opts.pesoCorporeo);
        soglia = peso ? soglia * peso : NaN;
      }
      if (Number.isFinite(soglia)) {
        const manca = verso === 'max' ? soglia - ultimo : ultimo - soglia;
        prossimo = { livello: liv, soglia: arrotonda(soglia), manca: arrotonda(Math.max(0, manca)) };
      }
      const base = [0, 40, 60, 80][i];
      barra = Math.min(1, Math.max(0, (punteggio - base) / (i === 0 ? 40 : 20)));
    } else barra = 1;
  }

  const prima = mie.slice(1).map((r) => Number(r.valore));
  const record = mie.reduce((b, r) => (meglio(Number(r.valore), b, verso) ? Number(r.valore) : b), ultimo);
  // «Nuovo record» solo se batte il migliore di prima di più dell'errore di misura (24/12); il record scritto si aggiorna sempre
  const miglioreDiPrima = prima.reduce<number | null>((b, v) => (b === null || meglio(v, b, verso) ? v : b), null);
  const nuovoRecord = !regole.scelte && miglioreDiPrima !== null && meglio(ultimo, miglioreDiPrima, verso)
    && Math.abs(ultimo - miglioreDiPrima) >= erroreDelTest(testId, miglioreDiPrima) - 1e-9;
  const miglioramento = !regole.scelte && precedente !== null ? arrotonda(verso === 'max' ? ultimo - precedente : precedente - ultimo) : null;
  const miglioramentoPct = miglioramento !== null && precedente ? Math.round((miglioramento / Math.abs(precedente)) * 100) : null;
  const dentroErrore = miglioramento !== null && miglioramento !== 0 && precedente !== null && Math.abs(ultimo - precedente) < erroreDelTest(testId, precedente) - 1e-9;
  const pPrec = precedenteR ? punteggioDi(precedenteR) : null;
  const livelloSalito = !!livello && pPrec !== null && LIVELLI.indexOf(livello) > LIVELLI.indexOf(livelloDi(pPrec));

  return {
    testId, volte: mie.length, ultimo, data: ultimoR.created_at ?? null, verso, livello, livelloMax: regole.tetto, dalVideo: regole.dalVideo, punteggio, prossimo, barra,
    record: regole.scelte ? ultimo : record, nuovoRecord, precedente, miglioramento, miglioramentoPct, dentroErrore, livelloSalito,
  };
}

/** Il progresso di tutti i test fatti (le righe dalla più recente) */
export function progressiTest(righe: RigaTest[], opts: { sesso?: Sesso | null; pesoCorporeo?: number | null } = {}): Record<string, ProgressoTest> {
  const out: Record<string, ProgressoTest> = {};
  for (const id of new Set(righe.map((r) => r.test_id))) {
    const p = progressoTest(id, righe, opts);
    if (p) out[id] = p;
  }
  return out;
}

/** Nome e unità di un test salvato (anche dal video), per le righe fuori dalla pagina dei test */
export function infoTest(testId: string): { nome: string; unita: string } {
  const v1 = testById(testId);
  if (v1) return { nome: v1.nome, unita: v1.unita };
  const v2 = testV2ById(testId);
  if (v2) return { nome: v2.nome, unita: v2.lift ? 'kg' : v2.unita };
  const vid = testDaIdSalvato(testId);
  if (vid) return { nome: `${vid.test.nome}${vid.lato ? (vid.lato === 'dx' ? ', destra' : ', sinistra') : ''}`, unita: vid.test.misura.unita };
  return { nome: testId, unita: '' };
}

/** Un numero all'italiana, con i decimali che servono */
export function numero(v: number, decimali?: number): string {
  if (decimali !== undefined) return v.toLocaleString('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali });
  return v.toLocaleString('it-IT', { maximumFractionDigits: Math.abs(v) >= 20 ? 1 : 2 });
}

/** L'unità da mettere dopo un numero */
export function unitaBreve(unita: string): string {
  switch (unita) {
    case 'reps': return 'ripetizioni';
    case 'secondi': return 's';
    case 'minuti': return "'";
    case 'giri': return 'giri';
    case 'punti': return 'punti';
    case '': return '';
    default: return unita;
  }
}
export const conUnita = (v: number, unita: string, decimali?: number) => {
  const u = unitaBreve(unita);
  return u === "'" ? `${numero(v, decimali)}'` : u === '°' ? `${numero(v, decimali)}°` : u ? `${numero(v, decimali)} ${u}` : numero(v, decimali);
};

/** «Ti mancano 3 ripetizioni per Avanzato» / «0,12 s in meno per Avanzato» / «Sei PRO». null senza livello */
export function fraseProssimo(p: ProgressoTest, unita: string): string | null {
  if (!p.livello) return null;
  if (!p.prossimo) return 'Sei al livello più alto';
  const nome = LIVELLO_NOME[p.prossimo.livello];
  if (p.prossimo.manca <= 0) return `Sei sulla soglia di ${nome}`;
  return p.verso === 'min'
    ? `${conUnita(p.prossimo.manca, unita)} in meno per ${nome}`
    : `Ti mancano ${conUnita(p.prossimo.manca, unita)} per ${nome}`;
}

/** «+2 ripetizioni dall'ultima volta» / «0,08 s in meno dall'ultima volta». null alla prima volta o se è uguale */
export function fraseMiglioramento(p: ProgressoTest, unita: string): string | null {
  if (p.miglioramento === null || p.miglioramento === 0) return null;
  if (p.dentroErrore) return 'Come l\'ultima volta: la differenza è troppo piccola per dirlo';
  const v = Math.abs(p.miglioramento);
  if (p.miglioramento > 0) {
    return p.verso === 'min' ? `${conUnita(v, unita)} in meno dall'ultima volta` : `+${conUnita(v, unita)} dall'ultima volta`;
  }
  // peggio: detto piano, una volta sola non dice niente
  return `L'ultima volta ${conUnita(p.precedente as number, unita)}: conta come va nel tempo`;
}

/** Il messaggio dopo aver salvato: livello raggiunto, record, quanto manca. Frasi corte, una dopo l'altra */
export function fraseDopoIlTest(p: ProgressoTest, unita: string): string {
  const parti: string[] = [];
  if (p.livelloSalito && p.livello) parti.push(`Livello ${LIVELLO_NOME[p.livello]} raggiunto`);
  if (p.nuovoRecord) {
    const m = p.miglioramento !== null && p.miglioramento > 0 ? ` (${p.verso === 'min' ? '−' : '+'}${conUnita(Math.abs(p.miglioramento), unita)})` : '';
    parti.push(`Nuovo record${m}`);
  }
  if (!parti.length && p.livello) parti.push(`Livello ${LIVELLO_NOME[p.livello]}`);
  if (p.prossimo) parti.push(fraseProssimo(p, unita) as string);
  return parti.length ? `${parti.join('. ')}.` : 'Salvato.';
}

/** I record delle ultime `giorni` (per la riga «I tuoi progressi»): test e data, dal più recente */
export function recordRecenti(progressi: Record<string, ProgressoTest>, oggi: Date, giorni = 28): ProgressoTest[] {
  const da = oggi.getTime() - giorni * 86_400_000;
  return Object.values(progressi)
    .filter((p) => p.nuovoRecord && p.data && new Date(p.data).getTime() >= da)
    .sort((a, b) => String(b.data).localeCompare(String(a.data)));
}
