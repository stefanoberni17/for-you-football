/**
 * Il documento da stampare con tutte le regole del Corpo (24/12, Ste: «un documento stampabile di recap e leggibile da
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
const PA = await import('../lib/trainingParteAlta');
const PB = await import('../lib/trainingParteBassa');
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
let n = 0;
const miei: { n: number; t: string }[] = [];
/** Una regola: titolo in grassetto, spiegazione, chi l'ha decisa, `nuova` = cambiata il 24/12 */
const r = (titolo: string, testo: string, chi: Chi, o: { nuova?: boolean } = {}) => {
  n++;
  if (chi.startsWith('mia')) miei.push({ n, t: titolo });
  return `<tr class="${chi.startsWith('mia') ? 'mia' : ''}"><td class="n">${n}</td><td class="t"><b>${titolo}</b>${o.nuova ? ' <span class="nuova">cambiata oggi</span>' : ''}<br>${testo}</td><td class="c">${CHI[chi]}</td><td class="v"><i></i> Ok<br><i></i> Cambia</td><td class="nota"></td></tr>`;
};
const sez = (titolo: string, intro: string, righe: string[]) =>
  `<section><table class="regole"><thead><tr><td colspan="5" class="capo"><h2>${titolo}</h2></td></tr><tr class="etichette"><th></th><th>Regola</th><th>Chi l'ha decisa</th><th>Voto</th><th>La tua correzione</th></tr></thead><tbody>${intro ? `<tr class="intro"><td colspan="5">${intro}</td></tr>` : ''}${righe.join('')}</tbody></table></section>`;

const tetti = T.TETTO_GIORNATE;
const corpo: string[] = [];

corpo.push(sez('1. Come nasce la settimana', 'Ogni lunedì, alla prima apertura, il ragazzo trova la settimana pronta.', [
  r('Claude propone, le regole decidono', 'Claude sceglie quali sedute mettere e in che giorno. Quante serie, quante ripetizioni, quanti chili e tutti i limiti li mette il programma. Una settimana che rompe una regola viene corretta o rifiutata.', 'tu'),
  r('Il primo obiettivo è il filo', `Con almeno 3 giornate fisiche il primo obiettivo c'è in 2, nei primi giorni disponibili. Fanno eccezione velocità e kettlebell. I primi ${RQ.FOCUS_OBBLIGATORI} obiettivi ci sono sempre.`, 'tu'),
  r('«Tutto, in equilibrio»', 'Nessun obiettivo obbligatorio, ma almeno 2 aspetti diversi a settimana. Si parte da quelli fatti meno nel mese.', 'tu'),
  r('Il mese riequilibra', `Tra gli obiettivi dopo il primo sale quello più indietro nelle ultime ${M.MESE_SETTIMANE} settimane. Un aspetto messo per ${M.SALTI_PER_DOMANDA} settimane e mai fatto non si insiste: l'app chiede «vuoi davvero allenarlo?».`, 'tu'),
  r('Neuromuscolare prima, resistenza dopo', 'Nella seduta prima velocità, salti e forza; poi la resistenza; la tecnica in fondo o in una giornata sua.', 'tu+studi'),
  r('Cosa non sta nello stesso giorno', 'Velocità con resistenza. Forza massima con resistenza. Resistenza alla velocità con i salti. La forza massima seguita da pochi salti invece va bene.', 'tu'),
  r('Le sedute saltate', 'Quelle fisiche tornano nella settimana dopo. Quelle leggere no. Una seduta si sposta al giorno dopo una volta sola, e solo se le regole lo permettono.', 'tu'),
  r('Quello che ha fatto resta', `Se rifà la settimana, le sedute già fatte non si toccano e contano nei limiti. Può rifarla ${RQ.PIANI_MAX_SETTIMANA} volte a settimana.`, 'tu'),
  r('Se Claude non passa', 'Si tengono le sue giornate buone e le altre le costruiscono le regole. Se manca qualcosa di quello che voleva, glielo diciamo. Mai una «settimana base» uguale per tutti.', 'tu'),
]));

corpo.push(sez('2. Quanto si allena', '', [
  r('Sedute fisiche a settimana', `In stagione al massimo ${S.maxSeduteFisiche('in_season')}. Fuori stagione ${S.maxSeduteFisiche('off_season')}. In preparazione con la squadra ${S.maxSeduteFisiche('preparazione_squadra')}. In più fino a 2 leggere: fascia, tecnica, recupero.`, 'tu'),
  r('Durata massima', `In stagione ${S.MAX_DURATA_PER_FASE.in_season} minuti, fuori stagione ${S.MAX_DURATA_PER_FASE.off_season}, preparazione ${S.MAX_DURATA_PER_FASE.preparazione_squadra}. Sotto, vale il tempo scelto dal ragazzo: se non ci sta, escono prima i pezzi facoltativi e poi entra la versione breve.`, 'tu'),
  r('Giornate per qualità, a settimana', `Velocità ${tetti.velocita} (${T.VELOCITA_GIORNATE_OFF_SEASON} fuori stagione se è il primo obiettivo). Salti ${tetti.pliometria}. Gambe ${tetti.gambe}. Parte alta ${tetti.parte_alta}. Resistenza ${T.RESISTENZA_GIORNATE_IN_SEASON} in stagione, ${tetti.resistenza} fuori, ${T.RESISTENZA_GIORNATE_SENZA_SQUADRA} se non ha né squadra né partite. Kettlebell 1. Velocità e salti mai due giorni di fila.`, 'tu'),
  r('La forza esplosiva conta come gambe', 'Entra nelle 3 giornate di gambe. Prima non contava. Il kettlebell resta a parte, con la sua giornata.', 'mia', { nuova: true }),
  r(`Mai più di ${T.GAMBE_INTENSE_DI_FILA_MAX} giorni di fila con le gambe intense`, 'Contano forza gambe, esplosiva, kettlebell, salti e velocità. Il terzo giorno è parte alta, tecnica, fascia o recupero. Vale anche se sposta una seduta. Gli studi non dicono che sia pericoloso: è prudenza per le articolazioni e per arrivare fresco.', 'mia', { nuova: true }),
  r('Si sale una seduta alla volta', `Per ogni parte (alta, gambe e corsa, tecnica) al massimo una seduta in più della settimana più piena delle ultime 3. Se ne chiede di più, ne ha una in più facoltativa. Non sale se la settimana prima aveva un voto medio da ${L.VOTO_FERMA_PROGRESSIONE} in su.`, 'tu'),
  r('Tetto di carico', `Fino al +${Math.round((L.AUMENTO_SETTIMANA_MAX - 1) * 100)} % sulla media delle ultime ${L.SETTIMANE_PARTI} settimane, o la settimana più carica che ha già retto. Nelle gambe conta anche quello che fa con la squadra. Il numero è buon senso: gli studi si contraddicono.`, 'mia+studi'),
  r('Chi comincia', 'Fa le giornate che ha chiesto, senza tetto.', 'tu'),
  r('Dopo uno stop', `Dopo 2 settimane senza sedute: ${L.SEDUTE_DOPO_STOP} sedute da fare, le altre facoltative.`, 'tu'),
]));

// ─── La partita: il calendario ──────────────────────────────────────────────
const cel = (t: string) => { const k = t.startsWith('No') ? 'no' : t.startsWith('Sì') && t.length <= 2 ? 'si' : 'po'; return `<td class="${k}">${t}</td>`; };
const g = RC.GAMBE_DOPO_PARTITA;
const righePartita: [string, string[]][] = [
  ['Forza gambe a serie', ['Sì', 'Sì', 'No', `${pct(g.intera)} delle serie`, 'Sì', 'Sì']],
  ['Forza massima', ['No', 'No', 'No', 'No', 'Sì', 'Sì']],
  ['Nordic', ['Sì', 'No', 'No', 'No', 'Sì', 'Sì']],
  ['Esplosiva e kettlebell', ['Sì', 'No', 'No', 'No', 'Sì', 'Sì']],
  ['Salti intensi', ['Sì', `Pochi: ${R.PLIO_INTENSIVA_MENO2.serieMax} × ${R.PLIO_INTENSIVA_MENO2.repsMax}`, 'No', 'No', 'Sì', 'Sì']],
  ['Velocità', ['Sì', `Fino a ${V.VELOCITA_PURA_METRI} m, max ${R.SPRINT_MAX_VICINO_PARTITA}`, 'Solo il tuo blocco pre partita', 'No', `Fino a ${V.VELOCITA_PURA_METRI} m`, `Fino a ${V.VELOCITA_PURA_METRI} m`]],
  ['Resistenza', ['Sì', 'No', 'No', 'No', 'Sì', 'Sì']],
  ['Parte alta', ['Sì', 'Sì', 'No', 'Breve', 'Sì', 'Sì']],
  ['Tecnica', ['Sì', 'Sì', `Leggera, max ${TC.TIRI_MAX_GIORNO_PRIMA} tiri`, 'Palleggi e passaggi', 'Sì', 'Sì']],
  ['Fascia e rolling', ['Sì', 'Sì', 'Sì', 'Sì', 'Sì', 'Sì']],
];
const calendario = `<div class="intero"><h3>Il calendario intorno alla partita</h3><table class="cal"><thead><tr><th></th><th>3 giorni prima</th><th>2 giorni prima</th><th>Il giorno prima</th><th>Il giorno dopo</th><th>2 giorni dopo</th><th>3 giorni dopo</th></tr></thead><tbody>${righePartita.map(([a, b]) => `<tr><th>${a}</th>${b.map(cel).join('')}</tr>`).join('')}</tbody></table><p class="intro">Il giorno della partita: nessuna seduta. Il «giorno dopo» vale per chi ha giocato tutta la partita o non ha ancora risposto a «com'è andata?». Segna direttamente le caselle da cambiare.</p></div>`;

corpo.push(sez('3. La partita', '', [
  r('Gambe il giorno dopo, da quanto ha giocato', `Partita intera ${pct(g.intera)} delle serie. Meno di ${RC.PARTITA_MINUTI_PIENI} minuti e fatica fino a ${RC.PARTITA_MENO_RPE}: ${pct(g.meno)}. Meno di ${RC.PARTITA_META_MINUTI}: ${pct(g.meta)}. Meno di ${RC.PARTITA_SPEZZONE_MINUTI}: ${pct(g.spezzone)}. Gli studi dicono che dopo 48-72 ore non si è ancora recuperato; le percentuali le hai scelte tu.`, 'tu+studi'),
  r('Se non è entrato', `O se ha giocato fino a ${RC.PARTITA_POCO_MINUTI} minuti con fatica sotto ${RC.PARTITA_POCO_RPE}: il giorno dopo si allena normalmente.`, 'tu'),
  r(`Partita da ${RC.PARTITA_RECUPERO_RPE} su 10`, 'Il giorno dopo solo recupero: corsetta lenta, rolling, yoga. Il secondo giorno più leggero.', 'tu'),
  r('Velocità lunga dopo la partita', `Sprint oltre ${V.VELOCITA_PURA_METRI} metri mai prima di ${V.VELOCITA_PURA_DOPO_PARTITA_GIORNI + 1} giorni dalla partita giocata tutta. Se ha giocato meno di ${RC.PARTITA_INTERA_MINUTI} minuti con poca fatica, da 2 giorni dopo si può.`, 'tu'),
  r('Resistenza a metà settimana', `Da ${RE.RE_DOPO_PARTITA} giorni dopo a ${RE.RE_FINESTRA_PRIMA} giorni prima. Con la partita la domenica: da martedì a giovedì, meglio mercoledì.`, 'tu'),
  r('Il giorno prima', 'Il tuo blocco pre partita da 20 minuti, tecnica leggera facoltativa, fascia.', 'tu'),
]) + calendario);

corpo.push(sez('4. La squadra', 'Dopo ogni allenamento con la squadra e ogni partita l\'app chiede «com\'è andata?».', [
  r('La squadra pesa nel carico', `Fatica per minuti, dalle sue risposte. Se non risponde: fatica ${L.RPE_SQUADRA} per l'allenamento, ${L.RPE_PARTITA} per la partita.`, 'tu+studi'),
  r('Differenza tra previsto e vero', `Fino a ${RC.RESOCONTO_NIENTE_DELTA} punti: non cambia niente. Da ${RC.RESOCONTO_PROPOSTA_DELTA} punti in su: nella seduta dopo qualche serie diventa facoltativa (se è più stanco) o si può aggiungere (se è più fresco).`, 'tu'),
  r(`Fatica da ${RC.RESOCONTO_FATICA_ALTA} in su, o un fastidio`, `I ${RC.RESOCONTO_GIORNI_RIDOTTI} giorni dopo sono più leggeri: serie −${meno(RC.RESOCONTO_LEGGERO_SCALA)}, e yoga di recupero.`, 'tu'),
  r('Due giorni duri di fila con la squadra', `La seduta dopo ha le ripetizioni −${meno(RC.RESOCONTO_REPS_RIDOTTE)}.`, 'tu'),
  r('Gli sprint della squadra', `Se in settimana la squadra fa già rapidità e velocità, gli sprint dell'app scendono da ${T.SPRINT_MAX_SETTIMANA} a ${T.SPRINT_MAX_SETTIMANA_CON_SQUADRA}. L'app lo sa se il ragazzo lo segna nel setup o nella risposta dopo l'allenamento.`, 'mia', { nuova: true }),
  r('Non si raddoppia', 'Quello che la squadra fa già forte non si ripete, a meno che sia un suo obiettivo. Il giorno dopo un allenamento da 8 in su si lavora su altro o in versione breve. Non è vietato allenarsi.', 'tu'),
]));

corpo.push(sez('5. Il livello e le tue sedute', 'Le tue sedute hanno un codice (B1, B2, A1…). Il ragazzo il codice non lo vede.', [
  r('Il livello viene dai test, qualità per qualità', 'Base, Avanzato, PRO. Può essere Avanzato nei salti e Base nelle gambe. Senza test parte da Base. Con un solo test sale al massimo di un livello.', 'tu'),
  r('Quando passa al codice dopo', `Dopo ${MB.FACILI_DI_FILA} «facile» di fila. «Giusto» resta lì. «Duro», o voto della seduta da ${MB.VOTO_SEDUTA_DURO} in su, va alla versione breve o al codice prima. Un codice non si salta mai.`, 'tu'),
  r('L\'assaggio del livello sopra', `Finiti i codici del suo livello, dopo ${MB.ASSAGGIO_SETTIMANE} settimane facili prova il primo del livello sopra con meno serie (−30 %). Dopo altre ${MB.ASSAGGIO_SETTIMANE} buone lo fa pieno. Più su non va senza rifare i test.`, 'tu'),
  r('Le tue sedute di gambe e parte alta diventano sue', 'Fatti i test, l\'app le compone sui gradini che il ragazzo regge davvero (tabella a pagina «Le scale»), al posto delle tue B1, B2…', 'tu'),
  r('Portiere', 'Le sedute P1 sono solo per i portieri.', 'tu'),
]));

corpo.push(sez('6. Come sale e scende ogni esercizio', `La scala del voto. Serie: 1-${RP.SERIE_FACILE_MAX} facile, 5-6 giusta, 7-8 dura, 9-10 al limite. Seduta intera: 1-${RP.SEDUTA_FACILE_MAX} facile, 6 giusta, 7-8 dura, 9-10 al limite.`, [
  r('Contano le ripetizioni fatte', 'Ne aveva 8 e ne fa 10 senza che sia dura: la volta dopo si parte da 10.', 'tu'),
  r('Il passo in più', `Dopo ${AD.SEDUTE_FACILI_PER_SALIRE} sedute facili di fila. +1 o 2 ripetizioni, +5 o 10 secondi, +${it(DO.PASSO_KG_PCT * 100)} % di peso. Kettlebell: +${DO.KB_PASSO_KG} kg.`, 'tu'),
  r('Fermo sulla stessa dose', `Dopo ${AD.SEDUTE_GIUSTE_PER_SALIRE} sedute di fila tutte «giuste» sale lo stesso di un passo.`, 'mia'),
  r('Quando scende', 'Voto medio 9,5 o più, oppure meno del previsto in metà delle serie: un passo indietro.', 'mia'),
  r('Il massimo e il minimo', `Mai oltre il +${Math.round(DO.PROGRESSIONE_MAX_DRIFT * 100)} % sulla tua dose, a meno che lui ne abbia già fatte di più: allora vale quello, fino al doppio. Mai sotto il ${pct(DO.PAVIMENTO_PCT)}. Tenute mai oltre ${DO.SECONDI_MAX / 60} minuti. I chili non hanno massimo. Nei salti, nella velocità e nell'esplosiva resta il +30 %.`, 'mia', { nuova: true }),
  r('A corpo libero si cambia esercizio', 'Raggiunta la soglia del gradino, anche dentro una seduta, si passa al gradino dopo con il 70 % della dose. Non si fanno 50 ripetizioni.', 'tu+studi'),
  r('Già in settimana', `Se tutte le serie hanno voto fino a ${RP.SERIE_FACILE_MAX}, le altre sedute della settimana salgono subito di un passo.`, 'tu'),
  r('Prima pulito, poi pesante', `«Non riesco», o «faccio fatica» ${E.FATICA_DI_FILA} volte di fila: peso −${meno(E.ESECUZIONE_KG_SCALA)} oppure ripetizioni −${meno(E.ESECUZIONE_DOSE_SCALA)}, o il gradino sotto. Si risale dopo ${E.OK_PER_SBLOCCARE_SALI} volte «ok».`, 'tu'),
  r('Se ancora non viene', `L'esercizio va nell'EMOM con ${E.EMOM_DIFFICOLTA_REPS} ripetizioni pulite al minuto, e torna nella seduta di forza dopo ${E.EMOM_OK_PER_RIENTRO} EMOM «ok». Kettlebell: un peso sotto e −${meno(E.ESECUZIONE_KB_REPS_SCALA)} di ripetizioni, niente EMOM.`, 'tu'),
  r('Destro e sinistro', `Differenza sopra il ${Q.SOGLIA_LATO_LIEVE} % nei test: la strada è la fascia su una gamba, più una serie in più sul lato debole, in un solo esercizio di gambe a seduta.`, 'tu'),
  r('Seduta lasciata a metà', 'Un blocco fatto per meno della metà non conta come fatto e non fa salire.', 'mia'),
]));

corpo.push(sez('7. Forza gambe', '', [
  r('Gambe a serie', `Squat, affondi e una per dietro la coscia (una settimana stacco, una settimana ponte). 3-4 serie al ${pct(PB.PB_SERIE_DOSE_PCT)} del suo massimo, recupero ${PB.PB_SERIE_RECUPERO_SEC} secondi, poi skip.`, 'tu'),
  r('Copenhagen in ogni seduta di gambe a serie', `${PB.COPENHAGEN_SERIE} serie da ${PB.COPENHAGEN_SEC} secondi per lato. Ginocchio appoggiato per i Base, gamba tesa da Avanzato. C'era in tutte le tue «Forza Parte Bassa» e si era perso. Gli studi: −41 % di problemi all'inguine in una ricerca, altri non lo confermano.`, 'mia+studi', { nuova: true }),
  r('Nordic, solo la discesa', `${PB.NORDIC_SERIE} serie da ${PB.NORDIC_REPS}, da Avanzato. Non nella versione breve, non nello scarico, non a meno di ${PB.NORDIC_FINESTRA_PARTITA} giorni dalla partita né il giorno dopo. Gli studi: nei dilettanti meno infortuni dietro la coscia, ma una rianalisi è più cauta.`, 'mia+studi', { nuova: true }),
  r('Gambe EMOM', `Il gradino sopra quello che regge, ${PB.PB_EMOM_REPS_ALTI} o ${PB.PB_EMOM_REPS} ripetizioni al minuto, almeno ${PB.PB_EMOM_MINUTI_TARGET} minuti. Con i salti se sono tra gli obiettivi.`, 'tu'),
  r('Forza massima', `${PB.PB_FMAX_SERIE} serie da ${PB.PB_FMAX_REPS} al ${pct(PB.PB_FMAX_PCT)} del massimale, un esercizio a rotazione tra squat, stacco rumeno, hip thrust e bulgaro. Solo in palestra, con il massimale fatto, oltre i 18 anni, con esperienza e da Avanzato.`, 'tu+studi'),
  r('Rotazione', 'Settimana 1 a serie o forza massima, 2 isometrie (Fascia Forza), 3 a serie, 4 EMOM. Ogni formato una volta a settimana.', 'tu'),
]));
corpo.push(sez('8. Forza parte alta', '', [
  r('Parte alta a serie', `Spinta e tirata pari, poi core e dorsali. 3-4 serie al ${pct(PA.SERIE_DOSE_PCT)} del massimo, recupero ${PA.SERIE_RECUPERO_SEC} secondi. Le tenute al ${pct(PA.SERIE_HOLD_PCT)}, al massimo ${PA.SERIE_HOLD_CAP_SEC} secondi.`, 'tu'),
  r('Parte alta EMOM', `Il gradino sopra, ${PA.EMOM_REPS} o ${PA.EMOM_REPS_GRADINI_BASSI} ripetizioni al minuto, almeno ${PA.EMOM_MINUTI_TARGET} minuti. Se allena anche le gambe: salti e uno sprint corto.`, 'tu'),
  r('Con tre sedute', 'EMOM, una di spinta, una di tirata. Nello scarico: EMOM, ed eventualmente la versione breve a serie.', 'tu'),
]));
corpo.push(sez('9. Velocità', '', [
  r('Riscaldamento sempre uguale', 'Corsetta 4 minuti, mobilità 4 minuti, 6 allunghi da 50 metri: 2 al 50 %, 2 al 70 %, 2 all\'80-90 %.', 'tu'),
  r('Sprint a seduta', `Da ${V.SPRINT_MIN_SEDUTA} a ${R.SPRINT_MAX_SEDUTA}, recupero completo. Al massimo 2 oltre i 50 metri, 4 oltre i 35, 6 oltre i 25. Quelli fino a ${R.SPRINT_CORTO_METRI} metri contano a parte, al massimo ${R.SPRINT_CORTI_MAX_SEDUTA}.`, 'tu'),
  r('Sprint a settimana', `${T.SPRINT_MAX_SETTIMANA} in stagione, ${T.SPRINT_MAX_SETTIMANA_OFF_SEASON} fuori. Quelli corti non contano.`, 'tu'),
  r('Rapidità', `Una giornata in più con qualche scatto corto: al massimo ${T.SCATTI_RAPIDITA_MAX}, mai oltre ${V.VELOCITA_PURA_METRI} metri.`, 'tu'),
  r('Salite in stagione', `Una volta ogni ${V.SALITE_IN_SEASON_OGNI_SETTIMANE} settimane, mai nello scarico. Da ${V.SALITE_IN_SEASON_SPRINT_MIN} a ${V.SALITE_IN_SEASON_SPRINT_MAX} sprint da ${V.SALITE_IN_SEASON_METRI_MIN}-${V.SALITE_IN_SEASON_METRI_MAX} metri, almeno ${V.SALITE_RECUPERO_COMPLETO_SEC} secondi di recupero.`, 'tu'),
]));
corpo.push(sez('10. Salti', '', [
  r('Si parte da Base', `${V.PLIO_SETTIMANE_B_MIN} settimane nei salti Base; ${V.PLIO_SETTIMANE_B_MIN_AVANZATI} per chi è già Avanzato nei test. Prima sale la difficoltà, poi la quantità.`, 'tu'),
  r('Una settimana forte, una di richiamo', `Poi si alternano salti Avanzati e Base. Se era «duro», ${MB.ONDA_RICHIAMO_DOPO_DURO} settimane di richiamo. Nello scarico solo Base breve.`, 'tu'),
  r('Quanti salti a seduta', `Al massimo ${R.PLIO_INTENSIVA_CONTATTI_MAX.B} per i Base, ${R.PLIO_INTENSIVA_CONTATTI_MAX.A} per gli Avanzati, ${R.PLIO_INTENSIVA_CONTATTI_MAX.PRO} per i PRO. Vale anche sulle tue sedute: «Pliometria A1» ne aveva 170 e adesso si ferma a 120, togliendo serie in fondo. Prima erano 100, 160 e 200. Gli studi stanno intorno a 80.`, 'mia+studi', { nuova: true }),
]));
corpo.push(sez('11. Resistenza', '', [
  r('In stagione solo se la chiede', 'Una giornata, con l\'avviso che alza il rischio di sovraccarico. Con la squadra la fa già.', 'tu'),
  r('Sempre a serie', `Serie da ${RE.RE_MINUTI_SERIE.B} minuti (Base), ${RE.RE_MINUTI_SERIE.A} (Avanzato), ${RE.RE_MINUTI_SERIE.PRO} (PRO). Recupero ${RE.RE_RECUPERO_SEC.B / 60} minuti in Base, ${RE.RE_RECUPERO_SEC.A / 60} dopo. Si parte da ${RE.RE_SERIE_START.B} o ${RE.RE_SERIE_START.A} serie, massimo ${RE.RE_SERIE_MAX.B} o ${RE.RE_SERIE_MAX.A}. Dentro: fartlek, palla, intermittente 30/30 e 15/15.`, 'tu'),
  r('Prima il ritmo, poi le serie', `Un «facile»: spingi di più. ${RE.RE_FACILI_PER_SALIRE} di fila: una serie in più. «Duro»: una in meno.`, 'tu'),
  r('Resistenza alla velocità', `Solo fuori stagione. ${RE.RSA_REPS} ripetizioni per serie: Base ${RE.RSA_LAVORO_SEC.B} secondi e 1 minuto di recupero, Avanzato ${RE.RSA_LAVORO_SEC.A} e ${RE.RSA_RECUPERO_SEC.A} secondi, PRO ${RE.RSA_LAVORO_SEC.PRO} e 1 minuto. ${RE.RSA_TRA_SERIE_SEC / 60} minuti tra le serie, da ${RE.RSA_SERIE_START} a ${RE.RSA_SERIE_MAX} serie.`, 'tu'),
  r('Senza il campo', 'Solo corsa, su strada o al parco. Niente palla e niente resistenza alla velocità.', 'tu'),
]));
const q = TC.QUOTE_TECNICA;
corpo.push(sez('12. Tecnica', '', [
  r('Quanto di ogni cosa, nel mese', `Palleggi ${pct(q.palleggi)}, controllo e passaggi ${pct(q.passaggi)}, freestyle ${pct(q.freestyle)}, visione ${pct(q.visione)}, dribbling ${pct(q.dribbling)}, tiri ${pct(q.tiro)}. Tocca sempre a quello più indietro; a parità, alla parte più debole nei test.`, 'tu'),
  r('Un tema per seduta', `A volte due insieme, se la seduta dura almeno ${TC.MIX_MINUTI_MIN} minuti. Mai più di ${TC.TECNICA_MINUTI_MAX} minuti. Freestyle in chiusura.`, 'tu'),
  r('La seduta di tiri', `Passaggi e stop, dribbling, 10 e 10 alla traversa, poi i tiri. Si parte da ${TC.TIRI_PARTENZA}, +${TC.TIRI_PASSO} ogni ${TC.TIRI_SEDUTE_PER_PASSO} sedute, fino a ${TC.TIRI_TETTO_MAX}. Se è stata dura, −${TC.TIRI_PASSO}.`, 'tu'),
  r('Gli esercizi difficili tornano', `Voto da ${TE.RIPASSO_VOTO_MIN} in su, o meno del ${pct(TE.RIPASSO_REPS_PCT)} delle ripetizioni: si ripassano in fondo alla seduta di tecnica dopo, al massimo ${TE.RIPASSO_MAX_ITEMS}. Dopo ${TE.RIPASSO_MAX_VOLTE} volte si consiglia un gradino più facile.`, 'tu'),
  r('Si ricomincia da capo', `Dopo ${TE.TECNICA_CICLO_SETTIMANE} settimane, o finiti i codici, si riparte dal primo con una serie in più.`, 'tu'),
]));
corpo.push(sez('13. Fascia, kettlebell, recupero', '', [
  r('Rolling prima della seduta', `Facoltativo e fuori dal tempo della seduta. Versione breve (circa 9 minuti) fino a ${F.APERTURA_BREVE_MAX} minuti di seduta, intera (circa 19) sopra. Scalda e scioglie; non fa recuperare prima.`, 'tu+studi'),
  r('Il percorso della fascia', `Giornate leggere, al massimo ${F.FASCIA_PERCORSO_MAX_SETTIMANA} a settimana. 2 settimane per codice; alla fine si riparte con una serie in più. Le isometrie «Fascia Forza» contano come forza gambe.`, 'tu'),
  r('Le zone tese', `Dopo il rolling chiede dove tira. Una zona segnata almeno ${F.ZONE_VOLTE_MIN} volte in ${F.ZONE_SETTIMANE} settimane la vede il preparatore.`, 'tu'),
  r('Kettlebell', `Una volta a settimana, solo se è un obiettivo e ha l'attrezzo. Lo swing è la base. Intermedio dopo ${K.KB_SETTIMANE_BASE} settimane facili, avanzato dopo altre ${K.KB_SETTIMANE_INTERMEDIO}. In quella settimana le gambe con i pesi sono più leggere.`, 'tu'),
  r('Yoga', 'Quello di recupero solo dopo la partita o da molto stanco, mai prima. Quello di prevenzione ad almeno 3-4 giorni dalla partita.', 'tu'),
]));

corpo.push(sez('14. Quanto peso', '', [
  r('Il primo peso', `Dal suo peso corporeo: quello del catalogo va bene a ${R.PESO_RIFERIMENTO_KG} kg, gli altri in proporzione, mai oltre il +${Math.round((R.PESO_BW_TETTO - 1) * 100)} %. Senza massimale circa ${R.KG_SENZA_MASSIMALE_MAX} kg per partire. Poi sale con quello che solleva, senza tetto.`, 'tu'),
  r('Con il massimale, per partire', `${R.caricoMaxPct({ esperienzaPalestra: false, eta: 20, livello: 'B' } as never)} % senza esperienza o sotto i 18 anni. ${R.caricoMaxPct({ esperienzaPalestra: true, eta: 20, livello: 'B' } as never)} % con esperienza. ${R.caricoMaxPct({ esperienzaPalestra: true, eta: 20, livello: 'A' } as never)} % con esperienza, oltre i 18 anni e da Avanzato.`, 'tu+studi'),
  r('Se non ha quel peso', 'Usa quello che ha e l\'app rifà le ripetizioni.', 'tu'),
]));

corpo.push(sez('15. Stanchezza e scarico', 'Il check-in del mattino chiede corpo, sonno, recupero, testa. Da oggi, a chi usa il Corpo, anche «Gambe dure».', [
  r('Oggi «Normale» o «Più leggera»', `Il ragazzo sceglie, all'inizio della seduta, se corpo o recupero sono fino a ${REG.scaricoFisicoMax} su 10. Oppure con le gambe dure da ${REG.scaricoGambeMin} in su. Il dolore ai muscoli è tra i segnali del mattino più utili. «Più leggera» toglie una serie a ogni esercizio.`, 'mia+studi', { nuova: true }),
  r('Il sonno', `Sotto le ${REG.scaricoSonnoNotteOre} ore: stessa scelta. Tra ${REG.scaricoSonnoNotteOre} e ${REG.scaricoSonnoMinOre}: solo se anche la media della settimana è sotto le ${REG.sonnoMediaBuonaOre}. Una notte storta non cambia niente.`, 'mia+studi', { nuova: true }),
  r('Settimana con poco recupero', `Media di 7 giorni con sonno sotto ${it(REG.periodoScaricoSonnoMediaOre)} ore o recupero fino a ${REG.periodoScaricoRecuperoMedia}: Claude riceve l'indicazione di fare una settimana più leggera.`, 'mia'),
  r('Testa altrove', `Testa fino a ${REG.scaricoMentaleMax} su 10: Claude riceve l'indicazione di una seduta semplice, con esercizi che conosce, niente massimali né salti intensi.`, 'mia'),
  r('Stanco o fresco, sulle ultime 2 settimane', `Stanco (check-in medio fino a ${C.CHECKIN_STANCO_MAX}, o ${C.SEDUTE_DURE_MIN} sedute al limite, o ${C.RESOCONTI_SOPRA_MIN} allenamenti con la squadra molto più duri del previsto): carico −${meno(C.FATTORE_STANCO)}. Fresco (check-in da ${it(C.CHECKIN_FRESCO_MIN)} e tutte le sedute facili): +${Math.round((C.FATTORE_FRESCO - 1) * 100)} %. Che si debba fare l'hai deciso tu; i numeri sono miei.`, 'mia'),
  r('Lo scarico lo chiedono i dati', `Carico salito per ${C.SCARICO_ACWR_SETTIMANE} settimane di fila, voto medio da ${C.SCARICO_VOTO_MEDIO_MIN} in su, o lo stesso tipo di seduta «dura» ${C.SCARICO_DURO_DI_FILA} volte di fila. Altrimenti la quarta settimana, saltata se è fresco. Mai due a meno di ${C.SCARICO_DISTANZA_MIN} settimane.`, 'tu'),
  r('Com\'è lo scarico', 'Serie al 60 %, stessa intensità, versioni brevi, salti solo Base, niente Nordic.', 'tu+studi'),
]));

const zona = (f: 'media' | 'forte', p: number) => Math.round(DF.scalaGraduale({ fascia: f, graduale: { passo: p } } as never) * 100);
corpo.push(sez('16. Dolore', 'L\'app non fa diagnosi. Ogni ripartenza la decide il ragazzo sotto la sua responsabilità, e tu ricevi un avviso su Telegram.', [
  r('Da 1 a 3 su 10', `Si allena. Sulla zona serie −${meno(D.DOLORE_SERIE_SCALA)} e chili −${meno(D.DOLORE_KG_SCALA)}. Se riguarda le gambe: niente velocità né salti intensi.`, 'tu'),
  r('Da 4 a 6', 'Fermi solo gli esercizi che toccano la zona. Consiglio: fisioterapista o medico.', 'tu'),
  r('Da 7 a 10', 'Si ferma tutto. Prima l\'ok per le altre parti, poi per la zona (da 9: prima leggera, poi completa).', 'tu'),
  r('Il ritorno', `Almeno una settimana graduale. Sulla zona: dopo un 4-6 al ${zona('media', 0)} e poi ${zona('media', 1)} %; dopo un 7-10 al ${zona('forte', 0)}, ${zona('forte', 1)} e ${zona('forte', 2)} %. Sprint e salti fuori la prima settimana; dopo un 7-10 anche la seconda. Ogni 7 giorni chiede «pronto a tornare completo?».`, 'tu'),
  r('Vecchi infortuni', `Fino a ${D.LIMITAZIONI_ZONE_MAX} zone nel setup: serie e chili ridotti come sopra, sempre, mai sotto ${D.LIMITAZIONE_SERIE_MIN} serie.`, 'tu'),
  r('Schiena e «altro»', 'La schiena riduce tutto, gambe e parte alta. «Altro» non riduce niente, perché l\'app non sa dove.', 'mia'),
]));

corpo.push(sez('17. I test', '', [
  r('I test principali', `${PR.TEST_PRINCIPALI.map((t) => t.nome.replace(', dal video', '').replace(', destra e sinistra', '')).join(', ')}. Si rifanno ogni ${PR.PRINCIPALI_OGNI_GIORNI} giorni. Gli altri uno a settimana, dentro una seduta o con «Hai 10 minuti?».`, 'tu'),
  r('Dentro le sedute', `Per partire ${RT.PARTENZA_TEST_PER_SEDUTA} a seduta, nelle settimane di ri-test ${RT.SERIE_TEST_PER_SEDUTA}. Mai il giorno della partita, quello prima o quello dopo. Un test fatto da meno di ${RT.RITEST_RECENTE_GIORNI} giorni non torna.`, 'tu'),
  r('In stagione', 'Da soli tornano quelli di forza. La tecnica avanza con le sedute.', 'tu'),
  r('Velocità vicino alla partita', `Non il giorno prima né nei ${RT.VELOCITA_DOPO_PARTITA_GIORNI} dopo, se ha giocato. Due giorni prima solo fino a 30 metri.`, 'tu'),
  r('Resistenza e sprint lunghi in stagione', `Solo se è un suo obiettivo, con al massimo ${RT.GUARDRAIL_SQUADRA_MAX} allenamenti con la squadra, corpo e recupero da ${RT.GUARDRAIL_CHECKIN_MIN} in su, ${RT.GUARDRAIL_GIORNI_DOPO_PARTITA} giorni dopo e ${RT.GUARDRAIL_GIORNI_PRIMA_PARTITA} prima della partita.`, 'tu'),
  r('«Nuovo record» solo se è vero', 'Sotto l\'errore del test l\'app dice «come l\'ultima volta». Salto in lungo, navetta, caviglia rigida, drop jump e pogo 10 %. 50 metri e T-test 5 %. 1 e 3 km e lanciata 3 %. Salto da fermo 2 cm. 10 e 20 metri dal video 6 centesimi. Mobilità della caviglia 3 gradi. Le ripetizioni contano sempre.', 'mia+studi', { nuova: true }),
  r('Solo con sé stesso', 'Mai classifiche tra ragazzi.', 'tu'),
]));
corpo.push(sez('18. Ragazze', '', [
  r('Test con le loro soglie', 'Parte alta, velocità, resistenza, salti e massimali. Le trovi nella tabella dei test.', 'tu+studi'),
  r('Pesi', `Per partire, dal suo peso corporeo: gambe al ${pct(SX.FATTORE_PESO_F_BW)}, parte alta al ${pct(SX.FATTORE_PESO_F_BW_ALTO)} di un ragazzo dello stesso peso. Senza massimale circa ${SX.KG_SENZA_MASSIMALE_MAX_F} kg. Poi sale come tutti.`, 'tu+studi'),
  r('Il resto è uguale', 'Stesse regole per giornate, partita, dolore e scarico. Il ciclo mestruale oggi non è considerato.', 'mia'),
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
.cal .si{background:#e3f3ea}.cal .no{background:#f0f0f0;color:#5b5b5b}.cal .po{background:#fff2cc}
.intero{break-inside:avoid;margin-top:5mm}.intero .intro{break-after:auto;margin-top:1.5mm}.scale{columns:2;column-gap:8mm}.scala{break-inside:avoid;margin-bottom:4mm}.scala h3{margin-top:0}.scala ol{margin:0;padding-left:6mm}.scala li{margin:.6mm 0}.scala small{color:#5d6b64}
.test th,.test td{border-bottom:.5pt solid #b9c4be;padding:1.3mm 1.2mm;font-size:8.9pt;text-align:center}.test tbody th,.test .u{text-align:left}.test tbody th{font-weight:600}.test .u{color:#46554d;font-size:8.2pt}.test thead th{font-weight:600}.test .ug{color:#5d6b64}.test .nota{width:30mm;border-left:.5pt solid #b9c4be}
.come{border:1pt solid #15201b;padding:4mm 5mm;margin:5mm 0}.come p:last-child{margin:0}
ul{margin:0 0 3mm;padding-left:5mm}li{margin:.8mm 0}.pagina{break-before:page}
.righe div{border-bottom:.6pt solid #9aa8a1;height:9mm}.prime{columns:2;column-gap:8mm}
</style></head><body>
<h1>Le regole dell'allenamento</h1>
<p>For You Football, il Corpo. Per Ste, da rileggere e correggere. ${oggi}.</p>
<div class="come"><p><b>Come usarlo.</b> Ogni regola ha un numero. Segna Ok o Cambia e scrivi accanto quella giusta, anche a parole tue. Poi mandami una foto delle pagine, o solo i numeri con la correzione: «42: fino a 5 serie».</p>
<p><b>Chi l'ha decisa.</b> <b>Tu</b>: me l'hai detta tu. <b>Studi</b>: viene dalla ricerca. <b>Mia</b>: numero scelto da me, che non hai ancora confermato (riga con la barra gialla).</p>
<p>I numeri sono letti dal programma, non riscritti a mano.</p></div>
%%PRIME%%
${corpo.join('')}
<section class="pagina"><h2>Le scale</h2><p class="intro">Il numero in grassetto è la soglia: quando la fa, passa all'esercizio dopo. I secondi hanno il segno ". Dove c'è (?) sono 60 ripetizioni, il numero dei secondi applicato alle ripetizioni: è troppo, scrivimi quello giusto.</p><div class="scale">${scale}</div></section>
<section class="pagina"><h2>Le soglie dei test</h2><p class="intro">Da quale risultato si è Intermedi, Avanzati, PRO. I massimali sono in rapporto al peso corporeo: 1,3 vuol dire 1,3 volte il suo peso. Intermedio qui è il primo traguardo: per gli allenamenti vale ancora Base. I Two-Touch Wall Passes (muro a due tocchi) hanno numeri scelti da me, da confermare.</p>
<table class="test"><thead><tr><th></th><th></th><th colspan="3">Ragazzi</th><th colspan="3">Ragazze</th><th>Correzione</th></tr><tr><th></th><th></th><th>Int.</th><th>Av.</th><th>PRO</th><th>Int.</th><th>Av.</th><th>PRO</th><th></th></tr></thead><tbody>${righeTest.join('')}</tbody></table></section>
<section class="pagina"><h2>Quanto fidarsi</h2><ul>
<li><b>Solido:</b> una o due sedute di forza a settimana bastano per mantenere e migliorare; dopo una partita servono 2-3 giorni per tornare come prima; la forza vera arriva con poche ripetizioni difficili.</li>
<li><b>Così così:</b> sprint corti due giorni prima della partita, parte alta il giorno dopo, Nordic, Copenhagen, quanti salti a seduta. Pochi studi, spesso su professionisti.</li>
<li><b>Nessuno lo sa:</b> le percentuali precise, il +30 %, quanto scendere da stanchi. Si tarano sui ragazzi veri.</li></ul>
<p>Quasi tutti gli studi parlano di professionisti o giovani d'élite. Quasi nessuno di dilettanti che si allenano da soli con un'app. Le fonti sono in docs/principi-allenamento-2026-12.md e docs/ricerca-metodo-2026-10.md.</p>
<p><b>Come sono state provate:</b> test automatici, 24 settimane singole e sei stagioni finte da 12 settimane, costruite dalle sole regole. Con questi cambi non ho potuto far scrivere settimane nuove a Claude.</p>
<h2 style="margin-top:8mm">Cosa manca, secondo te</h2><div class="righe">${'<div></div>'.repeat(14)}</div></section>
</body></html>`;
const prime = `<section><h2>Se hai poco tempo, guarda queste</h2><p class="intro">Sono i numeri scelti da me che non hai ancora confermato.</p><ul class="prime">${miei.map((m) => `<li><b>${m.n}.</b> ${m.t}</li>`).join('')}</ul></section>`;
const pagina = html.replace('%%PRIME%%', prime).replace(/(\d) %/g, '$1\u00a0%');

const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
const p = await b.newPage();
await p.setContent(pagina, { waitUntil: 'load' });
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: 'docs/regole-allenamento-da-revisionare.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#555;font-family:sans-serif">Le regole dell\'allenamento · pagina <span class="pageNumber"></span> di <span class="totalPages"></span></div>' });
await b.close();
console.log(`${n} regole, ${miei.length} scelte da confermare → docs/regole-allenamento-da-revisionare.pdf`);
