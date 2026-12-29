/**
 * «Ho meno tempo» su una seduta sola (Ste, 9/11): 30, 45 o 60' invece di rifare la settimana. Puro, test in
 * tests/sedutaCorta.test.ts.
 *
 * Regola di Ste (24/12): «si tagliano gli esercizi meno importanti e si tengono quelli più pesanti, non bisogna diminuire
 * le ripetizioni, al massimo serie ed esercizi non importanti». Nell'ordine:
 *   1. via i facoltativi («togli» dal resoconto);
 *   2. via gli esercizi meno importanti, uno alla volta finché ci sta: prima core, fascia e mobilità che non sono il
 *      lavoro della seduta, poi il resto del lavoro leggero, poi le seconde varianti (la seconda spinta, la seconda tirata);
 *   3. solo se ancora non basta una serie in meno, a partire dall'ultimo esercizio, mai sotto 2;
 *   4. poi gli ultimi esercizi pesanti (ne restano almeno 2), e solo alla fine una serie sola.
 * Nelle giornate senza lavoro pesante (fascia, tecnica) conta altro (Ste, 26/12: «erano più importanti gli esercizi con la
 * palla e fascia oggi»: la seduta «Fascia e palla» a 30' perdeva tutto il blocco con la palla): escono prima lo stesso
 * esercizio ripetuto e il massaggio o la mobilità, poi il contorno, poi gli esercizi senza palla, per ultimi quelli con la
 * palla, sempre dal blocco (o dal tema) che ha ancora più minuti. Gli esercizi a tempo contano i minuti veri del player, destra
 * e sinistra comprese: la durata scritta sul blocco ne contava una sola (30' erano 44').
 * Le ripetizioni, i kg e il recupero non cambiano mai. L'apertura facoltativa sta già fuori dal tempo e resta saltabile dal
 * player. Vale solo per oggi, sul telefono: il piano salvato non cambia e non conta come rigenerazione. Le serie test restano.
 */
import type { PlanSession } from './trainingEngine';
import { durataForza, tagliaPerTempo } from './ruoliForza';
import { esercizioById } from './trainingCatalog';
import { esercizioV2ById } from './trainingCatalogV2';
import { esercizioAny, unitaItem } from './trainingExercise';
import { APERTURA_IDS } from './trainingFascia';
import { RPE_QUALITA } from './trainingLoad';
import { isPausaTraSerie } from './trainingResistenza';
import type { QualitaV2 } from './trainingCatalogV2';
import { RISC_VELOCITA_ID } from './trainingVelocita';

export const MINUTI_CORTA = [30, 45, 60] as const;
/** Finché si può nessun esercizio scende sotto queste serie, e restano almeno questi esercizi pesanti. */
export const SERIE_MIN_CORTA = 2;
export const PESANTI_MIN_CORTA = 2;

/** Quello che serve di un item (la pagina della seduta ha il suo tipo). */
export interface ItemCorto {
  esercizio_id: string; blocco_id?: string; facoltativo?: string; test_in_seduta?: unknown; serie: number; quantita: number; recupero_sec: number;
  schema?: string; emom_gruppo?: string; per_lato?: boolean; lato_extra?: string; nota?: string; adattamento?: string; ruolo?: string; unita?: 'reps' | 'secondi' | 'minuti' | 'metri';
}

export interface SedutaCorta<T extends ItemCorto = ItemCorto> {
  items: T[];
  blocchiTolti: string[];
  durataMin: number;
  righe: string[];
}

type Seduta<T> = Pick<PlanSession, 'durata_min' | 'blocchi'> & { items: T[] };

const isApertura = (id?: string) => !!id && APERTURA_IDS.has(id);

/** Le durate che si possono scegliere per questa seduta: solo quelle sotto la sua durata. */
export function minutiPossibili(s: Pick<PlanSession, 'durata_min'>): number[] {
  return MINUTI_CORTA.filter((m) => m < s.durata_min - 5);
}

/** Gruppo dell'esercizio: qualità del catalogo v2 o area delle scale (la seconda spinta è una variante della prima). */
function qualitaItem(id: string): { qualita: string; gruppo: string } {
  const v1 = esercizioById(id);
  if (v1) {
    const a = v1.area;
    const q = a === 'spinta' || a === 'tirata' ? 'forza-parte-alta' : a === 'squat' || a === 'affondi' || a === 'rdl' || a === 'bridge' ? 'forza-parte-bassa'
      : a === 'core' || a === 'laterale' || a === 'lombari' ? 'core' : 'altro';
    return { qualita: q, gruppo: a };
  }
  const q = esercizioV2ById(id)?.qualita ?? 'altro';
  return { qualita: q, gruppo: `v2:${id}` };
}
/** Il lavoro pesante: quello che resta per ultimo. */
const PESANTI = new Set<string>(['forza-parte-alta', 'forza-parte-bassa', 'forza-esplosiva', 'pliometria-intensiva', 'velocita', 'resistenza-aerobica', 'resistenza-metabolico', 'resistenza-rsa']);

/** Minuti stimati di un item (solo per dividere la durata del blocco tra i suoi esercizi). */
function pesoTempo(it: ItemCorto): number {
  if (it.schema === 'emom') return it.serie * 60;
  const ex = esercizioAny(it.esercizio_id);
  const u = unitaItem(it, ex);
  const lavoro = u === 'minuti' ? it.quantita * 60 : u === 'secondi' ? it.quantita : 40;
  return it.serie * (lavoro * (it.per_lato ? 2 : 1) + it.recupero_sec);
}

/** Minuti di una serie dal cronometro del player (solo esercizi a tempo): sotto questi non si va. */
function minutiCronometro(it: ItemCorto): number {
  if (it.schema === 'emom') return 0;
  const u = unitaItem(it, esercizioAny(it.esercizio_id));
  if (u !== 'secondi' && u !== 'minuti') return 0;
  return ((u === 'minuti' ? it.quantita * 60 : it.quantita) * (it.per_lato ? 2 : 1) + it.recupero_sec) / 60;
}
const conPalla = (id: string, qualita: string) => qualita.startsWith('tecnica-') || /pallina|palla|palleggi/.test(id);
const massaggioOMobilita = (id: string, qualita: string) => id.startsWith('risc-') || qualita === 'mobilita-recupero';

/** La seduta di forza a giri (Ste, 28/12): 60' tutta, 45' senza giro leggero e un contorno, 30' solo i core e una potenza. */
function corta<T extends ItemCorto>(s: Seduta<T>, minuti: number): SedutaCorta<T> {
  const apertura = s.items.filter((it) => isApertura(it.blocco_id));
  const lavoro = s.items.filter((it) => !isApertura(it.blocco_id));
  const minutiDi = (xs: readonly T[]) => durataForza(xs.map((it) => ({ ...it, unita: unitaItem(it, esercizioAny(it.esercizio_id)) as 'reps', perLato: it.per_lato })));
  const k = s.durata_min / Math.max(1, minutiDi(lavoro)); // la stima si aggancia alla durata scritta sulla seduta
  const items = tagliaPerTempo(lavoro, minuti + 1, (xs) => minutiDi(xs) * k);
  const via = (r: string) => lavoro.filter((it) => it.ruolo === r).length - items.filter((it) => it.ruolo === r).length;
  const tolte = [via('leggera') && 'il giro leggero', via('volume') && 'il volume', via('contorno') && (items.some((it) => it.ruolo === 'contorno') ? 'un esercizio di contorno' : 'il contorno'),
    via('riscaldamento') && 'le tenute del riscaldamento', via('massimale') && 'la seconda massimale', via('potenza') && 'la potenza'].filter(Boolean);
  const blocchiTolti = (s.blocchi ?? []).filter((b) => !isApertura(b.id) && lavoro.some((it) => it.blocco_id === b.id) && !items.some((it) => it.blocco_id === b.id)).map((b) => b.id);
  return { items: [...apertura, ...items], blocchiTolti, durataMin: Math.max(1, Math.round(minutiDi(items) * k)),
    righe: [`Oggi salti ${tolte.join(', ')}.`, 'Restano gli esercizi principali, con gli stessi chili e le stesse ripetizioni.'] };
}

export function accorciaSeduta<T extends ItemCorto>(s: Seduta<T>, minuti: number, nomeBlocco: (nome: string) => string = (n) => n): SedutaCorta<T> | null {
  if (!(minuti > 0) || s.durata_min <= minuti) return null;
  if (s.items.some((it) => it.ruolo)) return corta(s, minuti);
  const righe: string[] = [];
  const blocchi = (s.blocchi ?? []).filter((b) => !isApertura(b.id));

  // Minuti di UNA serie di ogni item: la durata del blocco divisa tra i suoi esercizi
  const attivi = s.items.filter((it) => !isApertura(it.blocco_id));
  const perSerie = new Map<T, number>();
  const gruppi = new Map<string, T[]>();
  for (const it of attivi) { const k = blocchi.some((b) => b.id === it.blocco_id) ? it.blocco_id! : ''; gruppi.set(k, [...(gruppi.get(k) ?? []), it]); }
  const noti = blocchi.filter((b) => gruppi.has(b.id)).reduce((a, b) => a + b.durataMin, 0);
  for (const [k, its] of gruppi) {
    const durataBlocco = k ? blocchi.find((b) => b.id === k)!.durataMin : Math.max(0, s.durata_min - noti);
    const tot = its.reduce((a, it) => a + pesoTempo(it), 0) || 1;
    for (const it of its) perSerie.set(it, (durataBlocco * pesoTempo(it)) / tot / Math.max(1, it.serie));
  }
  const serie = new Map<T, number>(attivi.map((it) => [it, it.serie]));
  const scala = s.durata_min / ([...perSerie].reduce((a, [it, m]) => a + m * it.serie, 0) || 1);
  for (const [it, m] of perSerie) perSerie.set(it, Math.max(m * scala, minutiCronometro(it)));
  const senzaExtra = new Set<T>(); // la serie in più sul lato debole, tolta prima di un esercizio intero
  const extra = (it: T) => (it.lato_extra && !senzaExtra.has(it) ? (perSerie.get(it) ?? 0) / 2 : 0);
  const durata = () => [...serie].reduce((a, [it, n]) => a + n * (perSerie.get(it) ?? 0) + extra(it), 0);
  const sta = () => durata() <= minuti + 1;

  // Il lavoro della seduta: il blocco più pesante (a parità il primo)
  const peso = (q: string) => RPE_QUALITA[q as QualitaV2] ?? 5;
  const principale = blocchi.filter((b) => b.id !== RISC_VELOCITA_ID).sort((a, b) => peso(b.qualita) - peso(a.qualita))[0];
  const fisso = (it: T) => !!it.test_in_seduta || it.blocco_id === RISC_VELOCITA_ID || (it.schema === 'emom' && !!it.emom_gruppo);
  const visti = new Set<string>();
  /** 3 = pesante (primo del suo gruppo) · 2 = seconda variante pesante · 1 = lavoro leggero della seduta · 0 = contorno. */
  const importanza = new Map<T, number>();
  // Giornata leggera: 0 = ripetuto, massaggio, mobilità · 1 = contorno · 2 = lavoro senza palla · 3 = con la palla
  const leggera = !PESANTI.has(principale?.qualita ?? '') && !attivi.some((it) => PESANTI.has(qualitaItem(it.esercizio_id).qualita));
  const giaVisti = new Set<string>();
  for (const it of attivi) {
    const { qualita, gruppo } = qualitaItem(it.esercizio_id);
    if (leggera) {
      const ripetuto = giaVisti.has(it.esercizio_id); giaVisti.add(it.esercizio_id);
      const diScarico = principale?.qualita === 'mobilita-recupero';
      importanza.set(it, ripetuto || (!diScarico && massaggioOMobilita(it.esercizio_id, qualita)) ? 0
        : principale?.id === 'te-tiro' ? (qualita === 'tecnica-tiro' ? 3 : 2) // nei tiri escono prima passaggi e dribbling (Ste, 26/10)
        : conPalla(it.esercizio_id, qualita) ? 3
        : principale && qualita !== principale.qualita && it.blocco_id !== principale.id ? 1 : 2);
      continue;
    }
    const delPrincipale = !principale || it.blocco_id === principale.id;
    if (PESANTI.has(qualita)) { importanza.set(it, visti.has(gruppo) || !delPrincipale ? 2 : 3); visti.add(gruppo); }
    else importanza.set(it, delPrincipale && !PESANTI.has(principale?.qualita ?? '') ? 1 : 0);
  }
  const tolti: T[] = [];
  const togli = (it: T) => { serie.delete(it); tolti.push(it); };

  // 1. i facoltativi
  for (const it of attivi) if (it.facoltativo === 'togli' && !it.test_in_seduta) togli(it);
  // 2. i meno importanti, dall'ultimo
  const restano = () => attivi.filter((it) => serie.has(it));
  const inUsoReale = () => restano().filter((it) => it.blocco_id !== RISC_VELOCITA_ID && !isPausaTraSerie(it.esercizio_id));
  /** Da dove togliere: nelle giornate pesanti dall'ultimo; in quelle leggere dal tema (o dal blocco) con più minuti. */
  const prossimo = (livello: number): T | undefined => {
    const cand = restano().reverse().filter((x) => importanza.get(x) === livello && !fisso(x));
    if (!leggera || livello === 0) return cand[0];
    const tema = (x: T) => { const q = qualitaItem(x.esercizio_id).qualita; return q.startsWith('tecnica-') ? q : x.blocco_id ?? ''; };
    const minutiTema = (x: T) => restano().filter((y) => tema(y) === tema(x)).reduce((a, y) => a + serie.get(y)! * perSerie.get(y)!, 0);
    return cand.sort((a, b) => minutiTema(b) - minutiTema(a))[0];
  };
  for (const livello of leggera ? [0, 1, 2, 3] : [0, 1, 2]) {
    while (!sta()) {
      const it = prossimo(livello);
      if (!it || inUsoReale().length <= PESANTI_MIN_CORTA) break;
      togli(it);
    }
    if (livello === 0 && !sta()) for (const it of restano()) if (it.lato_extra) senzaExtra.add(it);
  }
  // Il riscaldamento degli sprint serve solo se gli sprint ci sono ancora
  if (!restano().some((it) => qualitaItem(it.esercizio_id).qualita === 'velocita' && it.blocco_id !== RISC_VELOCITA_ID) && restano().some((it) => it.blocco_id !== RISC_VELOCITA_ID)) {
    for (const it of restano()) if (it.blocco_id === RISC_VELOCITA_ID && tolti.length) togli(it);
  }
  // 3-4. una serie in meno alla volta (mai sotto il minimo), poi gli ultimi pesanti, poi una serie sola
  const menoSerie = (minimo: number) => {
    while (!sta()) {
      let tolto = false;
      for (const it of restano().reverse()) {
        if (sta()) break;
        const n = serie.get(it)!;
        if (it.test_in_seduta || it.blocco_id === RISC_VELOCITA_ID || n <= minimo) continue;
        if (it.schema === 'emom' && it.emom_gruppo) { // un giro in meno per tutto il circuito
          for (const x of restano()) if (x.emom_gruppo === it.emom_gruppo && serie.get(x)! >= n) serie.set(x, n - 1);
        } else serie.set(it, n - 1);
        tolto = true;
      }
      if (!tolto) break;
    }
  };
  menoSerie(SERIE_MIN_CORTA);
  while (!sta() && inUsoReale().length > PESANTI_MIN_CORTA) {
    const it = restano().reverse().find((x) => !fisso(x));
    if (!it) break;
    togli(it);
  }
  menoSerie(1);
  // Avanzano minuti (l'ultimo tolto era lungo): rientra il più importante che ci sta, con le sue serie
  if ([...serie].every(([it, n]) => n === it.serie)) {
    const rimetti = tolti.filter((it) => it.facoltativo !== 'togli' && it.blocco_id !== RISC_VELOCITA_ID && restano().some((x) => x.blocco_id === it.blocco_id)).reverse()
      .sort((a, b) => importanza.get(b)! - importanza.get(a)!);
    for (const it of rimetti) if (durata() + it.serie * perSerie.get(it)! + extra(it) <= minuti + 1) { serie.set(it, it.serie); tolti.splice(tolti.indexOf(it), 1); }
  }
  // Una pausa tra le serie senza niente dopo non serve
  const lista = restano();
  lista.forEach((it, i) => { if (isPausaTraSerie(it.esercizio_id) && (!lista[i + 1] || lista[i + 1].blocco_id !== it.blocco_id)) serie.delete(it); });

  const items = s.items.filter((it) => isApertura(it.blocco_id) || serie.has(it)).map((it) => {
    const n = serie.get(it);
    if (n === undefined || (n === it.serie && !senzaExtra.has(it))) return it;
    return { ...it, serie: n, ...(senzaExtra.has(it) ? { lato_extra: undefined, ...(it.adattamento === 'lato' ? { adattamento: undefined, nota: undefined } : {}) } : {}) };
  });
  const blocchiTolti = blocchi.filter((b) => s.items.some((it) => it.blocco_id === b.id) && !items.some((it) => it.blocco_id === b.id)).map((b) => b.id);
  for (const id of blocchiTolti) righe.push(`Oggi salti: ${nomeBlocco(blocchi.find((b) => b.id === id)!.nome)}.`);
  const ancora = new Set(items.map((it) => it.esercizio_id));
  const ripetuti = [...new Set(tolti.filter((it) => ancora.has(it.esercizio_id)).map((it) => esercizioAny(it.esercizio_id)?.nome ?? it.esercizio_id))];
  const singoli = [...new Set(tolti.filter((it) => !ancora.has(it.esercizio_id)).filter((it) => !blocchiTolti.includes(it.blocco_id ?? '') && !isPausaTraSerie(it.esercizio_id)).map((it) => esercizioAny(it.esercizio_id)?.nome ?? it.esercizio_id))];
  if (singoli.length > 4) righe.push(`Via ${singoli.length} esercizi meno importanti, restano ${leggera ? 'quelli che contano di più oggi' : 'quelli più pesanti'}.`);
  else if (singoli.length) righe.push(`Via ${singoli.length === 1 ? 'l\'esercizio meno importante' : 'gli esercizi meno importanti'}: ${singoli.join(', ')}.`);
  if (ripetuti.length) righe.push(`Una volta sola invece di più: ${ripetuti.join(', ')}.`);
  const conMeno = [...serie].filter(([it, n]) => n < it.serie).length;
  righe.push(conMeno ? `Qualche serie in meno su ${conMeno === 1 ? 'un esercizio' : `${conMeno} esercizi`}, le ripetizioni restano quelle.` : 'Sul resto serie e ripetizioni restano piene.');
  return { items, blocchiTolti, durataMin: Math.max(1, Math.round(durata())), righe };
}
