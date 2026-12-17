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
 * I test dal video (`video:…`) non hanno soglie, tranne il drop jump con la scala PROVVISORIA della ricerca del 13/12
 * (docs/ricerca-test-salto-2026-12.md: sotto 1,5 basso, 2,0 livello professionistico, sopra 2,5 molto alto; costruita
 * sugli studi, non pubblicata così, da tarare): per gli altri solo record e miglioramenti.
 */
import { punteggioLivelli, testById, type TestLivello } from './trainingCatalog';
import { testV2ById } from './trainingTestsV2';
import { soglieTest, type Sesso } from './sesso';
import { testDaIdSalvato } from './testVideo';

type Soglie = { intermedio: number; avanzato: number; pro: number };

/** Soglie dei test dal video: solo dove la ricerca dà una scala. [proposta, da tarare con Ste] */
export const SOGLIE_VIDEO: Record<string, Soglie> = {
  drop_jump: { intermedio: 1.5, avanzato: 2.0, pro: 2.5 },
};

export const LIVELLI: TestLivello[] = ['base', 'intermedio', 'avanzato', 'pro'];
export const LIVELLO_NOME: Record<TestLivello, string> = { base: 'Base', intermedio: 'Intermedio', avanzato: 'Avanzato', pro: 'PRO' };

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
  /** Il livello è salito rispetto al risultato prima */
  livelloSalito: boolean;
}

const meglio = (a: number, b: number, verso: 'max' | 'min') => (verso === 'max' ? a > b : a < b);

/** Soglie, verso e trasformazione del valore per un test salvato. null = test che non si classifica (scala skill, sconosciuto) */
export function regoleTest(testId: string, sesso?: Sesso | null): { verso: 'max' | 'min'; soglie: Soglie | null; lift: boolean; scelte: boolean } | null {
  const v1 = testById(testId);
  if (v1) return { verso: 'max', soglie: soglieTest(v1.id, v1.soglie, sesso), lift: false, scelte: !!v1.scelte };
  const v2 = testV2ById(testId);
  if (v2) return { verso: v2.verso, soglie: soglieTest(v2.id, v2.soglie, sesso), lift: !!v2.lift, scelte: false };
  const vid = testDaIdSalvato(testId);
  if (vid) return { verso: vid.test.misura.verso, soglie: SOGLIE_VIDEO[vid.test.id] ?? null, lift: false, scelte: false };
  if (testId.startsWith('skill:')) return { verso: 'max', soglie: null, lift: false, scelte: false };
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

  const punteggio = punteggioDi(ultimoR);
  const livello = punteggio === null ? null : livelloDaPunteggio(punteggio);
  let prossimo: ProgressoTest['prossimo'] = null;
  let barra: number | null = null;
  if (livello && regole.soglie && punteggio !== null) {
    const i = LIVELLI.indexOf(livello);
    if (i < LIVELLI.length - 1) {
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
  const nuovoRecord = !regole.scelte && prima.length > 0 && prima.every((v) => meglio(ultimo, v, verso));
  const miglioramento = !regole.scelte && precedente !== null ? arrotonda(verso === 'max' ? ultimo - precedente : precedente - ultimo) : null;
  const miglioramentoPct = miglioramento !== null && precedente ? Math.round((miglioramento / Math.abs(precedente)) * 100) : null;
  const pPrec = precedenteR ? punteggioDi(precedenteR) : null;
  const livelloSalito = !!livello && pPrec !== null && LIVELLI.indexOf(livello) > LIVELLI.indexOf(livelloDaPunteggio(pPrec));

  return {
    testId, volte: mie.length, ultimo, data: ultimoR.created_at ?? null, verso, livello, punteggio, prossimo, barra,
    record: regole.scelte ? ultimo : record, nuovoRecord, precedente, miglioramento, miglioramentoPct, livelloSalito,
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
