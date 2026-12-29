/**
 * Le regole del Corpo da rileggere e commentare, anche quelle decise ma non ancora costruite (24/12; dal 28/12 una pagina
 * invece del PDF, Ste: «il pdf funziona davvero malissimo, facciamo un artefatto così faccio i commenti un po' alla volta»).
 * I numeri vengono dalle costanti del codice, non sono riscritti a mano: `npx tsx scripts/documento-regole.mts` mette i dati
 * nel modello `scripts/regole-pagina.html` → docs/regole-allenamento.html, che si pubblica come artefatto. I voti e i
 * commenti di Ste stanno nel database dell'artefatto (raccolta `voti`, un documento per chiave), le mie risposte in `risposte`.
 * La chiave di una regola è il suo titolo: se cambia il titolo, dare la chiave vecchia con `k`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'https://placeholder.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'placeholder';
process.env.ANTHROPIC_API_KEY ??= 'documento';

const T = await import('../lib/trainingTetti');
const R = await import('../lib/trainingRulesV2');
const S = await import('../lib/trainingSetup');
const L = await import('../lib/trainingLoad');
const C = await import('../lib/trainingCondizione');
const RC = await import('../lib/trainingResoconto');
const D = await import('../lib/trainingDolore');
const DF = await import('../lib/doloreFasi');
const RE = await import('../lib/trainingResistenza');
const TC = await import('../lib/trainingTecnicaComposta');
const TE = await import('../lib/trainingTecnica');
const F = await import('../lib/trainingFascia');
const K = await import('../lib/trainingKettlebell');
const E = await import('../lib/trainingEsecuzione');
const RT = await import('../lib/trainingRitest');
const M = await import('../lib/trainingMese');
const MB = await import('../lib/trainingMemoriaBlocchi');
const DO = await import('../lib/trainingDose');
const AD = await import('../lib/trainingAdapt');
const V = await import('../lib/trainingVelocita');
const LR = await import('../lib/letturaRagazzo');
const Q = await import('../lib/trainingSquilibri');
const SX = await import('../lib/sesso');
const CAT = await import('../lib/trainingCatalog');
const T2 = await import('../lib/trainingTestsV2');
const EN = await import('../lib/trainingEngine');
const TP = await import('../lib/testProgressi');
const PR = await import('../lib/testPrincipali');
const RQ = await import('../lib/trainingRequest');
const RP = await import('../lib/rpeScala');
const TV = await import('../lib/testVideo');
const { DETTAGLI, dettaglioScala } = await import('./regole-dettagli');
const { PAROLE } = await import('./regole-parole');

const pct = (x: number) => `${Math.round(x * 100)} %`;
const meno = (x: number) => `${Math.round((1 - x) * 100)} %`;
const it = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');
const REG = CAT.REGOLE;

// ─── Righe ──────────────────────────────────────────────────────────────────
type Chi = 'tu' | 'studi' | 'mia' | 'tu+studi' | 'mia+studi';
const CHI: Record<Chi, string> = { tu: 'Decisa da te', studi: 'Dagli studi', mia: 'Proposta mia', 'tu+studi': 'Decisa da te, con gli studi', 'mia+studi': 'Proposta mia, dagli studi' };
let n = 0; let nuove = 0;
let mie = 0;
type Tabella = { k: string; titolo: string; nota?: string; nuova?: boolean; tipo: 'pila' | 'scorri' | 'elenco'; testa?: string[]; righe: string[][]; dettaglio: string[] };
type Regola = { k: string; n: number; titolo: string; testo: string; chi: string; mia: boolean; nuova: boolean; dettaglio: string[] };
type Sezione = { titolo: string; intro: string; regole: Regola[]; tabelle: Tabella[] };
const chiavi = new Set<string>();
const chiave = (t: string) => {
  const k = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  if (chiavi.has(k)) throw new Error(`chiave doppia: ${k}`);
  chiavi.add(k);
  return k;
};
/** Le righe di «Nel dettaglio» (scripts/regole-dettagli.ts): ogni voce deve averle, se manca la pagina non si costruisce */
const usati = new Set<string>();
const parlate = new Set<string>();
const dett = (k: string): string[] => {
  const d = DETTAGLI[k];
  if (!d?.length) throw new Error(`manca il dettaglio di: ${k}`);
  usati.add(k);
  return d;
};
/** Una regola: titolo, spiegazione, chi l'ha decisa, `nuova` = decisa ma non ancora online, `k` = chiave vecchia se cambia il titolo */
const r = (titolo: string, testo: string, chi: Chi, o: { nuova?: boolean; k?: string } = {}): Regola => {
  n++;
  if (o.nuova) nuove++;
  if (chi.startsWith('mia')) mie++;
  const k = chiave(o.k ?? titolo);
  // Spiegata a voce: il testo corto diventa la prima riga dei numeri precisi, l'esempio c'è già sopra
  const parole = PAROLE[k]; if (parole) parlate.add(k);
  const d = dett(k);
  return { k, n, titolo, testo: parole ?? testo, dettaglio: parole ? [testo, ...d.filter((x) => !x.startsWith('Esempio:'))] : d, chi: CHI[chi], mia: chi.startsWith('mia'), nuova: !!o.nuova };
};
const sez = (titolo: string, intro: string, regole: Regola[], tabelle: Tabella[] = []): Sezione => ({ titolo: titolo.replace(/^\d+\. /, ''), intro, regole, tabelle });
const tab = (titolo: string, tipo: Tabella['tipo'], testa: string[] | undefined, righe: string[][], nota?: string, nuova = false, d?: string[]): Tabella => {
  const k = chiave(`tabella ${titolo}`);
  return { k, titolo, tipo, testa, righe, nota, nuova, dettaglio: d ?? dett(k) };
};

const tetti = T.TETTO_GIORNATE;
const corpo: Sezione[] = [];


corpo.push(sez('1. I principi', 'Quello che vale sempre, prima di ogni numero.', [
  r('Il programma si adatta alla persona', 'Al livello, a come sta e a quanto lavoro regge nel tempo. C\'è chi con tanto volume rende di più e chi con lo stesso volume resta affaticato.', 'tu', { nuova: true }),
  r('Si cerca sempre di salire', 'Più peso o un esercizio più difficile. Le ripetizioni servono per arrivarci, le serie restano quelle.', 'tu', { nuova: true }),
  r('Tre settimane di spinta, una di scarico', 'Che nelle settimane di spinta la fatica salga è normale. Lo scarico si salta se il ragazzo è fresco.', 'tu'),
  r('Mai lo stesso lavoro pesante due giorni di fila', 'Vale per forza massima, salti intensi e sprint. Dopo due giorni pesanti il terzo è leggero.', 'tu', { nuova: true }),
  r('Le cose che chiedono freschezza vanno per prime', 'Nella seduta e nella settimana. L\'ordine è nella tabella della sezione 8.', 'tu', { nuova: true }),
  r('Priorità alla catena posteriore', 'In tutte le sedute: lombari, estensioni, ponti, anche con lavori non massimali.', 'tu', { nuova: true }),
  r('Tanti esercizi dinamici', 'Una buona parte del programma, in tutti i periodi. Quanto: circa un terzo delle serie della settimana.', 'mia', { nuova: true }),
  r('Una seduta corta toglie esercizi, non qualità', 'Escono prima i meno importanti. Ripetizioni, chili e recupero non si toccano.', 'tu'),
  r('Mai promesse e mai diagnosi', 'Al ragazzo si dice «complementari», mai «previene gli infortuni».', 'tu'),
]));
corpo.push(sez('2. Come nasce la settimana', 'Ogni lunedì, alla prima apertura, il ragazzo trova la settimana pronta.', [
  r('Claude propone, le regole decidono', 'Claude sceglie quali sedute mettere e in che giorno. Quante serie, quante ripetizioni, quanti chili e tutti i limiti li mette il programma. Una settimana che rompe una regola viene corretta o rifiutata.', 'tu'),
  r('Il primo obiettivo è il filo', `Con almeno 3 giornate fisiche il primo obiettivo c'è in 2, nei primi giorni disponibili. Fanno eccezione velocità e kettlebell. I primi ${RQ.FOCUS_OBBLIGATORI} obiettivi ci sono sempre.`, 'tu'),
  r('«Tutto, in equilibrio»', 'Nessun obiettivo obbligatorio, ma almeno 2 aspetti diversi a settimana. Si parte da quelli fatti meno nel mese.', 'tu'),
  r('Il mese riequilibra', `Tra gli obiettivi dopo il primo sale quello più indietro nelle ultime ${M.MESE_SETTIMANE} settimane. Un aspetto messo per ${M.SALTI_PER_DOMANDA} settimane e mai fatto non si insiste: l'app chiede «vuoi davvero allenarlo?».`, 'tu'),
  r('Cosa non sta nello stesso giorno', 'Velocità con resistenza. Forza massima con resistenza. Resistenza alla velocità con i salti. La forza massima seguita da pochi salti invece va bene.', 'tu'),
  r('Le sedute saltate', 'Quelle fisiche tornano nella settimana dopo. Quelle leggere no. Una seduta si sposta al giorno dopo una volta sola, e solo se le regole lo permettono.', 'tu'),
  r('Quello che ha fatto resta', `Se rifà la settimana, le sedute già fatte non si toccano e contano nei limiti. Può rifarla ${RQ.PIANI_MAX_SETTIMANA} volte a settimana.`, 'tu'),
  r('Se Claude non passa', 'Si tengono le sue giornate buone e le altre le costruiscono le regole. Se manca qualcosa di quello che voleva, glielo diciamo. Mai una «settimana base» uguale per tutti.', 'tu'),
]));
const g = RC.GAMBE_DOPO_PARTITA;
const righePartita: [string, string[]][] = [
  ['Gambe pesanti (core)', ['Una sola massimale', 'No', 'No', 'No', 'Meglio di no', 'Sì, se stanno bene']],
  ['Gambe dinamiche', ['Sì', 'Sì, poche', 'No', 'Sì, senza pesi', 'Sì', 'Sì']],
  ['Parte alta pesante', ['Sì', 'Sì', 'No', 'Sì', 'Sì', 'Sì']],
  ['Potenza (kettlebell, palla medica)', ['Sì', 'Poca, senza salti', 'No', 'No', 'Sì', 'Sì']],
  ['Salti intensi', ['Sì', `Pochi: ${R.PLIO_INTENSIVA_MENO2.serieMax} × ${R.PLIO_INTENSIVA_MENO2.repsMax}`, 'No', 'No', 'Sì', 'Sì']],
  ['Velocità', ['Sì', `Fino a ${V.VELOCITA_PURA_METRI} m, max ${R.SPRINT_MAX_VICINO_PARTITA}`, 'Solo il tuo blocco pre partita', 'No', `Fino a ${V.VELOCITA_PURA_METRI} m`, `Fino a ${V.VELOCITA_PURA_METRI} m`]],
  ['Resistenza', ['Sì', 'No', 'No', 'No', 'Sì', 'Sì']],
  ['Tecnica', ['Sì', 'Sì', `Leggera, max ${TC.TIRI_MAX_GIORNO_PRIMA} tiri`, 'Palleggi e passaggi', 'Sì', 'Sì']],
  ['Fascia e rolling', ['Sì', 'Sì', 'Sì', 'Sì', 'Sì', 'Sì']],
];
const calendario = tab('Il calendario intorno alla partita', 'scorri', ['', '3 giorni prima', '2 giorni prima', 'Il giorno prima', 'Il giorno dopo', '2 giorni dopo', '3 giorni dopo'], righePartita.map(([a, b]) => [a, ...b]),
  'Il giorno della partita: nessuna seduta dell\'app. Le prime quattro righe sono nuove, non ancora nell\'app.', true);
const esempi = tab('Tre settimane con la partita la domenica', 'pila', ['Squadra', 'Sedute con l\'app', 'Lunedì', 'Mercoledì', 'Giovedì', 'Venerdì'], [
  ['Martedì e giovedì', '3', 'Parte alta pesante, gambe dinamiche senza pesi', 'Gambe pesanti, se stanno bene', 'Squadra. Le gambe pesanti vengono qui se mercoledì non erano pronte', 'Corta: parte alta, poi sprint e salti, meno metri e meno volume'],
  ['Martedì, mercoledì e venerdì', '2', 'Parte alta pesante, gambe dinamiche senza pesi', 'Squadra', 'Gambe pesanti con una massimale, richiamo corto di parte alta se c\'è tempo', 'Squadra'],
  ['Martedì, mercoledì e venerdì', '1', 'Riposo', 'Squadra', 'Tutto il corpo senza esagerare: 3 core con una massimale, una potenza, un esercizio dietro', 'Squadra'],
], 'I tre casi decisi insieme. L\'app conta i giorni dalla partita, non i nomi: con la partita il sabato tutto si sposta di un giorno.', true);
corpo.push(sez('3. La settimana in stagione', '', [
  r('Il giorno dopo la partita: parte alta pesante', 'Le gambe sono stanche, ma i dolori più forti arrivano due giorni dopo. È il momento buono, soprattutto per chi ha tanti allenamenti. Per le gambe solo dinamici, senza pesi.', 'tu+studi', { nuova: true }),
  r('Le gambe pesanti quando sono pronte', 'A 4 giorni dalla partita. Se quel mattino non stanno bene si spostano a 3 giorni, con una sola serie massimale invece di due e senza giro leggero. Oggi a 3 giorni l\'app la vieta.', 'tu', { nuova: true }),
  r('Due giorni prima: seduta corta', 'Parte alta, poi sprint e salti. Meno metri e meno volume. L\'importante è arrivare bene.', 'tu', { nuova: true }),
  r('Alto e basso divisi, o tutto insieme', 'Con 2 o più sedute si dividono. Con una sola si fa tutto il corpo, a 3 o 4 giorni dalla partita.', 'tu', { nuova: true }),
  r('Quante gambe il giorno dopo', `Le dinamiche, contate da quanto ha giocato. Partita intera ${pct(g.intera)} delle serie. Meno di ${RC.PARTITA_MINUTI_PIENI} minuti e fatica fino a ${RC.PARTITA_MENO_RPE}: ${pct(g.meno)}. Meno di ${RC.PARTITA_META_MINUTI}: ${pct(g.meta)}. Meno di ${RC.PARTITA_SPEZZONE_MINUTI}: ${pct(g.spezzone)}. Gli studi dicono che dopo 48-72 ore non si è ancora recuperato; le percentuali le hai scelte tu.`, 'tu+studi'),
  r('Se non è entrato', `O se ha giocato fino a ${RC.PARTITA_POCO_MINUTI} minuti con fatica sotto ${RC.PARTITA_POCO_RPE}: il giorno dopo si allena normalmente.`, 'tu'),
  r(`Partita da ${RC.PARTITA_RECUPERO_RPE} su 10`, 'Il giorno dopo solo recupero: corsetta lenta, rolling, yoga. Il secondo giorno più leggero.', 'tu'),
  r('Velocità lunga dopo la partita', `Sprint oltre ${V.VELOCITA_PURA_METRI} metri mai prima di ${V.VELOCITA_PURA_DOPO_PARTITA_GIORNI + 1} giorni dalla partita giocata tutta. Se ha giocato meno di ${RC.PARTITA_INTERA_MINUTI} minuti con poca fatica, da 2 giorni dopo si può.`, 'tu'),
  r('Resistenza a metà settimana', `Da ${RE.RE_DOPO_PARTITA} giorni dopo a ${RE.RE_FINESTRA_PRIMA} giorni prima. Con la partita la domenica: da martedì a giovedì, meglio mercoledì.`, 'tu'),
  r('Il giorno prima', 'Il tuo blocco pre partita da 20 minuti, tecnica leggera facoltativa, fascia.', 'tu'),
], [esempi, calendario]));

const offs = tab('La settimana di off season, 5 giorni', 'elenco', undefined, [
  ['Giorno 1', 'Fascia, mobilità, riscaldamento, plio estensiva, sprint, forza, tecnica'],
  ['Giorno 2', 'Fascia, mobilità, resistenza, tecnica'],
  ['Giorno 3', 'Mobilità, fascia, forza parte alta, gambe dinamiche e leggere, tecnica'],
  ['Giorno 4', 'Fascia, mobilità, resistenza più leggera con esercizi in campo, tecnica'],
  ['Giorno 5', 'Mobilità, fascia, plio e rapidità o velocità sul corto, forza, tecnica'],
], 'Decisa da te il 28/12. Dipende da cosa vuole allenare.', true);
corpo.push(sez('4. Off season e preparazione', 'La preparazione avrà un capitolo suo, da fare insieme: settimane a disposizione, vacanze in mezzo, come la chiede il ragazzo.', [
  r('Prima il volume, poi la qualità', 'Le prime settimane più volume e resistenza aerobica. Poi lavori sempre più brevi, meno resistenza, e più forza, esplosività e velocità. Anche la forza parte graduale.', 'tu', { nuova: true }),
  r('L\'ordine della resistenza', 'Aerobica, poi metabolico, poi resistenza alla velocità. Oggi l\'app non ha un ordine nel tempo.', 'tu', { nuova: true }),
  r('Se le settimane sono poche si taglia la fine', '8 settimane: 3 aerobica, 3 metabolico, 2 resistenza alla velocità. 6 settimane: 3, 2, 1. Con 4 o 5 niente resistenza alla velocità. Con 2 o 3 quasi solo aerobica. L\'ultima sempre più leggera.', 'mia', { nuova: true }),
  r('Chi ha meno di 5 giorni', '4 giorni: esce il giorno 4. 3 giorni: restano 1, 2 e 5, con la parte alta dentro.', 'mia', { nuova: true }),
], [offs]));

corpo.push(sez('5. La seduta di forza', 'Circa un\'ora. Prende il posto delle sedute «a serie» di oggi, quelle da 3-4 serie al 65 % del massimo. Costruita il 29/12 sul ramo di lavoro, non ancora online.', [
  r('Il riscaldamento', 'Mobilità e tenute brevi: Copenhagen e wall sit da 30 secondi, massimo 1 minuto. Anche esercizi di coordinazione con la pallina da tennis, quando li avrai registrati.', 'tu', { nuova: true }),
  r('2 o 3 esercizi core, a giri', 'Zone diverse (gambe, spinta, tirata), così mentre lavora una l\'altra recupera. Tra un esercizio e l\'altro 1 minuto e mezzo o 2.', 'tu', { nuova: true }),
  r('Primo giro', 'Per ogni core una serie di avvicinamento al 60-70 % del peso, 3-5 ripetizioni, poi la massimale da 3-4. Niente seconda serie all\'80 %: diventerebbe una piramide.', 'tu', { nuova: true }),
  r('Secondo giro: la seconda massimale', 'La seconda massimale. Stesso peso se la prima è uscita pulita con almeno una di riserva, altrimenti 5 % in meno.', 'mia', { nuova: true }),
  r('Terzo giro', 'Una serie più leggera: 5-10 % in meno, 4-5 ripetizioni.', 'tu', { nuova: true }),
  r('Poi la potenza', 'Movimenti veloci e fluidi, che allenano forza e coordinazione insieme (sezione 7).', 'tu', { nuova: true }),
  r('In fondo il contorno della forza', '2 o 3 esercizi, 2-3 serie: uno dietro o lombari, uno polpacci o caviglia, uno core. Nel mese due esercizi dietro per ogni davanti.', 'mia', { nuova: true }),
  r('La seduta di forza con meno tempo', '60 minuti: tutta. 45: via il giro leggero e un contorno. 30: solo i core e una potenza.', 'mia', { nuova: true }),
  r('Quattro modi sullo stesso esercizio', 'Forza massima, volume, tecnica, esplosiva: cambiano peso, ripetizioni, recupero e a cosa si pensa. Il ragazzo lo legge sotto il nome dell\'esercizio.', 'tu', { nuova: true }),
  r('Il giro di 4 settimane', '1 e 2 si spinge, 3 scarico con tecnica ed esplosiva, 4 ri-test con le massimali e meno volume. Chi sta bene fa le massimali ogni settimana; nello scarico resta una sola serie pesante ma comoda. Si ritesta metà degli esercizi per giro: prima la A, poi la B.', 'tu', { nuova: true }),
  r('Seduta A e seduta B', 'A: squat, panca, trazione. B: stacco, spinta in alto, rematore. Con una seduta a settimana si alternano.', 'tu', { nuova: true }),
  r('La seduta leggera', '4 o 5 esercizi dinamici, 3 serie da 8-12, voto massimo 6: affondi, ponti, Single-Leg RDL, rematori leggeri, core.', 'mia', { nuova: true }),
  r('La seduta corta al minuto', '20-25 minuti, 1 o 2 ripetizioni massimali ogni minuto: salti, sprint fino a 20 metri, due esercizi di parte alta al suo livello o sopra.', 'tu', { nuova: true }),
  r('Il Copenhagen ha il suo test', '30 secondi per lato con il ginocchio piegato. Se è pulito si passa alla gamba tesa.', 'mia', { nuova: true }),
]));

const CORE: [string, string, string, string, string][] = [
  ['A. Gambe davanti', 'Barbell Back Squat', 'Bulgarian Split Squat', 'Bulgarian con kettlebell; per cominciare Goblet Squat', 'scala squat, fino al Pistol con peso'],
  ['A. Spinta in avanti', 'Barbell Bench Press', 'Dumbbell Floor Press, o Incline con la panca', 'FYF Kettlebell Push-Up', 'scala piegamenti, fino a un braccio con i piedi rialzati'],
  ['A. Tirata in alto', 'Weighted Pull-Up', 'Pull-Up con manubrio; senza sbarra One-Arm Row', 'Pull-Up con kettlebell; senza sbarra Gorilla Row', 'scala trazioni; senza sbarra rematore sotto al tavolo'],
  ['B. Gambe dietro', 'Barbell Deadlift; per imparare Romanian Deadlift', 'Single-Leg RDL', 'Single-Leg RDL', 'ponte a una gamba con il tallone rialzato, o Nordic'],
  ['B. Spinta in alto', 'Barbell Overhead Press', 'Standing Overhead Press', 'Clean and Press', 'Pike Push-Up, fino alla verticale'],
  ['B. Tirata in avanti', 'Barbell Row', 'One-Arm Dumbbell Row', 'Gorilla Row', 'Australian Pull-Up, poi a un braccio'],
];
const tabCore = tab('I sei core e le alternative', 'pila', ['Zona', 'Palestra', 'Manubri a casa', 'Kettlebell', 'Corpo libero'], CORE.map((x) => [...x]),
  'Se i pesi che ha a casa sono troppo leggeri passa alla colonna del corpo libero. Con il kettlebell la spinta pesante resta sulla scala dei piegamenti e il tuo FYF Kettlebell Push-Up fa il volume.', true);
corpo.push(sez('6. Gli esercizi core', 'Sono quelli su cui si misura se il ragazzo sta salendo.', [
  r('Uno per zona', 'Il più pesante che riesce a fare pulito con quello che ha.', 'tu', { nuova: true }),
  r('Se il peso non basta', 'Una gamba o un braccio alla volta, poi la discesa in 3-5 secondi. Mai arrivare a 15-20 ripetizioni.', 'mia', { nuova: true }),
  r('Per tirare serve la sbarra', 'Gli si consiglia di comprarla o trovarla. Senza, Gorilla Row, o dorso a terra e con gli elastici, dicendo che la forza non sale allo stesso modo.', 'tu', { nuova: true }),
  r('Dietro, senza bilanciere', 'Il ponte a una gamba con il tallone sul rialzo: in tenuta, o 6-10 ripetizioni, poi con il peso sul bacino. È il più vicino alla corsa.', 'tu', { nuova: true }),
  r('Il Nordic è un core', 'Da fresco, a inizio seduta, dopo il riscaldamento o una serie assistita. Mai a meno di 3 giorni dalla partita.', 'tu', { nuova: true }),
], [tabCore]));

corpo.push(sez('7. La potenza', '', [
  r('Prima il kettlebell', 'Poi la palla medica, con lanci in rotazione e slam. Girata e stacco e girata con manubri o bilanciere solo per chi li sa già fare: sono complessi.', 'tu', { nuova: true }),
  r('La scala del kettlebell', '1. Swing a due mani, poi a una. 2. Clean, Clean and Press, Rotational Swing. 3. Rotational Clean e Snatch. 4. Squat Jump con kettlebell. Si sale quando il gesto è pulito.', 'tu', { nuova: true }),
  r('Lo Swing è la base', 'Semplice ma fondamentale, se fatto bene.', 'tu'),
  r('Quanta potenza', 'Un esercizio in stagione, due in off season. 3 serie da 5-6 ripetizioni veloci, 1 minuto o 1 e mezzo di recupero. Ci si ferma quando il gesto rallenta.', 'mia', { nuova: true }),
  r('Lo Squat Jump con il peso conta tra i salti intensi', 'Mai a due giorni dalla partita né il giorno dopo.', 'mia', { nuova: true }),
  r('Gli altri kettlebell sono contorno', 'Figure 8, Cross Chop, Windmill, High Pull, rematori.', 'tu', { nuova: true }),
  r('In futuro: la velocità delle ripetizioni', 'Al ri-test si guarda anche quanto è veloce. Per la potenza gli stessi esercizi, con meno carico e il massimo impegno.', 'tu', { nuova: true }),
]));

const FRESCO: [string, string, string][] = [
  ['1', 'Velocità', 'Massima, più di tutti'], ['2', 'Forza massima', 'Quasi come la velocità'], ['3', 'Pliometria intensiva e forza esplosiva, alla pari', 'Alta'],
  ['4', 'Potenza', 'Meglio, non obbligatoria'], ['5', 'Pliometria estensiva', 'Abbastanza; se è poca si mette dove serve'],
  ['6', 'Rapidità, dinamici, isometria, forza di base e complementari', 'Libera'],
];
const tabFresco = tab('Chi va prima', 'elenco', undefined, FRESCO.map(([a, b, c]) => [a, `${b}. ${c}`]), undefined, true);
corpo.push(sez('8. Cosa si fa da freschi', 'Ogni esercizio ha un tipo, dieci in tutto. L\'elenco completo degli esercizi di gambe è a parte, lo rivediamo dopo queste.', [
  r('Sprint solo da freschi', 'Per primi nella seduta, dopo il riscaldamento. Il giorno prima niente forza massima di gambe né salti intensi.', 'tu', { nuova: true }),
  r('Se è stanco o ha le gambe dure, niente sprint', 'Quel giorno si spostano o si saltano.', 'tu', { nuova: true }),
], [tabFresco]));

corpo.push(sez('9. I test sui core e i chili', '', [
  r('Un test per ogni core che usa', 'Si sale di peso e si fa una serie pesante da 3-5 pulite, con una di riserva. Il massimale lo stima l\'app. A corpo libero vale il gradino più duro che viene pulito.', 'tu', { nuova: true }),
  r('I test dentro le prime sedute', 'Al posto della prima massimale: in due sedute, A e B, sono fatti tutti e sei. Quelli di parte alta anche il giorno dopo la partita. Chi i suoi numeri li sa li scrive.', 'mia', { nuova: true }),
  r('Decide il test, non l\'età', 'Nessun limite uguale per tutti sui chili, minorenni compresi. Oggi l\'app si ferma al 60, 70 o 90 % secondo età, esperienza e livello.', 'tu', { nuova: true }),
  r('Il massimale si aggiorna dalle sedute', 'Senza aspettare il test: da chili, ripetizioni e voto l\'app stima il massimale nuovo dopo ogni seduta.', 'tu', { nuova: true }),
  r('Il peso proposto', 'Dal massimale aggiornato l\'app propone i chili giusti per le ripetizioni che deve fare quel giorno: massimale, serie leggera, volume, tecnica.', 'tu', { nuova: true }),
  r('A corpo libero cambiano ripetizioni ed esercizio', 'Al posto dei chili si muovono le ripetizioni e il gradino della scala, quello del suo livello. Vale per la massimale e per il volume.', 'tu', { nuova: true }),
  r('Quando partono le massimali', 'Per ogni esercizio, non per la persona. Ha esperienza e un test da Intermedio in su: subito. Esperienza ma test basso: 2-3 settimane di 3 × 5, poi massimali. Esercizio nuovo: 4 settimane di 3 serie da 5-8, poi il test.', 'mia', { nuova: true }),
  r('Il primo peso', `Dal suo peso corporeo: quello del catalogo va bene a ${R.PESO_RIFERIMENTO_KG} kg, gli altri in proporzione, mai oltre il +${Math.round((R.PESO_BW_TETTO - 1) * 100)} %. Senza massimale circa ${R.KG_SENZA_MASSIMALE_MAX} kg per partire. Poi sale con quello che solleva, senza tetto.`, 'tu'),
  r('Se non ha quel peso', 'Usa quello che ha e l\'app rifà le ripetizioni.', 'tu'),
]));

corpo.push(sez('10. Quanto si allena', '', [
  r('Sedute fisiche a settimana', `In stagione al massimo ${S.maxSeduteFisiche('in_season')}. Fuori stagione ${S.maxSeduteFisiche('off_season')}. In preparazione con la squadra ${S.maxSeduteFisiche('preparazione_squadra')}. In più fino a 2 leggere: fascia, tecnica, recupero.`, 'tu'),
  r('Durata massima', `In stagione ${S.MAX_DURATA_PER_FASE.in_season} minuti, fuori stagione ${S.MAX_DURATA_PER_FASE.off_season}, preparazione ${S.MAX_DURATA_PER_FASE.preparazione_squadra}. Sotto, vale il tempo scelto dal ragazzo: se non ci sta, escono prima i pezzi facoltativi e poi entra la versione breve.`, 'tu'),
  r('Giornate per qualità, a settimana', `Velocità ${tetti.velocita} (${T.VELOCITA_GIORNATE_OFF_SEASON} fuori stagione se è il primo obiettivo). Salti ${tetti.pliometria}. Gambe ${tetti.gambe}. Parte alta ${tetti.parte_alta}. Resistenza ${T.RESISTENZA_GIORNATE_IN_SEASON} in stagione, ${tetti.resistenza} fuori, ${T.RESISTENZA_GIORNATE_SENZA_SQUADRA} se non ha né squadra né partite.  Velocità e salti mai due giorni di fila.`, 'tu'),
  r('Si sale una seduta alla volta', `Per ogni parte (alta, gambe e corsa, tecnica) al massimo una seduta in più della settimana più piena delle ultime 3. Se ne chiede di più, ne ha una in più facoltativa. Non sale se la settimana prima aveva un voto medio da ${L.VOTO_FERMA_PROGRESSIONE} in su.`, 'tu'),
  r('Tetto di carico', `Fino al +${Math.round((L.AUMENTO_SETTIMANA_MAX - 1) * 100)} % sulla media delle ultime ${L.SETTIMANE_PARTI} settimane, o la settimana più carica che ha già retto. Nelle gambe conta anche quello che fa con la squadra. Il numero è buon senso: gli studi si contraddicono.`, 'mia+studi'),
  r('Chi comincia', 'Fa le giornate che ha chiesto, senza tetto.', 'tu'),
  r('Dopo uno stop', `Dopo 2 settimane senza sedute: ${L.SEDUTE_DOPO_STOP} sedute da fare, le altre facoltative.`, 'tu'),
]));
corpo.push(sez('11. Come sale e scende ogni esercizio', `La scala del voto. Serie: 1-${RP.SERIE_FACILE_MAX} facile, 5-6 giusta, 7-8 dura, 9-10 al limite. Seduta intera: 1-${RP.SEDUTA_FACILE_MAX} facile, 6 giusta, 7-8 dura, 9-10 al limite.`, [
  r('Contano le ripetizioni fatte', 'Ne aveva 8 e ne fa 10 senza che sia dura: la volta dopo si parte da 10.', 'tu'),
  r('Il passo in più', `Dopo ${AD.SEDUTE_FACILI_PER_SALIRE} sedute facili di fila. +1 o 2 ripetizioni, +5 o 10 secondi, +${it(DO.PASSO_KG_PCT * 100)} % di peso. Kettlebell: +${DO.KB_PASSO_KG} kg.`, 'tu'),
  r('Fermo sulla stessa dose', `Dopo ${AD.SEDUTE_GIUSTE_PER_SALIRE} sedute di fila tutte «giuste» sale lo stesso di un passo.`, 'mia'),
  r('Quando la dose scende', 'Meno del previsto in metà delle serie, oppure voto medio da 9,5 in su per due volte di fila: un passo indietro. Una volta sola al limite, se ha chiuso tutto, si ripete.', 'tu'),
  r('Il massimo e il minimo', `Mai oltre il +${Math.round(DO.PROGRESSIONE_MAX_DRIFT * 100)} % sulla tua dose, a meno che lui ne abbia già fatte di più: allora vale quello, fino al doppio. Mai sotto il ${pct(DO.PAVIMENTO_PCT)}. Tenute mai oltre ${DO.SECONDI_MAX / 60} minuti. I chili non hanno massimo. Nei salti, nella velocità e nell'esplosiva resta il +30 %.`, 'mia', { nuova: true }),
  r('A corpo libero si cambia esercizio', 'Raggiunta la soglia del gradino, anche dentro una seduta, si passa al gradino dopo con il 70 % della dose. Non si fanno 50 ripetizioni.', 'tu+studi'),
  r('Già in settimana', `Se tutte le serie hanno voto fino a ${RP.SERIE_FACILE_MAX}, le altre sedute della settimana salgono subito di un passo.`, 'tu'),
  r('Prima pulito, poi pesante', `«Non riesco», o «faccio fatica» ${E.FATICA_DI_FILA} volte di fila: peso −${meno(E.ESECUZIONE_KG_SCALA)} oppure ripetizioni −${meno(E.ESECUZIONE_DOSE_SCALA)}, o il gradino sotto. Si risale dopo ${E.OK_PER_SBLOCCARE_SALI} volte «ok».`, 'tu'),
  r('Se ancora non viene', `L'esercizio va nell'EMOM con ${E.EMOM_DIFFICOLTA_REPS} ripetizioni pulite al minuto, e torna nella seduta di forza dopo ${E.EMOM_OK_PER_RIENTRO} EMOM «ok». Kettlebell: un peso sotto e −${meno(E.ESECUZIONE_KB_REPS_SCALA)} di ripetizioni, niente EMOM.`, 'tu'),
  r('Destro e sinistro', `Differenza sopra il ${Q.SOGLIA_LATO_LIEVE} % nei test: la strada è la fascia su una gamba, più una serie in più sul lato debole, in un solo esercizio di gambe a seduta.`, 'tu'),
  r('Seduta lasciata a metà', 'Un blocco fatto per meno della metà non conta come fatto e non fa salire.', 'mia'),
]));

const uno = (x: number) => String(x).replace('.', ',');
corpo.push(sez('12. Come sta il ragazzo', 'Ognuno si confronta solo con sé stesso. L\'app nel ramo di prova lo fa già, online no.', [
  r('Il suo solito', `Le ultime ${LR.SOLITO_GIORNI / 7} settimane di check-in. Per chi dà sempre gli stessi voti un punto in meno conta già; per chi oscilla molto lo stesso punto conta meno. I giorni dopo la partita si confrontano tra loro.`, 'tu', { nuova: true }),
  r('Un giorno storto', 'La settimana non cambia. Dopo il check-in l\'app lo dice e propone di alleggerire la seduta pesante di oggi. Sceglie lui quando la apre.', 'tu', { nuova: true }),
  r('Cosa vuol dire «più leggera»', 'I core restano con meno serie. Escono sprint, salti intensi e la seconda massimale. Mai «una serie in meno a tutto», come fa oggi.', 'mia', { nuova: true }),
  r('Quando l\'app chiede della stanchezza', `Due giorni di fila molto sotto il suo solito (almeno ${uno(LR.MOLTO.min)} punti), o quattro su cinque chiaramente sotto (almeno ${LR.CHIARO.min}), o gli esercizi core che calano. Al massimo una volta a settimana.`, 'mia', { nuova: true }),
  r('Che tipo di stanchezza è?', 'Spossatezza in tutto il corpo, meno forza, o muscoli affaticati. E se è cambiato qualcosa: sonno, squadra, scuola o lavoro, un malanno.', 'tu', { nuova: true }),
  r('Muscoli affaticati e meno forza, in spinta', 'È normale: si va avanti e glielo si dice. Nella settimana di scarico pesano di più.', 'tu', { nuova: true }),
  r('La spossatezza la confermano gli esercizi', 'La seduta parte normale. Dopo il primo core, se va peggio del solito, l\'app propone di alleggerire il resto. Se spinge come sempre era una sensazione e non si tocca niente.', 'tu', { nuova: true }),
  r('Quando la stanchezza è vera', 'Almeno 2 core peggiorati nella stessa seduta: meno ripetizioni, o lo stesso lavoro con un voto più alto di 1. Le sedute pesanti della settimana si alleggeriscono.', 'mia', { nuova: true }),
  r('Ogni lunedì, due domande insieme', 'I core come vanno? La stanchezza come va? Salgono e un po\' di stanchezza in più: si aumenta. Fermi e fresco: si cambia esercizio. Scendono e più stanco: si anticipa lo scarico.', 'tu', { nuova: true }),
  r('Dopo lo scarico deve tornare al suo solito', 'Se non torna non si riparte a spingere: si torna all\'ultimo carico che reggeva bene.', 'tu', { nuova: true }),
  r('Chi si dice sempre stanco ma spinge', 'È il suo modo di votare: non gli si toglie niente. Il contrario, chi dice «tutto bene» ma cala: vincono gli esercizi.', 'tu', { nuova: true }),
  r('La causa, in quest\'ordine', `Sonno (sotto ${LR.SONNO_BASSO_ORE} ore di media), squadra, il nostro programma, la testa. Se dopo 2 settimane più leggere non torna su: parlarne con un medico.`, 'mia', { nuova: true }),
  r('Il battito del mattino', 'Solo la media della settimana, e mai da solo. Può essere fuori dal solito anche verso l\'alto.', 'tu+studi', { nuova: true }),
  r('Testa altrove', `Testa fino a ${REG.scaricoMentaleMax} su 10: Claude riceve l'indicazione di una seduta semplice, con esercizi che conosce, niente massimali né salti intensi.`, 'mia'),
  r('Com\'è lo scarico', 'Serie al 60 %, stessa intensità, salti solo Base, niente Nordic.', 'tu+studi'),
]));

corpo.push(sez('13. Quanto lavoro regge', 'Si scopre col tempo, guardando come risponde. Serve a capire quando togliere lavoro, non per aggiungere serie.', [
  r('La settimana più piena retta bene', 'Core non scesi e fresco alla partita. Gambe e parte alta contate a parte; la squadra pesa nelle gambe.', 'mia', { nuova: true }),
  r('Si cresce di peso e di difficoltà, non di serie', 'Le serie restano quelle anche se sta bene. Salgono i chili o il gradino. Il lavoro totale cresce solo se dà più tempo o più giorni.', 'tu', { nuova: true, k: 'Quando si aggiunge lavoro' }),
  r('Se dorme poco il lavoro non sale', 'Niente allenamenti in più, anche se gli esercizi vanno bene. Il peso può salire.', 'mia', { nuova: true }),
  r('Quando cala e si stanca troppo', 'Si torna alle serie che reggeva bene, e da lì si sale di peso. L\'app ricorda per 4 mesi dove si è fermato.', 'mia', { nuova: true }),
  r('Chi si affatica presto', `Meno serie e meno esercizi, e più attenzione a peso e progressioni. Scatta quando si è fermato per fatica in ${LR.FERMATE_PER_QUALITA} giri di spinta: lavoro −${Math.round((1 - LR.LAVORO_QUALITA) * 100)} %. Via prima il contorno, poi il giro leggero.`, 'tu', { nuova: true }),
]));

corpo.push(sez('14. La squadra', 'Dopo ogni allenamento con la squadra e ogni partita l\'app chiede «com\'è andata?».', [
  r('La squadra pesa nel carico', `Fatica per minuti, dalle sue risposte. Se non risponde: fatica ${L.RPE_SQUADRA} per l'allenamento, ${L.RPE_PARTITA} per la partita.`, 'tu+studi'),
  r('Differenza tra previsto e vero', `Fino a ${RC.RESOCONTO_NIENTE_DELTA} punti: non cambia niente. Da ${RC.RESOCONTO_PROPOSTA_DELTA} punti in su: nella seduta dopo qualche serie diventa facoltativa (se è più stanco) o si può aggiungere (se è più fresco).`, 'tu'),
  r(`Fatica da ${RC.RESOCONTO_FATICA_ALTA} in su, o un fastidio`, `I ${RC.RESOCONTO_GIORNI_RIDOTTI} giorni dopo sono più leggeri: serie −${meno(RC.RESOCONTO_LEGGERO_SCALA)}, e yoga di recupero.`, 'tu'),
  r('Due giorni duri di fila con la squadra', `La seduta dopo ha le ripetizioni −${meno(RC.RESOCONTO_REPS_RIDOTTE)}.`, 'tu'),
  r('Gli sprint della squadra', `Se in settimana la squadra fa già rapidità e velocità, gli sprint dell'app scendono da ${T.SPRINT_MAX_SETTIMANA} a ${T.SPRINT_MAX_SETTIMANA_CON_SQUADRA}. L'app lo sa se il ragazzo lo segna nel setup o nella risposta dopo l'allenamento.`, 'mia', { nuova: true }),
  r('Non si raddoppia', 'Quello che la squadra fa già forte non si ripete, a meno che sia un suo obiettivo. Il giorno dopo un allenamento da 8 in su si lavora su altro o in versione breve. Non è vietato allenarsi.', 'tu'),
]));
const zona = (f: 'media' | 'forte', p: number) => Math.round(DF.scalaGraduale({ fascia: f, graduale: { passo: p } } as never) * 100);
corpo.push(sez('15. Dolore', 'L\'app non fa diagnosi. Ogni ripartenza la decide il ragazzo sotto la sua responsabilità, e tu ricevi un avviso su Telegram.', [
  r('Da 1 a 3 su 10', `Si allena. Sulla zona serie −${meno(D.DOLORE_SERIE_SCALA)} e chili −${meno(D.DOLORE_KG_SCALA)}. Se riguarda le gambe: niente velocità né salti intensi.`, 'tu'),
  r('Da 4 a 6', 'Fermi solo gli esercizi che toccano la zona. Consiglio: fisioterapista o medico.', 'tu'),
  r('Da 7 a 10', 'Si ferma tutto. Prima l\'ok per le altre parti, poi per la zona (da 9: prima leggera, poi completa).', 'tu'),
  r('Il ritorno', `Almeno una settimana graduale. Sulla zona: dopo un 4-6 al ${zona('media', 0)} e poi ${zona('media', 1)} %; dopo un 7-10 al ${zona('forte', 0)}, ${zona('forte', 1)} e ${zona('forte', 2)} %. Sprint e salti fuori la prima settimana; dopo un 7-10 anche la seconda. Ogni 7 giorni chiede «pronto a tornare completo?».`, 'tu'),
  r('Vecchi infortuni', `Fino a ${D.LIMITAZIONI_ZONE_MAX} zone nel setup: serie e chili ridotti come sopra, sempre, mai sotto ${D.LIMITAZIONE_SERIE_MIN} serie.`, 'tu'),
  r('Schiena e «altro»', 'La schiena riduce tutto, gambe e parte alta. «Altro» non riduce niente, perché l\'app non sa dove.', 'mia'),
]));
corpo.push(sez('16. Velocità', '', [
  r('Riscaldamento sempre uguale', 'Corsetta 4 minuti, mobilità 4 minuti, 6 allunghi da 50 metri: 2 al 50 %, 2 al 70 %, 2 all\'80-90 %.', 'tu'),
  r('Sprint a seduta', `Da ${V.SPRINT_MIN_SEDUTA} a ${R.SPRINT_MAX_SEDUTA}, recupero completo. Al massimo 2 oltre i 50 metri, 4 oltre i 35, 6 oltre i 25. Quelli fino a ${R.SPRINT_CORTO_METRI} metri contano a parte, al massimo ${R.SPRINT_CORTI_MAX_SEDUTA}.`, 'tu'),
  r('Sprint a settimana', `${T.SPRINT_MAX_SETTIMANA} in stagione, ${T.SPRINT_MAX_SETTIMANA_OFF_SEASON} fuori. Quelli corti non contano.`, 'tu'),
  r('Rapidità', `Una giornata in più con qualche scatto corto: al massimo ${T.SCATTI_RAPIDITA_MAX}, mai oltre ${V.VELOCITA_PURA_METRI} metri.`, 'tu'),
  r('Salite in stagione', `Una volta ogni ${V.SALITE_IN_SEASON_OGNI_SETTIMANE} settimane, mai nello scarico. Da ${V.SALITE_IN_SEASON_SPRINT_MIN} a ${V.SALITE_IN_SEASON_SPRINT_MAX} sprint da ${V.SALITE_IN_SEASON_METRI_MIN}-${V.SALITE_IN_SEASON_METRI_MAX} metri, almeno ${V.SALITE_RECUPERO_COMPLETO_SEC} secondi di recupero.`, 'tu'),
]));
corpo.push(sez('17. Salti', '', [
  r('Si parte da Base', `${V.PLIO_SETTIMANE_B_MIN} settimane nei salti Base; ${V.PLIO_SETTIMANE_B_MIN_AVANZATI} per chi è già Avanzato nei test. Prima sale la difficoltà, poi la quantità.`, 'tu'),
  r('Una settimana forte, una di richiamo', `Poi si alternano salti Avanzati e Base. Se era «duro», ${MB.ONDA_RICHIAMO_DOPO_DURO} settimane di richiamo. Nello scarico solo Base breve.`, 'tu'),
  r('Quanti salti a seduta', `Al massimo ${R.PLIO_INTENSIVA_CONTATTI_MAX.B} per i Base, ${R.PLIO_INTENSIVA_CONTATTI_MAX.A} per gli Avanzati, ${R.PLIO_INTENSIVA_CONTATTI_MAX.PRO} per i PRO. Vale anche sulle tue sedute: «Pliometria A1» ne aveva 170 e adesso si ferma a 120, togliendo serie in fondo. Prima erano 100, 160 e 200. Gli studi stanno intorno a 80.`, 'mia+studi', { nuova: true }),
]));
corpo.push(sez('18. Resistenza', '', [
  r('In stagione solo se la chiede', 'Una giornata, con l\'avviso che alza il rischio di sovraccarico. Con la squadra la fa già.', 'tu'),
  r('Sempre a serie', `Serie da ${RE.RE_MINUTI_SERIE.B} minuti (Base), ${RE.RE_MINUTI_SERIE.A} (Avanzato), ${RE.RE_MINUTI_SERIE.PRO} (PRO). Recupero ${RE.RE_RECUPERO_SEC.B / 60} minuti in Base, ${RE.RE_RECUPERO_SEC.A / 60} dopo. Si parte da ${RE.RE_SERIE_START.B} o ${RE.RE_SERIE_START.A} serie, massimo ${RE.RE_SERIE_MAX.B} o ${RE.RE_SERIE_MAX.A}. Dentro: fartlek, palla, intermittente 30/30 e 15/15.`, 'tu'),
  r('Prima il ritmo, poi le serie', `Un «facile»: spingi di più. ${RE.RE_FACILI_PER_SALIRE} di fila: una serie in più. «Duro»: una in meno.`, 'tu'),
  r('Resistenza alla velocità', `Solo fuori stagione. ${RE.RSA_REPS} ripetizioni per serie: Base ${RE.RSA_LAVORO_SEC.B} secondi e 1 minuto di recupero, Avanzato ${RE.RSA_LAVORO_SEC.A} e ${RE.RSA_RECUPERO_SEC.A} secondi, PRO ${RE.RSA_LAVORO_SEC.PRO} e 1 minuto. ${RE.RSA_TRA_SERIE_SEC / 60} minuti tra le serie, da ${RE.RSA_SERIE_START} a ${RE.RSA_SERIE_MAX} serie.`, 'tu'),
  r('Senza il campo', 'Solo corsa, su strada o al parco. Niente palla e niente resistenza alla velocità.', 'tu'),
]));
const q = TC.QUOTE_TECNICA;
corpo.push(sez('19. Tecnica', '', [
  r('Quanto di ogni cosa, nel mese', `Palleggi ${pct(q.palleggi)}, controllo e passaggi ${pct(q.passaggi)}, freestyle ${pct(q.freestyle)}, visione ${pct(q.visione)}, dribbling ${pct(q.dribbling)}, tiri ${pct(q.tiro)}. Tocca sempre a quello più indietro; a parità, alla parte più debole nei test.`, 'tu'),
  r('Un tema per seduta', `A volte due insieme, se la seduta dura almeno ${TC.MIX_MINUTI_MIN} minuti. Mai più di ${TC.TECNICA_MINUTI_MAX} minuti. Freestyle in chiusura.`, 'tu'),
  r('La seduta di tiri', `Passaggi e stop, dribbling, 10 e 10 alla traversa, poi i tiri. Si parte da ${TC.TIRI_PARTENZA}, +${TC.TIRI_PASSO} ogni ${TC.TIRI_SEDUTE_PER_PASSO} sedute, fino a ${TC.TIRI_TETTO_MAX}. Se è stata dura, −${TC.TIRI_PASSO}.`, 'tu'),
  r('Gli esercizi difficili tornano', `Voto da ${TE.RIPASSO_VOTO_MIN} in su, o meno del ${pct(TE.RIPASSO_REPS_PCT)} delle ripetizioni: si ripassano in fondo alla seduta di tecnica dopo, al massimo ${TE.RIPASSO_MAX_ITEMS}. Dopo ${TE.RIPASSO_MAX_VOLTE} volte si consiglia un gradino più facile.`, 'tu'),
  r('Si ricomincia da capo', `Dopo ${TE.TECNICA_CICLO_SETTIMANE} settimane, o finiti i codici, si riparte dal primo con una serie in più.`, 'tu'),
]));
corpo.push(sez('20. Fascia e recupero', '', [
  r('Rolling prima della seduta', `Facoltativo e fuori dal tempo della seduta. Versione breve (circa 9 minuti) fino a ${F.APERTURA_BREVE_MAX} minuti di seduta, intera (circa 19) sopra. Scalda e scioglie; non fa recuperare prima.`, 'tu+studi'),
  r('Il percorso della fascia', `Giornate leggere, al massimo ${F.FASCIA_PERCORSO_MAX_SETTIMANA} a settimana. 2 settimane per codice; alla fine si riparte con una serie in più. Le isometrie «Fascia Forza» contano come forza gambe.`, 'tu'),
  r('Le zone tese', `Dopo il rolling chiede dove tira. Una zona segnata almeno ${F.ZONE_VOLTE_MIN} volte in ${F.ZONE_SETTIMANE} settimane la vede il preparatore.`, 'tu'),
  r('Yoga', 'Quello di recupero solo dopo la partita o da molto stanco, mai prima. Quello di prevenzione ad almeno 3-4 giorni dalla partita.', 'tu'),
]));
corpo.push(sez('21. Il livello e le tue sedute', 'Le tue sedute hanno un codice (B1, B2, A1…). Il ragazzo il codice non lo vede.', [
  r('Il livello viene dai test, qualità per qualità', 'Base, Avanzato, PRO. Può essere Avanzato nei salti e Base nelle gambe. Senza test parte da Base. Con un solo test sale al massimo di un livello.', 'tu'),
  r('Quando passa al codice dopo', `Dopo ${MB.FACILI_DI_FILA} «facile» di fila. «Giusto» resta lì. «Duro», o voto della seduta da ${MB.VOTO_SEDUTA_DURO} in su, va alla versione breve o al codice prima. Un codice non si salta mai.`, 'tu'),
  r('L\'assaggio del livello sopra', `Finiti i codici del suo livello, dopo ${MB.ASSAGGIO_SETTIMANE} settimane facili prova il primo del livello sopra con meno serie (−30 %). Dopo altre ${MB.ASSAGGIO_SETTIMANE} buone lo fa pieno. Più su non va senza rifare i test.`, 'tu'),
  r('Portiere', 'Le sedute P1 sono solo per i portieri.', 'tu'),
]));
corpo.push(sez('22. I test', '', [
  r('I test principali', `${PR.TEST_PRINCIPALI.map((t) => t.nome.replace(', dal video', '').replace(', destra e sinistra', '')).join(', ')}. Si rifanno ogni ${PR.PRINCIPALI_OGNI_GIORNI} giorni. Gli altri uno a settimana, dentro una seduta o con «Hai 10 minuti?».`, 'tu'),
  r('Dentro le sedute', `Per partire ${RT.PARTENZA_TEST_PER_SEDUTA} a seduta, nelle settimane di ri-test ${RT.SERIE_TEST_PER_SEDUTA}. Mai il giorno della partita, quello prima o quello dopo. Un test fatto da meno di ${RT.RITEST_RECENTE_GIORNI} giorni non torna.`, 'tu'),
  r('In stagione', 'Da soli tornano quelli di forza. La tecnica avanza con le sedute.', 'tu'),
  r('Velocità vicino alla partita', `Non il giorno prima né nei ${RT.VELOCITA_DOPO_PARTITA_GIORNI} dopo, se ha giocato. Due giorni prima solo fino a 30 metri.`, 'tu'),
  r('Resistenza e sprint lunghi in stagione', `Solo se è un suo obiettivo, con al massimo ${RT.GUARDRAIL_SQUADRA_MAX} allenamenti con la squadra, corpo e recupero da ${RT.GUARDRAIL_CHECKIN_MIN} in su, ${RT.GUARDRAIL_GIORNI_DOPO_PARTITA} giorni dopo e ${RT.GUARDRAIL_GIORNI_PRIMA_PARTITA} prima della partita.`, 'tu'),
  r('«Nuovo record» solo se è vero', 'Sotto l\'errore del test l\'app dice «come l\'ultima volta». Salto in lungo, navetta, caviglia rigida, drop jump e pogo 10 %. 50 metri e T-test 5 %. 1 e 3 km e lanciata 3 %. Salto da fermo 2 cm. 10 e 20 metri dal video 6 centesimi. Mobilità della caviglia 3 gradi. Le ripetizioni contano sempre.', 'mia+studi', { nuova: true }),
  r('Solo con sé stesso', 'Mai classifiche tra ragazzi.', 'tu'),
]));
corpo.push(sez('23. Ragazze', '', [
  r('Test con le loro soglie', 'Parte alta, velocità, resistenza, salti e massimali. Le trovi nella tabella dei test.', 'tu+studi'),
  r('Pesi', `Per partire, dal suo peso corporeo: gambe al ${pct(SX.FATTORE_PESO_F_BW)}, parte alta al ${pct(SX.FATTORE_PESO_F_BW_ALTO)} di un ragazzo dello stesso peso. Senza massimale circa ${SX.KG_SENZA_MASSIMALE_MAX_F} kg. Poi sale come tutti.`, 'tu+studi'),
  r('Ragazze: il resto è uguale', 'Stesse regole per giornate, partita, dolore e scarico. Il ciclo mestruale oggi non è considerato.', 'mia'),
]));

// ─── Tabelle ────────────────────────────────────────────────────────────────
const AREE: [string, string][] = [['spinta', 'Spinta'], ['tirata', 'Tirata'], ['core', 'Core'], ['lombari', 'Dorsali'], ['squat', 'Squat'], ['affondi', 'Affondi'], ['rdl', 'Stacco'], ['bridge', 'Ponte']];
const scale = AREE.map(([a, label]) => {
  const es = CAT.ESERCIZI.filter((e) => e.area === a).sort((x, y) => x.gradino - y.gradino);
  return tab(`Scala ${label.toLowerCase()}`, 'elenco', undefined, es.map((e, i) => {
    const s = EN.sogliaGradino(a as never, e.gradino);
    const dubbio = (a === 'core' || a === 'lombari') && e.unita === 'reps';
    return [String(i + 1), `${e.nome}: ${s} ${e.unita === 'secondi' ? 'secondi' : 'ripetizioni'}${e.perLato ? ' per lato' : ''}${dubbio ? ' (è troppo: scrivimi il numero giusto)' : ''}`];
  }), undefined, false, dettaglioScala(a, { nome: es[0].nome, soglia: EN.sogliaGradino(a as never, es[0].gradino), secondi: es[0].unita === 'secondi' }, es[es.length - 1].nome));
});
const numero = (v: number | null, u: string, rel?: boolean) => v == null ? '·' : rel ? it(v) : u === 'secondi' && v >= 150 ? `${Math.floor(v / 60)}'${String(Math.round(v % 60)).padStart(2, '0')}"` : it(v);
const UN: Record<string, string> = { reps: 'ripetizioni', secondi: 'secondi', cm: 'cm', kg: '× peso corporeo', punti: 'punti', gradi: 'gradi', 'km/h': 'km/h', rsi: 'RSI' };
type Soglie = { intermedio: number; avanzato: number; pro: number | null };
type RigaTest = { k: string; nome: string; unita: string; m: string[]; f: string[] | null; dettaglio: string[] };
const righeTest: RigaTest[] = [];
const rigaTest = (nome: string, u: string, m: Soglie, f: Soglie, d: string[], rel = false, verso = 'max'): RigaTest => {
  const v = (s: Soglie) => [s.intermedio, s.avanzato, s.pro].map((x) => numero(x, u, rel));
  return { k: chiave(`test ${nome}`), nome, unita: `${rel ? UN.kg : UN[u] ?? u}${verso === 'min' ? ', meno è meglio' : ''}`, m: v(m), f: JSON.stringify(m) === JSON.stringify(f) ? null : v(f), dettaglio: d };
};
/** Come si fa il test: i passi che legge il ragazzo, più il margine sotto cui non è un progresso */
const comeSiFa = (id: string, t: { protocollo?: string; passi?: string[]; inserisci?: string }): string[] => {
  const e = TP.ERRORE_TEST[id.replace(/-(dx|sx)$/, '')];
  const margine = e ? [`Margine: un cambio sotto ${e.val != null ? `${it(e.val)} ${id === 'video:caviglia' ? 'gradi' : /accelerazione|sprint/.test(id) ? 'secondi' : 'cm'}` : `il ${it(e.pct ?? 0)} %`} vale «come l'ultima volta».`] : [];
  const d = [t.protocollo ?? '', ...(t.passi ?? []), t.inserisci ? `Cosa scrive: ${t.inserisci}` : '', ...margine].filter(Boolean);
  if (!d.length) throw new Error(`test senza passi: ${id}`);
  return d;
};
for (const t of CAT.TESTS.filter((x) => !x.scelte && !x.id.endsWith('-sx'))) righeTest.push(rigaTest(t.nome.replace('(destro)', '(per lato)'), t.unita as string, t.soglie, SX.soglieTest(t.id, t.soglie, 'F'), comeSiFa(t.id, t)));
for (const t of T2.TESTS_V2.filter((x) => x.perLato !== 'sx')) righeTest.push(rigaTest(t.perLato ? t.nome.replace(/ \([^)]*\)?$/, '').replace(/ ?(destr[ao]|dx)$/i, '') + ' (per lato)' : t.nome, t.unita, t.soglie, SX.soglieTest(t.id, t.soglie, 'F'), comeSiFa(t.id, t), !!t.lift, t.verso));
const VID: Record<string, [string, string, string]> = { drop_jump: ['Drop jump, dal video', 'rsi', 'max'], pogo: ['Pogo, dal video', 'rsi', 'max'], salto_una_gamba: ['Salto su una gamba, dal video', 'cm', 'max'], caviglia: ['Mobilità della caviglia, dal video', 'gradi', 'max'], accelerazione: ['10 metri, dal video', 'secondi', 'min'], sprint_20: ['20 metri, dal video', 'secondi', 'min'], lanciata: ['Velocità lanciata, dal video', 'km/h', 'max'], cmj: ['Salto da fermo (CMJ), dal video', 'cm', 'max'] };
const videoDi = (k: string) => {
  const t = TV.TEST_VIDEO.find((x) => x.id === (k === 'sprint_20' ? 'accelerazione' : k));
  return { protocollo: t?.cosa, passi: [...(t?.telefono ? [`Telefono: ${t.telefono}`] : []), ...(t?.passi ?? [])] };
};
for (const [k, [nome, u, verso]] of Object.entries(VID)) { const s = TP.SOGLIE_VIDEO[k]; righeTest.push(rigaTest(nome, u, s.M as never, s.F as never, comeSiFa(`video:${k}`, videoDi(k)), false, verso)); }

const oggi = new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' });
// ─── Dai temi ai principi: ogni regola e ogni tabella finisce dentro un principio (scripts/regole-principi.ts)
const { PRINCIPI, DECISIONI, SEZIONE_IN, REGOLA_IN } = await import('./regole-principi');
const dentro = new Map(PRINCIPI.map((p) => [p.id, { regole: [] as Regola[], tabelle: [] as Tabella[] }]));
corpo.forEach((z, i) => {
  const base = SEZIONE_IN[i + 1];
  for (const x of z.regole) {
    const p = dentro.get(REGOLA_IN[x.k] ?? base);
    if (!p) throw new Error(`regola senza principio: ${x.k}`);
    p.regole.push(x);
  }
  for (const t of z.tabelle) { const p = dentro.get(base); if (!p) throw new Error(`tabella senza principio: ${t.k}`); p.tabelle.push(t); }
});
for (const k of Object.keys(REGOLA_IN)) if (!chiavi.has(k)) throw new Error(`regola che non esiste: ${k}`);
const dati = {
  oggi, decisioni: DECISIONI.map((d) => ({ ...d, k: chiave(`decisione ${d.id}`) })),
  principi: PRINCIPI.map((p) => ({ ...p, k: chiave(`principio ${p.id}`), ...dentro.get(p.id)! })), scale, test: righeTest,
};
const json = JSON.stringify(dati).replace(/(\d) %/g, '$1\u00a0%').replace(/</g, '\\u003c');
const modello = readFileSync('scripts/regole-pagina.html', 'utf8');
if (!modello.includes('"%%DATI%%"')) throw new Error('nel modello manca il posto dei dati');
writeFileSync('docs/regole-allenamento.html', modello.replace('"%%DATI%%"', () => json));
const fuori = Object.keys(PAROLE).filter((k) => !parlate.has(k));
if (fuori.length) throw new Error(`spiegazioni senza regola: ${fuori.join(', ')}`);
const avanzano = Object.keys(DETTAGLI).filter((k) => !usati.has(k));
if (avanzano.length) throw new Error(`dettagli senza regola: ${avanzano.join(', ')}`);
console.log(`${DECISIONI.length} da decidere, ${PRINCIPI.length} principi, ${n} regole dentro (${nuove} non ancora nell'app, ${mie} proposte mie), ${righeTest.length} test → docs/regole-allenamento.html`);
