/**
 * I test principali (22/12, Ste: «selezionare i principali test da tenere, che magari gli proponiamo anche in season
 * gestendo bene le cose, poi tutti gli altri andando avanti nelle settimane o quando ha tempo»; la lista è sua, in
 * docs/test-principali-proposta-2026-12.md). Modulo puro, test in tests/testPrincipali.test.ts.
 *
 * - I PRINCIPALI: sempre gli stessi, per tutti, anche in season. Si rifanno ogni `PRINCIPALI_OGNI_GIORNI`. Quelli
 *   mai fatti che si fanno dentro una seduta (forza a corpo libero, salto in lungo, T-test) entrano nelle sedute come i
 *   test per partire; gli altri (equilibrio, palleggi, muro, i test dal video) stanno in cima alla pagina dei test.
 * - GLI ALTRI: uno a settimana, il mai fatto o quello fatto da più tempo. Dentro una seduta se si può (`IN_SEDUTA`),
 *   oppure «Hai 10 minuti?» nei giorni senza seduta, lontano dalla partita (solo quelli a casa, fino a 10 minuti).
 */
import { addDays } from './trainingResoconto';

export const PRINCIPALI_OGNI_GIORNI = 28;
export const ALTRO_MINUTI_MAX = 10;

type Serve = 'sbarra' | 'muro' | 'campo' | 'box';

export interface TestPrincipale {
  /** la chiave della riga */
  chiave: string;
  nome: string;
  /** gli id salvati: l'equilibrio è destra e sinistra */
  ids: string[];
  dove: 'casa' | 'campo';
  /** si fa dal video (`/allenamento/test/video?test=…`) */
  video?: string;
  serve?: Serve;
  minuti: number;
  /** si può fare dentro una seduta (serie test) */
  inSeduta?: 'forza' | 'campo';
}

export const TEST_PRINCIPALI: TestPrincipale[] = [
  { chiave: 'push', nome: 'Piegamenti', ids: ['test-push'], dove: 'casa', minuti: 3, inSeduta: 'forza' },
  { chiave: 'pull', nome: 'Trazioni', ids: ['test-pull'], dove: 'casa', serve: 'sbarra', minuti: 3, inSeduta: 'forza' },
  { chiave: 'squat', nome: 'Squat', ids: ['test-squat'], dove: 'casa', minuti: 3, inSeduta: 'forza' },
  { chiave: 'bridge', nome: 'Ponte (bridge)', ids: ['test-bridge'], dove: 'casa', minuti: 3, inSeduta: 'forza' },
  { chiave: 'equilibrio', nome: 'Equilibrio a occhi chiusi, destra e sinistra', ids: ['test-fascia-eq-dx', 'test-fascia-eq-sx'], dove: 'casa', minuti: 3 },
  { chiave: 'palleggi-forte', nome: 'Palleggi, piede forte', ids: ['test-pall-forte'], dove: 'casa', minuti: 3 },
  { chiave: 'palleggi-debole', nome: 'Palleggi, piede debole', ids: ['test-pall-debole'], dove: 'casa', minuti: 3 },
  { chiave: 'muro-2tocchi', nome: 'Passaggi al muro a due tocchi', ids: ['test-muro-2tocchi'], dove: 'casa', serve: 'muro', minuti: 4 },
  { chiave: 'cmj', nome: 'Salto da fermo (CMJ), dal video', ids: ['video:cmj'], dove: 'casa', video: 'cmj', minuti: 4 },
  { chiave: 'drop-jump', nome: 'Drop jump, dal video', ids: ['video:drop_jump'], dove: 'casa', video: 'drop_jump', serve: 'box', minuti: 4 },
  { chiave: 'broad-jump', nome: 'Salto in lungo da fermo', ids: ['t2-broad-jump'], dove: 'campo', serve: 'campo', minuti: 6, inSeduta: 'campo' },
  { chiave: 'accelerazione', nome: 'Accelerazione 10 e 20 metri, dal video', ids: ['video:accelerazione', 'video:sprint_20'], dove: 'campo', video: 'accelerazione', serve: 'campo', minuti: 10 },
  { chiave: 't-test', nome: 'T-test', ids: ['t2-t-sprint'], dove: 'campo', serve: 'campo', minuti: 8, inSeduta: 'campo' },
];

/** Tutti gli id dei principali */
export const IDS_PRINCIPALI: ReadonlySet<string> = new Set(TEST_PRINCIPALI.flatMap((t) => t.ids));

export interface AltroTest { id: string; dove: 'casa' | 'campo'; minuti: number; video?: string; serve?: Serve; inSeduta?: 'forza' | 'campo'; inSeason?: boolean }

/**
 * Gli altri test, uno a settimana. Fuori i questionari (si chiedono da soli), i massimali in palestra (entrano nel
 * ri-test quando il lift è nel piano) e i test a una gamba che hanno già la coppia (si propone il destro, il sinistro
 * viene con lui). `inSeason: false` = resistenza e velocità lunga, che in season restano su richiesta con i guardrail.
 */
export const ALTRI_TEST: AltroTest[] = [
  { id: 'test-core', dove: 'casa', minuti: 3, inSeduta: 'forza' },
  { id: 'test-affondi', dove: 'casa', minuti: 4, inSeduta: 'forza' },
  { id: 'test-rdl', dove: 'casa', minuti: 3, inSeduta: 'forza' },
  { id: 'test-lombari', dove: 'casa', minuti: 3, inSeduta: 'forza' },
  { id: 'test-pall-testa', dove: 'casa', minuti: 3 },
  { id: 'test-piramide', dove: 'casa', minuti: 5 },
  { id: 'test-muro', dove: 'casa', minuti: 3, serve: 'muro' },
  { id: 'test-fascia-towel-fatica', dove: 'casa', minuti: 3 },
  { id: 't2-wall-sit', dove: 'casa', minuti: 4, inSeduta: 'campo' },
  { id: 't2-ankle-jump', dove: 'casa', minuti: 3, inSeduta: 'campo' },
  { id: 'video:pogo', dove: 'casa', minuti: 4, video: 'pogo' },
  { id: 'video:salto_una_gamba-dx', dove: 'casa', minuti: 5, video: 'salto_una_gamba' },
  { id: 'video:atterraggio_una_gamba-dx', dove: 'casa', minuti: 5, video: 'atterraggio_una_gamba', serve: 'box' },
  { id: 'video:caviglia-dx', dove: 'casa', minuti: 4, video: 'caviglia' },
  { id: 't2-broad-jump-dx', dove: 'campo', minuti: 6, serve: 'campo' },
  { id: 't2-tiri-traversa-forte', dove: 'campo', minuti: 8, serve: 'campo' },
  { id: 't2-passaggi-palo-forte', dove: 'campo', minuti: 8, serve: 'campo' },
  { id: 'video:lanciata', dove: 'campo', minuti: 10, video: 'lanciata', serve: 'campo', inSeason: false },
  { id: 't2-50m', dove: 'campo', minuti: 12, serve: 'campo', inSeason: false },
  { id: 't2-navetta-30', dove: 'campo', minuti: 12, serve: 'campo', inSeason: false },
  { id: 't2-1km', dove: 'campo', minuti: 15, serve: 'campo', inSeason: false },
];

export interface RigaRisultato { test_id: string; valore?: number | null; created_at?: string | null }
export type StatoPrincipale = 'mai' | 'da_rifare' | 'fatto';

const haAttrezzo = (serve: Serve | undefined, attrezzatura: readonly string[]) => {
  if (!serve || serve === 'box') return true; // il box: una panca o un gradino da 30 cm, li hanno tutti
  if (serve === 'sbarra') return attrezzatura.includes('sbarra') || attrezzatura.includes('palestra');
  return attrezzatura.includes(serve);
};

/** La data più recente (AAAA-MM-GG) tra le righe di questi id, o null */
function ultimaData(results: readonly RigaRisultato[], ids: readonly string[]): string | null {
  let d: string | null = null;
  for (const r of results) {
    if (!ids.includes(r.test_id) || !r.created_at) continue;
    const x = String(r.created_at).slice(0, 10);
    if (!d || x > d) d = x;
  }
  return d;
}

/** Un test con più id è fatto quando li ha tutti: l'equilibrio con un lato solo è ancora da fare */
function tuttiFatti(results: readonly RigaRisultato[], ids: readonly string[]): boolean {
  const fatti = new Set(results.map((r) => r.test_id));
  // i 20 m vengono solo con la linea dei 20: l'accelerazione basta
  return ids.filter((id) => id !== 'video:sprint_20').every((id) => fatti.has(id));
}

export interface PrincipaleConStato { test: TestPrincipale; stato: StatoPrincipale; data: string | null }

/** I principali che può fare con i suoi attrezzi, con lo stato: mai fatto, da rifare (oltre 4 settimane), fatto. */
export function statoPrincipali(results: readonly RigaRisultato[], opt: { oggi: string; attrezzatura: readonly string[] }): PrincipaleConStato[] {
  return TEST_PRINCIPALI.filter((t) => haAttrezzo(t.serve, opt.attrezzatura)).map((test) => {
    const data = ultimaData(results, test.ids);
    const stato: StatoPrincipale = !tuttiFatti(results, test.ids) || !data ? 'mai' : addDays(data, PRINCIPALI_OGNI_GIORNI) <= opt.oggi ? 'da_rifare' : 'fatto';
    return { test, stato, data };
  });
}

/** Gli id dei principali mai fatti che entrano nelle sedute (con i test per partire), nell'ordine della lista. */
export function principaliPerSedute(results: readonly RigaRisultato[], opt: { oggi: string; attrezzatura: readonly string[] }): string[] {
  return statoPrincipali(results, opt).filter((p) => p.stato === 'mai' && p.test.inSeduta).flatMap((p) => p.test.ids);
}

/** Il lunedì (AAAA-MM-GG) della settimana di una data */
function lunediDi(data: string): string {
  const d = new Date(`${data}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  return addDays(data, -dow);
}

/**
 * L'altro test della settimana: il mai fatto, o quello fatto da più tempo (almeno 4 settimane fa), con i suoi attrezzi
 * e, in season, non resistenza né velocità lunga. Null se questa settimana ne ha già fatto uno degli altri.
 * `dove`: 'seduta' = solo quelli che stanno in una seduta; 'casa' = solo a casa fino a 10 minuti («Hai 10 minuti?»).
 */
export function altroDellaSettimana(results: readonly RigaRisultato[], opt: { oggi: string; attrezzatura: readonly string[]; fase?: string | null; dove?: 'seduta' | 'casa' }): AltroTest | null {
  const idsAltri = new Set(ALTRI_TEST.flatMap((t) => [t.id, gemello(t.id)].filter((x): x is string => !!x)));
  const lunedi = lunediDi(opt.oggi);
  if (results.some((r) => idsAltri.has(r.test_id) && !!r.created_at && String(r.created_at).slice(0, 10) >= lunedi)) return null;
  const candidati = ALTRI_TEST.filter((t) => haAttrezzo(t.serve, opt.attrezzatura)
    && !(opt.fase === 'in_season' && t.inSeason === false)
    && (opt.dove !== 'seduta' || !!t.inSeduta)
    && (opt.dove !== 'casa' || (t.dove === 'casa' && t.minuti <= ALTRO_MINUTI_MAX)));
  let migliore: { t: AltroTest; data: string | null; i: number } | null = null;
  candidati.forEach((t, i) => {
    const data = ultimaData(results, [t.id, gemello(t.id)].filter((x): x is string => !!x));
    if (data && addDays(data, PRINCIPALI_OGNI_GIORNI) > opt.oggi) return;
    if (!migliore || (data ?? '') < (migliore.data ?? '') ) migliore = { t, data, i };
  });
  return (migliore as { t: AltroTest } | null)?.t ?? null;
}

/** Il lato sinistro dei test a una gamba proposti con il destro */
function gemello(id: string): string | null {
  return id.endsWith('-dx') ? `${id.slice(0, -3)}-sx` : null;
}
