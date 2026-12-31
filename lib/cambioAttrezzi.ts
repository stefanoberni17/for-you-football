/**
 * Il cambio di attrezzi su una seduta sola (Ste, 31/12: «ho la palestra, però un giorno non ce l'ho: devo poter passare
 * all'allenamento a casa, e in automatico cambia secondo gli attrezzi che ho»). Zero Claude: il contesto si costruisce con gli
 * attrezzi di oggi, i blocchi che esistono ancora si ricompongono da soli (forza, tecnica, resistenza), gli altri lasciano il
 * posto a quello che allena la stessa cosa. Ogni prova passa da `expandPiano` e dal validatore, con le altre sedute della
 * settimana già contate: partita, giorni di fila e tempo valgono come per un piano nuovo.
 */
import type { PlanItem, PlanSession, WeekPlan } from './trainingEngine';
import { validatePlan } from './trainingEngine';
import { bloccoById, type Blocco, type BloccoItem } from './trainingBlocks';
import { attrezziDisponibili, esercizioV2ById, type AttrezzaturaV2, type QualitaV2 } from './trainingCatalogV2';
import { esercizioById } from './trainingCatalog';
import { conProgressioni, expandPiano, preparaContextV2, validateCtxFor, type ContextV2 } from './trainingPlannerV2';
import { isForzaCompleta } from './trainingForza';
import { isParteAlta } from './trainingParteAlta';
import { isParteBassa, PB_RICHIAMO_ID } from './trainingParteBassa';
import { isKettlebell } from './trainingKettlebell';
import { isTecnicaComposta } from './trainingTecnicaComposta';
import { isResistenzaComposta } from './trainingResistenza';
import { APERTURA_IDS } from './trainingFascia';
import { RISC_VELOCITA_ID } from './trainingVelocita';
import { PRE_PARTITA_ID } from './trainingRulesV2';
import { ammessoDallaMemoria } from './trainingMemoriaBlocchi';
import { nomeBloccoAtleta } from './trainingLabels';
import { sedutaOriginale } from './attrezziOggi';

/** Cosa si può fare al posto di cosa, dalla più vicina. */
const AL_POSTO: Partial<Record<QualitaV2, readonly QualitaV2[]>> = {
  'forza-parte-alta': ['forza-parte-alta', 'core'],
  'forza-parte-bassa': ['forza-parte-bassa', 'forza-esplosiva', 'core'],
  'forza-esplosiva': ['forza-esplosiva', 'pliometria-intensiva', 'pliometria-estensiva', 'forza-parte-bassa', 'core'],
  velocita: ['velocita', 'pliometria-intensiva', 'pliometria-estensiva', 'forza-esplosiva', 'core'],
  'pliometria-intensiva': ['pliometria-intensiva', 'pliometria-estensiva', 'forza-esplosiva', 'core'],
  'pliometria-estensiva': ['pliometria-estensiva', 'pliometria-intensiva', 'core'],
  'resistenza-aerobica': ['resistenza-aerobica', 'resistenza-metabolico', 'core'],
  'resistenza-metabolico': ['resistenza-metabolico', 'resistenza-aerobica', 'core'],
  'resistenza-rsa': ['resistenza-rsa', 'resistenza-metabolico', 'resistenza-aerobica', 'core'],
  'fascia-prevenzione': ['fascia-prevenzione', 'mobilita-recupero', 'core'],
  'mobilita-recupero': ['mobilita-recupero', 'fascia-prevenzione'],
  core: ['core', 'fascia-prevenzione'],
};
const PALLA: readonly QualitaV2[] = ['tecnica-palleggi', 'tecnica-passaggi', 'tecnica-conduzione', 'tecnica-visione', 'tecnica-tiro'];
const alPostoDi = (q: QualitaV2): readonly QualitaV2[] => (q.startsWith('tecnica-') ? [q, ...PALLA.filter((x) => x !== q), 'fascia-prevenzione', 'mobilita-recupero', 'core'] : AL_POSTO[q] ?? [q]);
const PROVE_PER_QUALITA = 6;

export const CASA_LEGGERA_ID = 'casa-leggera';
/** La mezz'ora leggera di casa: per i giorni di palla o prima della partita, quando non ha né campo né attrezzi. */
export function bloccoCasaLeggera(conCore: boolean): Blocco {
  const it = (esercizio_id: string, serie: number, quantita: number, unita: BloccoItem['unita'], recupero_sec: number, nota: string, per_lato = false): BloccoItem =>
    ({ esercizio_id, nomeEverfit: esercizio_id, serie, quantita, unita, recupero_sec, schema: 'fisso', nota, ...(per_lato ? { perLato: true } : {}) });
  const items: BloccoItem[] = [
    it('risc-mobilita-libera', 1, 5, 'minuti', 0, 'Caviglie, anche, bacino, spalle: ampiezza crescente, mai forzata.'),
    it('fasc-toes-up-down', 2, 30, 'secondi', 20, 'Piano, un dito alla volta se ci riesci.', true),
    it('fasc-towel-curls', 2, 45, 'secondi', 30, 'Basta un asciugamano per terra.', true),
    it('fasc-fascia-arms-swing', 2, 30, 'secondi', 20, 'Sciolto, senza forzare.'),
    ...(conCore ? [it('core2-side-plank', 2, 20, 'secondi', 30, 'Leggero: ti fermi molto prima del limite.', true)] : []),
  ];
  return {
    id: CASA_LEGGERA_ID, nome: 'Leggera a casa: mobilità e piedi', nomeEverfit: 'Leggera a casa', famiglia: 'Leggera a casa',
    qualita: 'fascia-prevenzione', qualitaSet: { 'fascia-prevenzione': items.length }, livello: null, progressione: null, variante: 'short',
    durataMin: conCore ? 18 : 15, attrezzatura: [], inCoppia: false, items, completo: true, mancanti: [], tags: ['casa'],
    descrizione: 'Senza campo e senza attrezzi: mobilità, piedi e poco core.', senzaScarico: true,
  };
}

/** Corse segnate «campo» nel catalogo, che si fanno anche su strada o al parco (Ste, 26/10). */
const CORSA_OVUNQUE = new Set(['met-allungo', 'aer-fartlek', 'risc-corsa-lenta']);

/** L'esercizio si fa con questi attrezzi? */
export function siFaCon(it: Pick<PlanItem, 'esercizio_id'>, attrezzatura: readonly string[]): boolean {
  if (CORSA_OVUNQUE.has(it.esercizio_id)) return true;
  const v2 = esercizioV2ById(it.esercizio_id);
  if (v2) return attrezziDisponibili(attrezzatura).has(v2.attrezzatura as AttrezzaturaV2);
  const v1 = esercizioById(it.esercizio_id);
  return !v1 || v1.area !== 'tirata' || attrezzatura.includes('sbarra') || attrezzatura.includes('palestra');
}

/** Errori della settimana da riempire o sul totale: qui si cambia una seduta con una simile, non si rifà la settimana. */
const dellaSettimana = (e: string) => /^(obiettivo |settimana equilibrata|manca |l'atleta ha chiesto \d+ giornate|\d+ giornate con blocchi fisici|carico settimanale|preparazione con la squadra)/.test(e);

export interface EsitoCambio { seduta: PlanSession | null; invariata?: boolean; righe: string[]; violazioni: string[] }

/** `ctx` va costruito con gli attrezzi di oggi (`loadContextV2(userId, livello, attrezzatura)`). */
export function cambiaAttrezzi(ctx: ContextV2, plan: WeekPlan, giorno: number, setup: readonly string[]): EsitoCambio {
  const attuale = plan.sedute.find((s) => s.giorno === giorno);
  if (!attuale) return { seduta: null, righe: [], violazioni: ['nessuna seduta in quel giorno'] };
  const prima = sedutaOriginale(attuale);
  if (!prima.blocchi?.length) return { seduta: null, righe: [], violazioni: ['questa seduta non si può ricomporre'] };
  const oggi = ctx.setup.attrezzatura;
  // Con quello che ha si fa già tutto (e non ha niente in più del solito): non si tocca
  const inPiu = oggi.some((a) => !setup.includes(a));
  const blocchiOk = prima.blocchi.every((b) => { const x = bloccoById(b.id); return !x || x.attrezzatura.every((a) => attrezziDisponibili(oggi).has(a)); })
    && (oggi.includes('campo') || !setup.includes('campo') || !prima.blocchi.some((b) => isTecnicaComposta(b.id)))
    && (oggi.includes('muro') || !setup.includes('muro') || !prima.blocchi.some((b) => isTecnicaComposta(b.id)));
  if (!inPiu && blocchiOk && prima.items.every((it) => siFaCon(it, oggi))) return { seduta: prima, invariata: true, righe: [], violazioni: [] };

  // Le altre sedute della settimana contano nei controlli; il tempo resta quello della seduta di prima
  preparaContextV2(ctx, 'attrezzi di oggi', { durataMax: Math.min(ctx.maxDurata, Math.max(30, prima.durata_min + 5)), seduteFatte: plan.sedute.filter((s) => s.giorno !== giorno) });
  ctx.vincoli = { durataMax: ctx.vincoli.durataMax };
  ctx.daRecuperare = [];
  const vctx = { ...validateCtxFor(ctx), oggiDow: undefined };
  const leggeri = prima.blocchi.filter((b) => b.leggero).map((b) => b.id);
  const prova = (ids: string[]) => {
    const { plan: p, errors } = expandPiano({ sedute: [{ giorno, titolo: prima.titolo, blocchi: ids, leggeri: leggeri.filter((id) => ids.includes(id)) }] }, ctx);
    const s = p.sedute[0];
    return { seduta: s, plan: p, errori: [...errors, ...(s ? validatePlan({ sedute: [s] }, vctx) : ['seduta vuota'])].filter((e) => !dellaSettimana(e)) };
  };

  const disponibili = new Map(ctx.blocchi.map((b) => [b.id, b]));
  const facoltativo = (id: string) => APERTURA_IDS.has(id) || id === RISC_VELOCITA_ID;
  const scelti: string[] = [];
  const righe: string[] = [];
  const nomeDi = (b: { nome: string }) => `«${nomeBloccoAtleta(b.nome)}»`;
  const originali = prima.blocchi;
  let tollerati: string[] = [];
  // Prima i blocchi che ci sono ancora (con gli esercizi di oggi), poi i sostituti
  for (const b of originali) if (disponibili.has(b.id) && !facoltativo(b.id)) scelti.push(b.id);
  if (scelti.length) tollerati = prova(scelti).errori; // quello che la seduta aveva già non ferma il cambio
  const candidati = (q: QualitaV2, minuti: number, kb: boolean): Blocco[] => {
    if (q.startsWith('tecnica-') && !oggi.includes('campo')) return []; // la palla vuole spazio
    const rango = (x: Blocco) => (x.famiglia === 'Seduta di forza' ? 0 : isParteAlta(x.id) || isParteBassa(x.id) || isResistenzaComposta(x.id) || isTecnicaComposta(x.id) ? 1 : 2);
    const livello = ctx.v2.livelloPerQualita?.[q] ?? ctx.v2.livello;
    return ctx.blocchi.filter((x) => x.qualita === q && !facoltativo(x.id) && x.id !== PRE_PARTITA_ID && x.id !== PB_RICHIAMO_ID && (kb || !isKettlebell(x.id)) && !scelti.includes(x.id) && ammessoDallaMemoria(ctx.memoria, x))
      .sort((x, y) => rango(x) - rango(y) || Number(x.livello !== livello) - Number(y.livello !== livello) || Math.abs(x.durataMin - minuti) - Math.abs(y.durataMin - minuti))
      .slice(0, PROVE_PER_QUALITA);
  };
  const sostituisci = (q: QualitaV2, minuti: number, kb: boolean): Blocco | null => {
    for (const altra of alPostoDi(q)) for (const x of candidati(altra, minuti, kb)) {
      const r = prova([...scelti, x.id]);
      if (r.seduta && !r.errori.some((e) => !tollerati.includes(e))) { scelti.push(x.id); return x; }
    }
    return null;
  };
  for (const b of originali) {
    if (facoltativo(b.id) || scelti.includes(b.id)) continue;
    // Tutto il corpo in una seduta: senza quella composta servono le gambe e la parte alta
    const qualita: QualitaV2[] = isForzaCompleta(b.id) ? ['forza-parte-bassa', 'forza-parte-alta'] : [b.qualita as QualitaV2];
    const nuovi = qualita.map((q) => sostituisci(q, b.durataMin / qualita.length, isKettlebell(b.id))).filter((x): x is Blocco => !!x);
    righe.push(nuovi.length ? `${nomeDi(b)}: al suo posto ${nuovi.map(nomeDi).join(' e ')}.` : `${nomeDi(b)}: con quello che hai non si può fare, si salta.`);
  }
  if (!scelti.length) for (const conCore of [true, false]) {
    ctx.blocchi = [...ctx.blocchi.filter((b) => b.id !== CASA_LEGGERA_ID), bloccoCasaLeggera(conCore)];
    if (prova([CASA_LEGGERA_ID]).errori.length) continue;
    scelti.push(CASA_LEGGERA_ID);
    righe.splice(0, righe.length, 'Con quello che hai questa seduta non si può fare: al suo posto una leggera a casa, mobilità e piedi.');
    break;
  }
  if (!scelti.length) return { seduta: null, righe, violazioni: ['con questi attrezzi non trovo niente che alleni la stessa cosa in questo giorno'] };

  const esito = prova(scelti);
  const nuovi = esito.errori.filter((e) => !tollerati.includes(e));
  if (!esito.seduta || nuovi.length) return { seduta: null, righe, violazioni: nuovi.length ? nuovi : ['seduta vuota'] };
  const finale = conProgressioni({ ...esito.plan, sedute: [esito.seduta] }, ctx, vctx).sedute[0];
  const fuori = finale.items.find((it) => !siFaCon(it, oggi));
  if (fuori) return { seduta: null, righe, violazioni: [`"${fuori.esercizio_id}" chiede un attrezzo che oggi non c'è`] };
  for (const b of originali) if (disponibili.has(b.id) && !facoltativo(b.id)) {
    const di = (s: PlanSession) => new Set(s.items.filter((it) => it.blocco_id === b.id).map((it) => it.esercizio_id));
    const vecchi = di(prima), ora = di(finale);
    if ([...vecchi].some((id) => !ora.has(id))) righe.unshift(`${nomeDi(b)}: stesso lavoro, con gli esercizi che puoi fare adesso.`);
  }
  return {
    seduta: {
      ...finale, giorno, titolo: prima.titolo, spiegazione: undefined,
      posticipata_da: prima.posticipata_da, spostata_da: prima.spostata_da, spostamenti: prima.spostamenti,
      recupero: prima.recupero, facoltativa: prima.facoltativa, avviso_partita: prima.avviso_partita,
      cambio_attrezzi: { attrezzi: [...oggi], righe, prima },
    },
    righe, violazioni: [],
  };
}
