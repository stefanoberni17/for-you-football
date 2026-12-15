/**
 * I test dal video nel Corpo (14/12, Ste: «andiamo avanti con tutto»; la ricerca in docs/ricerca-test-salto-2026-12.md
 * e docs/ricerca-atterraggio-caviglia-2026-12.md). Modulo puro: cosa sono, come si gira il video, cosa si salva.
 *
 * Si salvano come gli altri test (`training_test_results`), con il dettaglio dell'analisi nel JSON:
 * - l'equilibrio a occhi chiusi nel test che c'era già (`test-fascia-eq-dx/sx`, i secondi): il video lo misura;
 * - gli altri in righe `video:<test>` (`-dx` / `-sx` per lato), con il livello `video`: fuori dal rombo, dai livelli e
 *   dal planner finché Ste non decide le soglie (il Campo è congelato per le regole nuove).
 */
import type { Punto, TestSalto } from './analisiSalti';
import type { TestCorsa } from './corsaVideo';
import type { Tenuta } from './tenuteVideo';
import { vistaDi } from './movimentoSalti';

export type IdTestVideo = 'drop_jump' | 'pogo' | 'salto_una_gamba' | 'atterraggio_una_gamba' | 'equilibrio' | 'caviglia' | 'accelerazione' | 'lanciata' | 'plank' | 'wall_sit' | 'affondo_iso';
export type Lato = 'dx' | 'sx';

export interface TestVideo {
  id: IdTestVideo;
  nome: string;
  /** cosa misura, in una riga */
  cosa: string;
  /** il telefono: di lato o di fronte */
  vista: 'lato' | 'fronte';
  /** si fa per gamba */
  perLato: boolean;
  /** quanto dura la registrazione in app (secondi) */
  secondi: number;
  /** dove mettere il telefono */
  telefono: string;
  /** la distanza dal telefono, per il disegno */
  distanza: string;
  /** come si fa */
  passi: string[];
  /** il numero principale che si salva, e come leggerlo */
  misura: { nome: string; unita: string; verso: 'max' | 'min'; decimali: number; leggi: string };
  /** il test di salto da analizzare (null = equilibrio, caviglia o corsa, con la loro analisi) */
  salto: TestSalto | null;
  /** servono i tempi a terra giusti: meglio 60 fotogrammi al secondo o il Rallentatore */
  tempiFini: boolean;
  /** lo spazio libero da lasciare sopra la testa e sotto i piedi nella posizione di partenza, in altezze del corpo
   *  (14/12, Ste: «nei salti di fronte dalla partenza uno cade in avanti e salta in alto, quindi prende più
   *  inquadratura»): verso il telefono diventa più grande, in volo la testa sale, scendendo dal box i piedi scendono */
  spazio?: SpazioSalto;
  /** la corsa (14/12): si registra con la fotocamera del telefono, in orizzontale, e si toccano i cinesini */
  corsa?: TestCorsa;
  /** le tenute (14/12, «fatto bene?»): i secondi con la forma pulita e perché è finita */
  tenuta?: Tenuta;
  /** si registra con la fotocamera del telefono (anche in orizzontale), non con la registrazione guidata dell'app */
  fotocamera?: boolean;
  /** cosa deve stare nell'inquadratura: tutto il corpo (di solito) o solo gambe e piedi (la caviglia al muro) */
  inquadra?: 'gambe';
  /** il gruppo nell'elenco */
  gruppo: GruppoTestVideo;
}

export type GruppoTestVideo = 'Salti' | 'Equilibrio e caviglia' | 'Corsa' | 'Tenute: fatto bene?';
export const GRUPPI_TEST_VIDEO: GruppoTestVideo[] = ['Salti', 'Equilibrio e caviglia', 'Corsa', 'Tenute: fatto bene?'];

export interface SpazioSalto { sopra: number; sotto: number }

const TELEFONO_A_TERRA = 'Appoggia il telefono a terra (contro una scarpa o una borraccia), in verticale';

export const TEST_VIDEO: TestVideo[] = [
  {
    id: 'drop_jump', gruppo: 'Salti', distanza: '2-3 metri', nome: 'Drop jump', cosa: 'Quanto torni su per ogni frazione di secondo a terra: la molla delle gambe.',
    vista: 'fronte', perLato: false, secondi: 15, salto: 'drop_jump', tempiFini: true, spazio: { sopra: 0.3, sotto: 0.25 },
    telefono: `${TELEFONO_A_TERRA}, di fronte a te a 2-3 metri. Box e piedi sempre dentro, e spazio sopra la testa: scendendo vieni verso il telefono e poi salti.`,
    passi: ['Sali su un box di 30 cm, mani sui fianchi: la voce ti controlla lì, nella posizione di partenza.', 'Scendi con un passo, senza saltare giù.', 'Appena tocchi terra rimbalza in alto: il meno possibile a terra, il più in alto possibile.', 'Rifallo 3 volte, con qualche secondo tra uno e l\'altro.'],
    misura: { nome: 'RSI', unita: '', verso: 'max', decimali: 2, leggi: 'Altezza del salto diviso il tempo a terra: più alto è meglio.' },
  },
  {
    id: 'pogo', gruppo: 'Salti', distanza: '2-3 metri', nome: 'Pogo', cosa: 'Rigidità ed elasticità di caviglia e piede: quanto rimbalzi e quanto tieni.',
    vista: 'lato', perLato: false, secondi: 12, salto: 'pogo', tempiFini: true, spazio: { sopra: 0.15, sotto: 0.05 },
    telefono: `${TELEFONO_A_TERRA}, di lato a 2-3 metri. Tutto il corpo dentro.`,
    passi: ['Mani sui fianchi, ginocchia quasi tese.', 'Saltelli sulle punte, il più rapidi e alti possibile, 15-20 di fila.', 'Il tallone non tocca terra: la molla è la caviglia.'],
    misura: { nome: 'RSI medio', unita: '', verso: 'max', decimali: 2, leggi: 'Quanto torni su per ogni frazione di secondo a terra, in media: più alto è meglio.' },
  },
  {
    id: 'salto_una_gamba', gruppo: 'Salti', distanza: '2-3 metri', nome: 'Salto su una gamba', cosa: 'La spinta di ogni gamba, destra contro sinistra.',
    vista: 'fronte', perLato: true, secondi: 15, salto: 'salto_una_gamba', tempiFini: false, spazio: { sopra: 0.25, sotto: 0.1 },
    telefono: `${TELEFONO_A_TERRA}, di fronte a te a 2-3 metri, con spazio sopra la testa per il salto.`,
    passi: ['Su una gamba sola, mani sui fianchi.', 'Salta in alto sul posto 3 volte, con una pausa tra uno e l\'altro.', 'Poi un altro video con l\'altra gamba.'],
    misura: { nome: 'salto migliore', unita: 'cm', verso: 'max', decimali: 0, leggi: 'Calcolato dal tempo in volo.' },
  },
  {
    id: 'atterraggio_una_gamba', gruppo: 'Salti', distanza: '2-3 metri', nome: 'Atterraggio su una gamba', cosa: 'Il controllo all\'atterraggio di ogni gamba: quanto oscilli e quanto ci metti a fermarti.',
    vista: 'fronte', perLato: true, secondi: 15, salto: 'atterraggio_una_gamba', tempiFini: false, spazio: { sopra: 0.2, sotto: 0.25 },
    telefono: `${TELEFONO_A_TERRA}, di fronte a te a 2-3 metri. Box e piedi sempre dentro.`,
    passi: ['Sali su un box di 30 cm.', 'Scendi e atterra su una gamba sola, tieni la posizione 3 secondi.', 'Rifallo 3 volte, poi un altro video con l\'altra gamba.'],
    misura: { nome: 'oscillazione', unita: '%', verso: 'min', decimali: 1, leggi: 'Quanto si muove il bacino dopo l\'atterraggio, in % della gamba: più basso è meglio.' },
  },
  {
    id: 'equilibrio', gruppo: 'Equilibrio e caviglia', distanza: '2-3 metri', nome: 'Equilibrio a occhi chiusi', cosa: '60 secondi su una gamba a occhi chiusi: quanto tieni e quanto compensi.',
    vista: 'fronte', perLato: true, secondi: 70, salto: null, tempiFini: false,
    telefono: `${TELEFONO_A_TERRA}, di fronte a te a 2-3 metri, ben fermo: se si muove sembra che oscilli tu.`,
    passi: ['Scalzo, braccia lungo i fianchi.', 'Alza un piede, poi chiudi gli occhi e resta fermo 60 secondi.', 'Se perdi l\'equilibrio appoggia il piede, poi rialzalo e continua fino alla fine.', 'Poi un altro video con l\'altra gamba.'],
    misura: { nome: 'secondi', unita: 'secondi', verso: 'max', decimali: 0, leggi: 'In equilibrio prima di appoggiare il piede, su 60.' },
  },
  {
    id: 'caviglia', gruppo: 'Equilibrio e caviglia', distanza: '1-1,5 metri', inquadra: 'gambe', nome: 'Mobilità della caviglia', cosa: 'Quanto la tibia va avanti con il tallone a terra: il ginocchio al muro.',
    vista: 'lato', perLato: true, secondi: 25, salto: null, tempiFini: false,
    telefono: `${TELEFONO_A_TERRA}, di lato a 1-1,5 metri. Bastano gambe e piedi: la testa può restare fuori. La gamba davanti deve essere quella più vicina al telefono.`,
    passi: ['Scalzo, in affondo davanti a un muro: piede davanti a una spanna dal muro.', 'Porta il ginocchio verso il muro senza alzare il tallone, poi torna indietro.', 'Fallo 5 volte, con calma, arrivando ogni volta il più avanti che puoi.', 'Poi un altro video con l\'altra gamba davanti.'],
    misura: { nome: 'angolo della tibia', unita: '°', verso: 'max', decimali: 0, leggi: 'Quanto va avanti la tibia con il tallone a terra: più alto è meglio.' },
  },
  {
    id: 'accelerazione', gruppo: 'Corsa', distanza: '8-10 metri', nome: 'Accelerazione sui 10 metri', cosa: 'Quanto ci metti a 5 e 10 metri partendo da fermo.',
    vista: 'lato', perLato: false, secondi: 30, salto: null, tempiFini: true, corsa: 'accelerazione', fotocamera: true,
    telefono: 'Telefono in orizzontale, appoggiato a terra o a una borraccia, ben fermo, davanti al cinesino dei 5 m e a 8-10 metri dalla linea. Con lo 0,5× puoi stare più vicino. Devi vedere tutti e tre i cinesini, con qualche metro prima e dopo.',
    passi: ['Metti tre cinesini piatti (o tre segni a terra) in fila: 0, 5 e 10 metri.', 'Fai partire il video, vai al primo cinesino e fermati un secondo, in piedi, un piede avanti.', 'Parti quando vuoi, senza caricare all\'indietro, e corri forte sopra la linea dei cinesini fino a oltre i 10 metri.', 'Ferma il video, sceglilo qui e tocca i tre cinesini sul fotogramma.'],
    misura: { nome: 'tempo sui 10 m', unita: 'secondi', verso: 'min', decimali: 2, leggi: 'Dal primo movimento a quando il bacino passa i 10 metri: più basso è meglio. Non si confronta con le fotocellule, che partono quando tagli il raggio.' },
  },
  {
    id: 'lanciata', gruppo: 'Corsa', distanza: '8-10 metri', nome: 'Velocità lanciata', cosa: 'La tua velocità massima: 10 metri dopo la rincorsa.',
    vista: 'lato', perLato: false, secondi: 40, salto: null, tempiFini: true, corsa: 'lanciata', fotocamera: true,
    telefono: 'Telefono in orizzontale, appoggiato a terra o a una borraccia, ben fermo, davanti al cinesino dei 5 m e a 8-10 metri dalla linea. Con lo 0,5× puoi stare più vicino. Devi vedere tutti e tre i cinesini, con qualche metro prima e dopo.',
    passi: ['Tre cinesini piatti in fila a 0, 5 e 10 metri; un quarto segno 20 metri prima del primo, per la rincorsa.', 'Fai partire il video e vai al segno della rincorsa.', 'Accelera nei 20 metri, passa il primo cinesino già al massimo e tieni fino a oltre i 10 metri, sopra la linea dei cinesini.', 'Ferma il video, sceglilo qui e tocca i tre cinesini sul fotogramma.'],
    misura: { nome: 'velocità', unita: 'km/h', verso: 'max', decimali: 1, leggi: 'La velocità media nei 10 metri lanciati: è vicina alla tua velocità massima.' },
  },
  {
    id: 'plank', gruppo: 'Tenute: fatto bene?', distanza: '2-3 metri', nome: 'Plank', cosa: 'Quanto tieni il plank con il corpo in linea, e quando cede.',
    vista: 'lato', perLato: false, secondi: 240, salto: null, tempiFini: false, tenuta: 'plank', fotocamera: true,
    telefono: 'Telefono in orizzontale, appoggiato a terra, di lato a 2-3 metri: dalla testa ai piedi tutto dentro, anche da sdraiato.',
    passi: ['Fai partire il video e mettiti di lato al telefono.', 'Gomiti sotto le spalle, corpo in linea dai talloni alla testa: tieni più che puoi.', 'Quando il bacino cede e non riesci più a correggerlo, fermati e ferma il video.', 'Il tempo lo conto io dal video: non serve il cronometro.'],
    misura: { nome: 'secondi', unita: 'secondi', verso: 'max', decimali: 0, leggi: 'Con il corpo in linea: finisce quando il bacino scende o sale di più di 10° da come avevi cominciato.' },
  },
  {
    id: 'wall_sit', gruppo: 'Tenute: fatto bene?', distanza: '2-3 metri', nome: 'Wall sit', cosa: 'Quanto tieni la seduta al muro, e quando cede.',
    vista: 'lato', perLato: false, secondi: 240, salto: null, tempiFini: false, tenuta: 'wall_sit', fotocamera: true,
    telefono: 'Telefono appoggiato a terra, di lato a 2-3 metri: tutto il corpo dentro.',
    passi: ['Fai partire il video e mettiti con la schiena al muro, di lato al telefono.', 'Scendi finché le cosce sono parallele a terra e tieni più che puoi.', 'Quando non ce la fai più, alzati e ferma il video.', 'Il tempo lo conto io dal video: non serve il cronometro.'],
    misura: { nome: 'secondi', unita: 'secondi', verso: 'max', decimali: 0, leggi: 'Seduto al muro: finisce quando ti alzi, o il ginocchio si apre di più di 15° da come avevi cominciato.' },
  },
  {
    id: 'affondo_iso', gruppo: 'Tenute: fatto bene?', distanza: '2-3 metri', nome: 'Affondo isometrico', cosa: 'Quanto tieni l\'affondo fermo, per gamba, e quando cede.',
    vista: 'lato', perLato: true, secondi: 240, salto: null, tempiFini: false, tenuta: 'affondo_iso', fotocamera: true,
    telefono: 'Telefono appoggiato a terra, di lato a 2-3 metri: tutto il corpo dentro.',
    passi: ['Fai partire il video e mettiti di lato al telefono.', 'Affondo con la gamba scelta davanti: ginocchio davanti a 90°, quello dietro vicino a terra, busto dritto. Tieni più che puoi.', 'Quando non ce la fai più, alzati e ferma il video.', 'Poi un altro video con l\'altra gamba davanti.'],
    misura: { nome: 'secondi', unita: 'secondi', verso: 'max', decimali: 0, leggi: 'In affondo fermo: finisce quando ti alzi, o il ginocchio davanti si apre di più di 15° da come avevi cominciato.' },
  },
];

export const testVideoById = (id: string) => TEST_VIDEO.find((t) => t.id === id);

/** Dove si salva il risultato: equilibrio e tenute nei test del Campo che misurano la stessa cosa, gli altri in
 *  `video:<id>[-lato]` */
export function idSalvataggio(id: IdTestVideo, lato: Lato | null): string {
  if (id === 'equilibrio') return `test-fascia-eq-${lato ?? 'dx'}`;
  // le tenute nei test del Campo con lo stesso protocollo (quanti secondi con la forma pulita)
  if (id === 'plank') return 'test-core';
  if (id === 'wall_sit') return 't2-wall-sit';
  if (id === 'affondo_iso') return `t2-affondo-iso-${lato ?? 'dx'}`;
  return `video:${id}${lato ? `-${lato}` : ''}`;
}

/** Il test di un id salvato `video:…` (per lo storico) */
export function testDaIdSalvato(id: string): { test: TestVideo; lato: Lato | null } | null {
  const m = /^video:([a-z_]+?)(?:-(dx|sx))?$/.exec(id);
  if (!m) return null;
  const test = testVideoById(m[1]);
  return test ? { test, lato: (m[2] as Lato | undefined) ?? null } : null;
}

/** Si salva in un test del Campo che c'era già (con i suoi livelli): equilibrio e tenute */
export const inTestEsistente = (id: IdTestVideo) => !idSalvataggio(id, 'dx').startsWith('video:');

export const isIdVideo = (id: string) => testDaIdSalvato(id) != null;

export const latoTesto = (l: Lato) => (l === 'dx' ? 'destra' : 'sinistra');

/** Il numero da mostrare, con l'unità */
export function valoreTesto(t: TestVideo, v: number): string {
  const n = v.toLocaleString('it-IT', { minimumFractionDigits: t.misura.decimali, maximumFractionDigits: t.misura.decimali });
  return t.misura.unita === '' ? n : t.misura.unita === '%' || t.misura.unita === '°' ? `${n}${t.misura.unita === '%' ? ' %' : '°'}` : `${n} ${t.misura.unita === 'secondi' ? 's' : t.misura.unita}`;
}

/** Il controllo prima di registrare, sull'anteprima: tutto il corpo dentro, non troppo lontano, di lato o di fronte */
export const INQUADRATURA_MARGINE = 0.02;
/** Dalla testa ai piedi almeno così dell'altezza dell'immagine: nei video di Ste del 13/12 l'analisi andava già al 24 %, sotto (1807, 23 %) no */
export const INQUADRATURA_ALTEZZA_MIN = 0.25;
/** `frase` si legge sullo schermo, `voce` si dice ad alta voce: chi si mette in posizione è lontano e lo schermo non
 *  lo guarda (Ste, 14/12), quindi la voce parla dal suo punto di vista (si sposta lui, non il telefono) */
export interface Inquadratura { ok: boolean; frase: string; voce: string }
export function controlloInquadratura(p: Punto[] | null, W: number, H: number, vista: 'lato' | 'fronte', spazio?: SpazioSalto, soloGambe = false): Inquadratura {
  const no = (frase: string, voce: string): Inquadratura => ({ ok: false, frase, voce });
  if (soloGambe) return inquadraturaGambe(p, W, H);
  if (!p) return no('Non ti vedo: mettiti davanti al telefono, tutto intero.', 'Non ti vedo. Mettiti davanti al telefono.');
  const testa = p[0], piedi = [p[27], p[28], p[29], p[30], p[31], p[32]];
  const visibili = piedi.filter((q) => q.v >= 0.5);
  if (visibili.length < 3) return no('Non vedo bene i piedi: allontanati o inclina il telefono più giù.', 'Non vedo i piedi. Fai un passo indietro.');
  const yPiedi = Math.max(...visibili.map((q) => q.y));
  if (yPiedi > H * (1 - INQUADRATURA_MARGINE)) return no('I piedi escono in basso: allontanati o inclina il telefono più giù.', 'I piedi escono. Fai un passo indietro.');
  if (testa.v >= 0.5 && testa.y < H * INQUADRATURA_MARGINE) return no('La testa esce in alto: allontanati.', 'La testa esce. Fai un passo indietro.');
  const xs = [0, 11, 12, 23, 24, 27, 28, 29, 30, 31, 32].map((i) => p[i]).filter((q) => q.v >= 0.5).map((q) => q.x);
  if (Math.min(...xs) < W * INQUADRATURA_MARGINE || Math.max(...xs) > W * (1 - INQUADRATURA_MARGINE)) {
    // la fotocamera dietro non specchia: la parte sinistra dell'immagine è la destra di chi è inquadrato
    const aSinistraNellImmagine = (Math.min(...xs) + Math.max(...xs)) / 2 < W / 2;
    return no('Esci di lato: mettiti al centro dell\'inquadratura.', `Esci dall'inquadratura. Spostati alla tua ${aSinistraNellImmagine ? 'sinistra' : 'destra'}.`);
  }
  if (testa.v >= 0.5 && (yPiedi - testa.y) / H < INQUADRATURA_ALTEZZA_MIN) return no('Sei lontano: avvicinati un po\' al telefono.', 'Sei lontano. Avvicinati di un passo.');
  // nei salti serve spazio intorno: dalla partenza si viene verso il telefono e si sale. Un passo indietro aiuta sia
  // sopra sia sotto (il telefono a terra guarda in su: allontanandosi la testa scende e i piedi salgono nell'immagine)
  if (spazio && testa.v >= 0.5) {
    const corpo = yPiedi - testa.y;
    const manca = testa.y < spazio.sopra * corpo || H - yPiedi < spazio.sotto * corpo;
    if (manca) return no('Nel salto usciresti dall\'inquadratura: fai un passo indietro, serve spazio sopra la testa e sotto i piedi.', 'Per il salto serve più spazio. Fai un passo indietro.');
  }
  const v = vistaDi([{ t: 0, punti: p }]).vista;
  if (vista === 'lato' && v !== 'lato') return no('Girati di lato rispetto al telefono.', 'Girati di lato.');
  if (vista === 'fronte' && v !== 'fronte') return no('Mettiti di fronte al telefono.', 'Girati verso il telefono.');
  return { ok: true, frase: `Pronto: ti vedo tutto, ${vista === 'lato' ? 'di lato' : 'di fronte'}.`, voce: 'Ti vedo. Resta lì.' };
}

/** Solo gambe e piedi (la caviglia al muro, 15/12, Ste: «l'inquadratura è difficile da trovare»): il telefono a terra
 *  vicino non vede la testa, e non serve. Ginocchia, caviglie, talloni e punte dentro; la tibia almeno
 *  `TIBIA_MIN` dell'altezza; di lato = i piedi lunghi rispetto alla tibia (di fronte si vedono di punta, corti) */
export const TIBIA_MIN = 0.1;
export const PIEDE_DI_LATO = 0.3;
export function inquadraturaGambe(p: Punto[] | null, W: number, H: number): Inquadratura {
  const no = (frase: string, voce: string): Inquadratura => ({ ok: false, frase, voce });
  if (!p) return no('Non ti vedo: gambe e piedi davanti al telefono.', 'Non ti vedo. Mettiti davanti al telefono.');
  const punti = [25, 26, 27, 28, 29, 30, 31, 32].map((i) => p[i]);
  const visti = punti.filter((q) => q && q.v >= 0.5);
  if (visti.length < 6) return no('Non vedo bene gambe e piedi: allontana un po\' il telefono o inclinalo più giù.', 'Non vedo i piedi. Allontana un po\' il telefono.');
  if (Math.max(...visti.map((q) => q.y)) > H * (1 - INQUADRATURA_MARGINE)) return no('I piedi escono in basso: inclina il telefono più giù.', 'I piedi escono. Inclina il telefono più giù.');
  const xs = visti.map((q) => q.x);
  if (Math.min(...xs) < W * INQUADRATURA_MARGINE || Math.max(...xs) > W * (1 - INQUADRATURA_MARGINE)) {
    const aSinistraNellImmagine = (Math.min(...xs) + Math.max(...xs)) / 2 < W / 2;
    return no('I piedi escono di lato: sposta il telefono, piedi al centro.', `Esci dall'inquadratura. Spostati alla tua ${aSinistraNellImmagine ? 'sinistra' : 'destra'}.`);
  }
  const tibie = [[25, 27], [26, 28]].filter(([k, a]) => p[k]?.v >= 0.5 && p[a]?.v >= 0.5).map(([k, a]) => Math.hypot(p[k].x - p[a].x, p[k].y - p[a].y));
  const piedi = [[29, 31], [30, 32]].filter(([t, q]) => p[t]?.v >= 0.5 && p[q]?.v >= 0.5).map(([t, q]) => Math.hypot(p[t].x - p[q].x, p[t].y - p[q].y));
  const tibia = tibie.length ? Math.max(...tibie) : 0;
  if (tibia / H < TIBIA_MIN) return no('Sei lontano: avvicina il telefono.', 'Sei lontano. Avvicina il telefono.');
  if (piedi.length && tibia > 0 && Math.max(...piedi) / tibia < PIEDE_DI_LATO) return no('Metti il telefono di lato rispetto ai piedi.', 'Metti il telefono di lato.');
  return { ok: true, frase: 'Pronto: vedo gambe e piedi, di lato.', voce: 'Ti vedo. Resta lì.' };
}
