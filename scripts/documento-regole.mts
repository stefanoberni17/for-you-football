/**
 * Il documento da stampare con tutte le regole del Corpo, anche quelle decise ma non ancora costruite (24/12, rifatto il 28/12, Ste: «un documento stampabile di recap e leggibile da
 * parte mia dove posso revisionare bene tutte le logiche e le regole»). I numeri vengono dalle costanti del codice, non
 * sono riscritti a mano: `npx tsx scripts/documento-regole.mts` → docs/regole-allenamento-da-revisionare.pdf.
 * Le frasi si aggiornano qui quando cambia una regola.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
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

const pct = (x: number) => `${Math.round(x * 100)} %`;
const meno = (x: number) => `${Math.round((1 - x) * 100)} %`;
const it = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');
const REG = CAT.REGOLE;

// ─── Righe ──────────────────────────────────────────────────────────────────
type Chi = 'tu' | 'studi' | 'mia' | 'tu+studi' | 'mia+studi';
const CHI: Record<Chi, string> = { tu: 'Tu', studi: 'Studi', mia: 'Mia', 'tu+studi': 'Tu + studi', 'mia+studi': 'Mia + studi' };
let n = 0; let nuove = 0;
const miei: { n: number; t: string }[] = [];
/** Una regola: titolo in grassetto, spiegazione, chi l'ha decisa, `nuova` = decisa ma non ancora online */
const r = (titolo: string, testo: string, chi: Chi, o: { nuova?: boolean } = {}) => {
  n++;
  if (o.nuova) nuove++;
  if (chi.startsWith('mia')) miei.push({ n, t: titolo });
  return `<tr class="${chi.startsWith('mia') ? 'mia' : ''}"><td class="n">${n}</td><td class="t"><b>${titolo}</b>${o.nuova ? ' <span class="nuova">non ancora nell\'app</span>' : ''}<br>${testo}</td><td class="c">${CHI[chi]}</td><td class="v"><i></i> Ok<br><i></i> Cambia</td><td class="nota"></td></tr>`;
};
const sez = (titolo: string, intro: string, righe: string[]) =>
  `<section><table class="regole"><thead><tr><td colspan="5" class="capo"><h2>${titolo}</h2></td></tr><tr class="etichette"><th></th><th>Regola</th><th>Chi l'ha decisa</th><th>Voto</th><th>La tua correzione</th></tr></thead><tbody>${intro ? `<tr class="intro"><td colspan="5">${intro}</td></tr>` : ''}${righe.join('')}</tbody></table></section>`;

const tetti = T.TETTO_GIORNATE;
const corpo: string[] = [];


corpo.push(sez('1. I principi', 'Quello che vale sempre, prima di ogni numero.', [
  r('Il programma si adatta alla persona', 'Al livello, a come sta e a quanto lavoro regge nel tempo. C\'è chi con tanto volume rende di più e chi con lo stesso volume resta affaticato.', 'tu', { nuova: true }),
  r('Si cerca sempre di salire', 'Intensità e volume crescono il più possibile, dentro ai giorni e ai minuti che ha dato, senza sovraccaricarlo.', 'tu', { nuova: true }),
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
const cel = (t: string) => { const k = t.startsWith('No') ? 'no' : t === 'Sì' ? 'si' : 'po'; return `<td class="${k}">${t}</td>`; };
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
const calendario = `<div class="intero"><h3>Il calendario intorno alla partita</h3><table class="cal"><thead><tr><th></th><th>3 giorni prima</th><th>2 giorni prima</th><th>Il giorno prima</th><th>Il giorno dopo</th><th>2 giorni dopo</th><th>3 giorni dopo</th></tr></thead><tbody>${righePartita.map(([a, b]) => `<tr><th>${a}</th>${b.map(cel).join('')}</tr>`).join('')}</tbody></table><p class="intro">Il giorno della partita: nessuna seduta dell'app. Le prime quattro righe sono nuove, non ancora nell'app. Segna direttamente le caselle da cambiare.</p></div>`;
const esempi = `<div class="intero"><h3>La settimana in stagione, con la partita la domenica</h3><table class="cal es"><thead><tr><th>Squadra</th><th>Sedute</th><th>Lunedì</th><th>Mercoledì</th><th>Giovedì</th><th>Venerdì</th></tr></thead><tbody>
<tr><th>2 volte (mar, gio)</th><td>3</td><td>Parte alta pesante, gambe dinamiche senza pesi</td><td>Gambe pesanti, se stanno bene</td><td>Squadra. Le gambe pesanti vengono qui se mercoledì non erano pronte</td><td>Corta: parte alta, poi sprint e salti, meno metri e meno volume</td></tr>
<tr><th>3 volte (mar, mer, ven)</th><td>2</td><td>Parte alta pesante, gambe dinamiche senza pesi</td><td>Squadra</td><td>Gambe pesanti con una massimale, richiamo corto di parte alta se c'è tempo</td><td>Squadra</td></tr>
<tr><th>3 volte (mar, mer, ven)</th><td>1</td><td>Riposo</td><td>Squadra</td><td>Tutto il corpo senza esagerare: 3 core con una massimale, una potenza, un esercizio dietro</td><td>Squadra</td></tr>
</tbody></table><p class="intro">Tre casi decisi insieme. L'app conta i giorni dalla partita, non i nomi: con la partita il sabato tutto si sposta di un giorno.</p></div>`;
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
]) + esempi + calendario);

const offs = `<div class="intero"><h3>La settimana di off season, 5 giorni</h3><table class="cal es"><tbody>
<tr><th>Giorno 1</th><td>Fascia, mobilità, riscaldamento, plio estensiva, sprint, forza, tecnica</td></tr>
<tr><th>Giorno 2</th><td>Fascia, mobilità, resistenza, tecnica</td></tr>
<tr><th>Giorno 3</th><td>Mobilità, fascia, forza parte alta, gambe dinamiche e leggere, tecnica</td></tr>
<tr><th>Giorno 4</th><td>Fascia, mobilità, resistenza (più leggera, esercizi in campo), tecnica</td></tr>
<tr><th>Giorno 5</th><td>Mobilità, fascia, plio e rapidità o velocità sul corto, forza, tecnica</td></tr>
</tbody></table><p class="intro">Decisa da te il 28/12. Dipende da cosa vuole allenare. Non ancora nell'app.</p></div>`;
corpo.push(sez('4. Off season e preparazione', 'La preparazione avrà un capitolo suo, da fare insieme: settimane a disposizione, vacanze in mezzo, come la chiede il ragazzo.', [
  r('Prima il volume, poi la qualità', 'Le prime settimane più volume e resistenza aerobica. Poi lavori sempre più brevi, meno resistenza, e più forza, esplosività e velocità. Anche la forza parte graduale.', 'tu', { nuova: true }),
  r('L\'ordine della resistenza', 'Aerobica, poi metabolico, poi resistenza alla velocità. Oggi l\'app non ha un ordine nel tempo.', 'tu', { nuova: true }),
  r('Se le settimane sono poche si taglia la fine', '8 settimane: 3 aerobica, 3 metabolico, 2 resistenza alla velocità. 6 settimane: 3, 2, 1. Con 4 o 5 niente resistenza alla velocità. Con 2 o 3 quasi solo aerobica. L\'ultima sempre più leggera.', 'mia', { nuova: true }),
  r('Chi ha meno di 5 giorni', '4 giorni: esce il giorno 4. 3 giorni: restano 1, 2 e 5, con la parte alta dentro.', 'mia', { nuova: true }),
]) + offs);

corpo.push(sez('5. La seduta di forza', 'Circa un\'ora. Prende il posto delle sedute «a serie» di oggi, quelle da 3-4 serie al 65 % del massimo.', [
  r('Il riscaldamento', 'Mobilità e tenute brevi: Copenhagen e wall sit da 30 secondi, massimo 1 minuto. Anche esercizi di coordinazione con la pallina da tennis, quando li avrai registrati.', 'tu', { nuova: true }),
  r('2 o 3 esercizi core, a giri', 'Zone diverse (gambe, spinta, tirata), così mentre lavora una l\'altra recupera. Tra un esercizio e l\'altro 1 minuto e mezzo o 2.', 'tu', { nuova: true }),
  r('Primo giro', 'Per ogni core una serie di avvicinamento al 60-70 % del peso, 3-5 ripetizioni, poi la massimale da 3-4. Niente seconda serie all\'80 %: diventerebbe una piramide.', 'tu', { nuova: true }),
  r('Secondo giro: la seconda massimale', 'La seconda massimale. Stesso peso se la prima è uscita pulita con almeno una di riserva, altrimenti 5 % in meno.', 'mia', { nuova: true }),
  r('Terzo giro', 'Una serie più leggera: 5-10 % in meno, 4-5 ripetizioni.', 'tu', { nuova: true }),
  r('Poi la potenza', 'Movimenti veloci e fluidi, che allenano forza e coordinazione insieme (sezione 7).', 'tu', { nuova: true }),
  r('In fondo il contorno della forza', '2 o 3 esercizi, 2-3 serie: uno dietro o lombari, uno polpacci o caviglia, uno core. Nel mese due esercizi dietro per ogni davanti.', 'mia', { nuova: true }),
  r('La seduta di forza con meno tempo', '60 minuti: tutta. 45: via il giro leggero e un contorno. 30: solo i core e una potenza.', 'mia', { nuova: true }),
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
const tabCore = `<div class="intero"><h3>I sei core e le alternative</h3><table class="cal es"><thead><tr><th></th><th>Palestra</th><th>Manubri a casa</th><th>Kettlebell</th><th>Corpo libero</th></tr></thead><tbody>${CORE.map((x) => `<tr><th>${x[0]}</th>${x.slice(1).map((y) => `<td>${y}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="intro">Nel setup manca «Manubri a casa». Alcuni esercizi non sono in catalogo e servirà un video: li elenco quando li aggiungo.</p></div>`;
corpo.push(sez('6. Gli esercizi core', 'Sono quelli su cui si misura se il ragazzo sta salendo.', [
  r('Uno per zona', 'Il più pesante che riesce a fare pulito con quello che ha.', 'tu', { nuova: true }),
  r('Se il peso non basta', 'Una gamba o un braccio alla volta, poi la discesa in 3-5 secondi. Mai arrivare a 15-20 ripetizioni.', 'mia', { nuova: true }),
  r('Per tirare serve la sbarra', 'Gli si consiglia di comprarla o trovarla. Senza, Gorilla Row, o dorso a terra e con gli elastici, dicendo che la forza non sale allo stesso modo.', 'tu', { nuova: true }),
  r('Dietro, senza bilanciere', 'Il ponte a una gamba con il tallone sul rialzo: in tenuta, o 6-10 ripetizioni, poi con il peso sul bacino. È il più vicino alla corsa.', 'tu', { nuova: true }),
  r('Il Nordic è un core', 'Da fresco, a inizio seduta, dopo il riscaldamento o una serie assistita. Mai a meno di 3 giorni dalla partita.', 'tu', { nuova: true }),
]) + tabCore);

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
const tabFresco = `<div class="intero"><h3>Chi va prima</h3><table class="cal es"><thead><tr><th></th><th>Tipo di esercizio</th><th>Freschezza che serve</th></tr></thead><tbody>${FRESCO.map((x) => `<tr><th>${x[0]}</th><td>${x[1]}</td><td>${x[2]}</td></tr>`).join('')}</tbody></table></div>`;
corpo.push(sez('8. Cosa si fa da freschi', 'Ogni esercizio ha un tipo, dieci in tutto. L\'elenco completo delle gambe, da correggere, è in docs/parte-bassa-tabella.md.', [
  r('Sprint solo da freschi', 'Per primi nella seduta, dopo il riscaldamento. Il giorno prima niente forza massima di gambe né salti intensi.', 'tu', { nuova: true }),
  r('Se è stanco o ha le gambe dure, niente sprint', 'Quel giorno si spostano o si saltano.', 'tu', { nuova: true }),
]) + tabFresco);

corpo.push(sez('9. I test sui core e i chili', '', [
  r('Un test per ogni core che usa', 'Si sale di peso e si fa una serie pesante da 3-5 pulite, con una di riserva. Il massimale lo stima l\'app. A corpo libero vale il gradino più duro che viene pulito.', 'tu', { nuova: true }),
  r('I test dentro le prime sedute', 'Al posto della prima massimale: in due sedute, A e B, sono fatti tutti e sei. Quelli di parte alta anche il giorno dopo la partita. Chi i suoi numeri li sa li scrive.', 'mia', { nuova: true }),
  r('Decide il test, non l\'età', 'Nessun limite uguale per tutti sui chili, minorenni compresi. Oggi l\'app si ferma al 60, 70 o 90 % secondo età, esperienza e livello.', 'tu', { nuova: true }),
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
  r('Quando la dose scende', 'Voto medio 9,5 o più, oppure meno del previsto in metà delle serie: un passo indietro.', 'mia'),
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

corpo.push(sez('13. Quanto lavoro regge', 'Si scopre col tempo: si aumenta e si guarda come risponde. Prende il posto del −15 % e +15 % uguali per tutti.', [
  r('La settimana più piena retta bene', 'Core non scesi e fresco alla partita. Gambe e parte alta contate a parte; la squadra pesa nelle gambe.', 'mia', { nuova: true }),
  r('Quando si aggiunge lavoro', `Dopo ${LR.SETTIMANE_PER_SALIRE} settimane rette allo stesso lavoro: +${Math.round(LR.PASSO_VOLUME * 100)} %. Prima chili, ripetizioni e gradini, poi una o due serie sui core, poi una seduta in più.`, 'mia', { nuova: true }),
  r('Se dorme poco il lavoro non sale', 'Il lavoro non sale, anche se gli esercizi vanno bene.', 'mia', { nuova: true }),
  r('Quando cala e si stanca troppo', `Si torna al carico delle settimane prima, quello che reggeva bene, e si risale più piano (+${Math.round(LR.PASSO_VOLUME_PIANO * 100)} %). L'app ricorda per 4 mesi dove si è fermato.`, 'mia', { nuova: true }),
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
  return `<div class="scala"><h3>${label}</h3><ol>${es.map((e) => {
    const s = EN.sogliaGradino(a as never, e.gradino);
    const tempoSuReps = (a === 'core' || a === 'lombari') && e.unita === 'reps';
    return `<li>${e.nome} <b>${s}${e.unita === 'secondi' ? '"' : ''}${tempoSuReps ? ' (?)' : ''}</b>${e.perLato ? ' <small>per lato</small>' : ''}</li>`;
  }).join('')}</ol></div>`;
}).join('');
const numero = (v: number | null, u: string, rel?: boolean) => v == null ? '·' : rel ? it(v) : u === 'secondi' && v >= 150 ? `${Math.floor(v / 60)}'${String(Math.round(v % 60)).padStart(2, '0')}"` : it(v);
const UN: Record<string, string> = { reps: 'ripetizioni', secondi: 'secondi', cm: 'cm', kg: '× peso corporeo', punti: 'punti', gradi: 'gradi', 'km/h': 'km/h', rsi: 'RSI' };
const rigaTest = (nome: string, u: string, m: { intermedio: number; avanzato: number; pro: number | null }, f: { intermedio: number; avanzato: number; pro: number | null }, rel = false, verso = 'max') => {
  const uguale = JSON.stringify(m) === JSON.stringify(f);
  const v = (s: typeof m) => [s.intermedio, s.avanzato, s.pro].map((x) => `<td>${numero(x, u, rel)}</td>`).join('');
  return `<tr><th>${nome}</th><td class="u">${rel ? UN.kg : UN[u] ?? u}${verso === 'min' ? ', meno è meglio' : ''}</td>${v(m)}${uguale ? '<td colspan="3" class="ug">uguale</td>' : v(f)}<td class="nota"></td></tr>`;
};
const righeTest: string[] = [];
for (const t of CAT.TESTS.filter((x) => !x.scelte && !x.id.endsWith('-sx'))) righeTest.push(rigaTest(t.nome.replace('(destro)', '(per lato)'), t.unita as string, t.soglie, SX.soglieTest(t.id, t.soglie, 'F')));
for (const t of T2.TESTS_V2.filter((x) => x.perLato !== 'sx')) righeTest.push(rigaTest(t.perLato ? t.nome.replace(/ \([^)]*\)?$/, '').replace(/ ?(destr[ao]|dx)$/i, '') + ' (per lato)' : t.nome, t.unita, t.soglie, SX.soglieTest(t.id, t.soglie, 'F'), !!t.lift, t.verso));
const VID: Record<string, [string, string, string]> = { drop_jump: ['Drop jump, dal video', 'rsi', 'max'], pogo: ['Pogo, dal video', 'rsi', 'max'], salto_una_gamba: ['Salto su una gamba, dal video', 'cm', 'max'], caviglia: ['Mobilità della caviglia, dal video', 'gradi', 'max'], accelerazione: ['10 metri, dal video', 'secondi', 'min'], sprint_20: ['20 metri, dal video', 'secondi', 'min'], lanciata: ['Velocità lanciata, dal video', 'km/h', 'max'], cmj: ['Salto da fermo (CMJ), dal video', 'cm', 'max'] };
for (const [k, [nome, u, verso]] of Object.entries(VID)) { const s = TP.SOGLIE_VIDEO[k]; righeTest.push(rigaTest(nome, u, s.M as never, s.F as never, false, verso)); }

const font = (f: string) => `data:font/woff2;base64,${readFileSync(`app/fonts/${f}`).toString('base64')}`;
const oggi = new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' });
const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Le regole dell'allenamento</title><style>
@font-face{font-family:Outfit;src:url(${font('outfit-latin-wght.woff2')}) format('woff2');font-weight:100 900}
@page{size:A4;margin:14mm 12mm 15mm}
*{box-sizing:border-box}body{font-family:Outfit,sans-serif;font-size:10.4pt;line-height:1.38;color:#15201b;margin:0}
h1{font-size:27pt;line-height:1.1;margin:0 0 3mm;font-weight:700}h2{font-size:15.5pt;margin:0 0 1.5mm;color:#0f6b44;font-weight:650;break-after:avoid}h3{font-size:11.5pt;margin:4mm 0 1.5mm;break-after:avoid}
p{margin:0 0 2.5mm}.intro{color:#46554d;break-after:avoid}
section{margin:0 0 8mm}
table{width:100%;border-collapse:collapse}thead{display:table-header-group}tr{break-inside:avoid}
.regole th{font-size:8pt;text-align:left;color:#5d6b64;font-weight:500;border-bottom:1.2pt solid #15201b;padding:0 1.5mm 1mm}
.regole td{border-bottom:.5pt solid #b9c4be;padding:2mm 1.5mm;vertical-align:top}
.regole td.capo{border:0;padding:0}.regole tr.intro{break-after:avoid}.regole tr.intro td{padding:1.5mm;color:#46554d}.regole .n{width:9mm;font-weight:700;color:#0f6b44}.regole .t b{font-weight:650}.regole .c{width:17mm;font-size:8.6pt}.regole .v{width:18mm;font-size:8.8pt;white-space:nowrap;line-height:1.75}
.regole .nota{width:52mm;border-left:.5pt solid #b9c4be}.regole tr.mia .c{font-weight:700}
.regole tr.mia td.n{box-shadow:inset 1.6mm 0 0 #e0a100;padding-left:2.6mm}
.v i,.box{display:inline-block;width:3.4mm;height:3.4mm;border:.8pt solid #15201b;vertical-align:-.5mm;margin-right:.8mm}
.nuova{font-size:7.8pt;font-weight:600;background:#dcefe5;color:#0b5636;border-radius:2mm;padding:.2mm 1.6mm;white-space:nowrap}
.cal th,.cal td{border:.5pt solid #9aa8a1;padding:1.15mm 1.2mm;font-size:8.8pt;text-align:center;vertical-align:middle}.cal tbody th{text-align:left;font-weight:600;width:33mm}.cal thead th{font-weight:600}
.cal.es td{text-align:left}.cal.es tbody th{width:32mm}.cal .si{background:#e3f3ea}.cal .no{background:#f0f0f0;color:#5b5b5b}.cal .po{background:#fff2cc}
.intero{break-inside:avoid;margin:5mm 0 8mm}.intero .intro{break-after:auto;margin-top:1.5mm}.scale{columns:2;column-gap:8mm}.scala{break-inside:avoid;margin-bottom:4mm}.scala h3{margin-top:0}.scala ol{margin:0;padding-left:6mm}.scala li{margin:.6mm 0}.scala small{color:#5d6b64}
.test th,.test td{border-bottom:.5pt solid #b9c4be;padding:1.3mm 1.2mm;font-size:8.9pt;text-align:center}.test tbody th,.test .u{text-align:left}.test tbody th{font-weight:600}.test .u{color:#46554d;font-size:8.2pt}.test thead th{font-weight:600}.test .ug{color:#5d6b64}.test .nota{width:30mm;border-left:.5pt solid #b9c4be}
.come{border:1pt solid #15201b;padding:4mm 5mm;margin:5mm 0}.come p:last-child{margin:0}
ul{margin:0 0 3mm;padding-left:5mm}li{margin:.8mm 0}.pagina{break-before:page}
.righe div{border-bottom:.6pt solid #9aa8a1;height:9mm}.prime{columns:2;column-gap:8mm}
</style></head><body>
<h1>Le regole dell'allenamento</h1>
<p>For You Football, il Corpo. Per Ste, da rileggere e correggere. ${oggi}.</p>
<div class="come"><p><b>Come usarlo.</b> Ogni regola ha un numero. Segna Ok o Cambia e scrivi accanto quella giusta, anche a parole tue. Poi mandami una foto delle pagine, o solo i numeri con la correzione: «42: fino a 5 serie».</p>
<p><b>Chi l'ha decisa.</b> <b>Tu</b>: me l'hai detta tu. <b>Studi</b>: viene dalla ricerca. <b>Mia</b>: proposta o numero scelto da me, che non hai ancora confermato (riga con la barra gialla).</p>
<p><b>Cosa c'è già.</b> Le righe con <span class="nuova">non ancora nell'app</span> sono decise o proposte, ma il ragazzo oggi non le vede: %%NUOVE%% su %%TUTTE%%. Tutte le altre sono già in funzione, e i loro numeri sono letti dal programma.</p></div>
%%PRIME%%
${corpo.join('')}
<section class="pagina"><h2>Le scale</h2><p class="intro">Il numero in grassetto è la soglia: quando la fa, passa all'esercizio dopo. I secondi hanno il segno ". Dove c'è (?) sono 60 ripetizioni, il numero dei secondi applicato alle ripetizioni: è troppo, scrivimi quello giusto.</p><div class="scale">${scale}</div></section>
<section class="pagina"><h2>Le soglie dei test</h2><p class="intro">Da quale risultato si è Intermedi, Avanzati, PRO. I massimali sono in rapporto al peso corporeo: 1,3 vuol dire 1,3 volte il suo peso. Intermedio qui è il primo traguardo: per gli allenamenti vale ancora Base. I Two-Touch Wall Passes (muro a due tocchi) hanno numeri scelti da me, da confermare.</p>
<table class="test"><thead><tr><th></th><th></th><th colspan="3">Ragazzi</th><th colspan="3">Ragazze</th><th>Correzione</th></tr><tr><th></th><th></th><th>Int.</th><th>Av.</th><th>PRO</th><th>Int.</th><th>Av.</th><th>PRO</th><th></th></tr></thead><tbody>${righeTest.join('')}</tbody></table></section>
<section class="pagina"><h2>Quanto fidarsi</h2><ul>
<li><b>Solido:</b> una o due sedute di forza a settimana bastano per mantenere e migliorare; dopo una partita servono 2-3 giorni per tornare come prima; la forza vera arriva con poche ripetizioni difficili.</li>
<li><b>Così così:</b> sprint corti due giorni prima della partita, parte alta il giorno dopo, Nordic, Copenhagen, quanti salti a seduta. Pochi studi, spesso su professionisti.</li>
<li><b>Nessuno lo sa:</b> le percentuali precise, il +30 %, quanto scendere da stanchi, tutte le massimali prima e le serie leggere dopo. Si tarano sui ragazzi veri.</li></ul>
<p>Quasi tutti gli studi parlano di professionisti o giovani d'élite. Quasi nessuno di dilettanti che si allenano da soli con un'app. Le fonti sono in docs/ricerca-metodo-2026-10.md, docs/ricerca-forza-2026-12.md e docs/lettura-360.md.</p>
<p><b>Come sono state provate.</b> Le regole già nell'app: test automatici e stagioni finte da 12 settimane. La lettura della stanchezza: cinque ragazzi finti di carattere diverso, da 16 a 40 settimane. La nuova seduta di forza e le settimane nuove: ancora niente, vanno prima costruite.</p>
<h2 style="margin-top:8mm">Cosa manca, secondo te</h2><div class="righe">${'<div></div>'.repeat(14)}</div></section>
</body></html>`;
const prime = `<section><h2>Se hai poco tempo, guarda queste</h2><p class="intro">Sono le proposte e i numeri scelti da me che non hai ancora confermato.</p><ul class="prime">${miei.map((m) => `<li><b>${m.n}.</b> ${m.t}</li>`).join('')}</ul></section>`;
const pagina = html.replace('%%PRIME%%', prime).replace('%%NUOVE%%', String(nuove)).replace('%%TUTTE%%', String(n)).replace(/(\d) %/g, '$1\u00a0%');

const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await b.newPage();
await p.setContent(pagina, { waitUntil: 'load' });
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: 'docs/regole-allenamento-da-revisionare.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#555;font-family:sans-serif">Le regole dell\'allenamento · pagina <span class="pageNumber"></span> di <span class="totalPages"></span></div>' });
await b.close();
console.log(`${n} regole, ${nuove} non ancora nell'app, ${miei.length} scelte da confermare → docs/regole-allenamento-da-revisionare.pdf`);
