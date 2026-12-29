/**
 * «Nel dettaglio» della pagina delle regole (Ste, 28/12: «dentro ad ognuno mettimi anche la cosa dettagliata proprio di
 * come è fatta»). Una lista di righe per ogni chiave di regola o tabella di scripts/documento-regole.mts, che si ferma se
 * una chiave manca o avanza. I numeri delle regole già nel codice vengono dalle costanti; quelli delle regole decise e non
 * ancora costruite stanno in docs/forza-core.md e docs/lettura-360.md. Le righe possono cominciare con un'etichetta:
 * «Esempio:», «Oggi nell'app:», «Eccezione:», «Attenzione:», «Manca:».
 */
import * as T from '../lib/trainingTetti';
import * as R from '../lib/trainingRulesV2';
import * as S from '../lib/trainingSetup';
import * as L from '../lib/trainingLoad';
import * as C from '../lib/trainingCondizione';
import * as RC from '../lib/trainingResoconto';
import * as D from '../lib/trainingDolore';
import * as DF from '../lib/doloreFasi';
import * as RE from '../lib/trainingResistenza';
import * as TC from '../lib/trainingTecnicaComposta';
import * as TE from '../lib/trainingTecnica';
import * as F from '../lib/trainingFascia';
import * as K from '../lib/trainingKettlebell';
import * as E from '../lib/trainingEsecuzione';
import * as RT from '../lib/trainingRitest';
import * as M from '../lib/trainingMese';
import * as MB from '../lib/trainingMemoriaBlocchi';
import * as DO from '../lib/trainingDose';
import * as AD from '../lib/trainingAdapt';
import * as V from '../lib/trainingVelocita';
import * as LR from '../lib/letturaRagazzo';
import * as Q from '../lib/trainingSquilibri';
import * as SX from '../lib/sesso';
import * as PR from '../lib/testPrincipali';
import * as RQ from '../lib/trainingRequest';
import * as RP from '../lib/rpeScala';
import * as PA from '../lib/trainingParteAlta';
import * as PB from '../lib/trainingParteBassa';
import * as PP from '../lib/pesoDisponibile';
import * as SC from '../lib/sedutaCorta';
import * as SA from '../lib/trainingSaltati';
import * as LI from '../lib/trainingLivelli';
import * as MS from '../lib/massimaleStimato';
import * as PG from '../lib/trainingProgressione';
import { BLOCCHI } from '../lib/trainingBlocks';
import { REGOLE } from '../lib/trainingCatalog';

const pct = (x: number) => `${Math.round(x * 100)} %`;
const meno = (x: number) => `${Math.round((1 - x) * 100)} %`;
const it = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');
const g = RC.GAMBE_DOPO_PARTITA;

export const DETTAGLI: Record<string, string[]> = {
  // ─── 1. I principi ───
  'il-programma-si-adatta-alla-persona': [
    'Cosa guarda: i test di ogni qualità, le ripetizioni e il voto di ogni serie, «Com\'è venuto?», il voto della seduta, il check-in del mattino, squadra e partita, i dolori.',
    'Cosa cambia: oggi (la seduta più leggera), questa settimana (le sedute pesanti che restano), le settimane dopo (più o meno lavoro).',
    'Esempio: due ragazzi allo stesso livello partono da 10 serie pesanti di gambe. Dopo due settimane rette bene il primo passa a 11. Al secondo gli esercizi calano: torna indietro e cresce con chili e ripetizioni, non con le serie.',
    `Oggi nell'app: le dosi si adattano già esercizio per esercizio. Il lavoro della settimana invece si muove uguale per tutti, ${meno(C.FATTORE_STANCO)} in meno da stanco e ${pct(C.FATTORE_FRESCO - 1)} in più da fresco, guardando le ultime 2 settimane.`,
  ],
  'si-cerca-sempre-di-salire': [
    'L\'ordine in cui si sale: prima i chili, le ripetizioni o il gradino. Poi una o due serie sui core. Per ultima una seduta in più, solo se ha dato i giorni.',
    'Una cosa alla volta: non salgono insieme serie e sedute.',
    'Si ferma quando gli esercizi calano, quando dorme poco, o quando ha riempito il tempo che ha dato.',
    'Oggi nell\'app: ogni esercizio sale da solo e le sedute salgono di una a settimana. Manca la memoria di quanto lavoro regge.',
  ],
  'tre-settimane-di-spinta-una-di-scarico': [
    'Si conta dalla prima volta che ha chiuso i test: le settimane 4, 8 e 12 sono di scarico.',
    `Oggi nell'app può partire prima se c'è uno di questi segnali: carico recente sopra ${it(C.SCARICO_ACWR_SOGLIA)} volte quello abituale per ${C.SCARICO_ACWR_SETTIMANE} settimane; voto medio delle sedute da ${C.SCARICO_VOTO_MEDIO_MIN} in su nelle ultime 2 settimane (almeno ${C.SCARICO_VOTO_SEDUTE_MIN} sedute); lo stesso tipo di seduta votato «duro» ${C.SCARICO_DURO_DI_FILA} volte di fila. La tecnica non conta.`,
    `Si salta se è fresco: check-in in media da ${it(C.CHECKIN_FRESCO_MIN)} in su (almeno ${C.CONDIZIONE_CHECKIN_MIN}), almeno ${C.FRESCO_SEDUTE_MIN} sedute in 2 settimane e tutte votate fino a ${RP.SEDUTA_FACILE_MAX}.`,
    `Eccezione: niente scarico se nelle 3 settimane prima ne ha lavorate meno di ${C.SCARICO_SETTIMANE_MIN}, o se l'ultimo è stato meno di ${C.SCARICO_DISTANZA_MIN} settimane fa.`,
    'Come cambierà: quei segnali apriranno la domanda sulla stanchezza (sezione 11). Lo scarico non partirà più da solo, perché in una settimana di spinta un voto alto è normale.',
  ],
  'mai-lo-stesso-lavoro-pesante-due-giorni-di-fila': [
    'Giorno pesante per le gambe: forza gambe, forza esplosiva, kettlebell, salti, velocità. Non contano il richiamo leggero del giorno dopo la partita e il blocco pre partita.',
    `Al massimo ${T.GAMBE_INTENSE_DI_FILA_MAX} giorni di fila, con lavori diversi. Il terzo è parte alta, tecnica, fascia o recupero.`,
    'Esempio: lunedì salti, martedì forza gambe, mercoledì parte alta va bene. Lunedì salti e martedì ancora salti no.',
    'Oggi nell\'app: velocità e salti non sono mai due giorni di fila. Il limite sui giorni di gambe è costruito ma non ancora online.',
    'Manca: «mai forza massima due giorni di fila» oggi è solo un\'indicazione a Claude, va reso un blocco vero.',
  ],
  'le-cose-che-chiedono-freschezza-vanno-per-prime': [
    'Nella seduta: riscaldamento, sprint, salti, forza massima, potenza, contorno, resistenza. La tecnica difficile da fresco, quella leggera in fondo.',
    'Nella settimana: sprint e forza massima dopo un giorno leggero o di riposo.',
    'Oggi nell\'app: dentro la seduta l\'ordine c\'è già, e la resistenza va sempre in fondo. Manca la parte sulla settimana: niente guarda se il giorno prima era pesante, tranne che per velocità e salti.',
  ],
  'priorita-alla-catena-posteriore': [
    'In ogni seduta di forza almeno un esercizio dietro. Nella seduta A sta nel contorno (ponte sul rialzo o lombari), nella B è già un core e nel contorno si aggiungono i lombari.',
    'Nel mese, contando il contorno: due esercizi dietro per ogni esercizio davanti.',
    'Esempio: seduta A con squat, panca e trazione, poi ponte a una gamba con il tallone sul rialzo 3 × 8 per lato.',
    'Oggi nell\'app: le sedute di gambe a serie ne hanno uno, stacco a una gamba o ponte a settimane alterne. Nelle sedute di parte alta ci sono i dorsali, ma nessuno conta davanti e dietro nel mese.',
  ],
  'tanti-esercizi-dinamici': [
    'Dinamico vuol dire movimento completo e fluido, a corpo libero o con pesi leggeri: affondi in camminata, ponti, stacco a una gamba, rematori, lavori con l\'addome.',
    'Come si conta: serie dinamiche diviso tutte le serie della settimana, senza riscaldamento e tecnica.',
    'Esempio: 45 serie in una settimana, 15 sono dinamiche. Con tre sedute: due nel contorno di ogni seduta forte e il resto nella seduta leggera.',
    'Il terzo è un numero mio. Puoi scrivere tu quanto.',
  ],
  'una-seduta-corta-toglie-esercizi-non-qualita': [
    `Il ragazzo sceglie ${SC.MINUTI_CORTA.join(', ')} minuti nella pagina della seduta. Vale solo per oggi e non conta come settimana rifatta.`,
    'L\'ordine in cui escono: le serie facoltative; core, fascia e mobilità quando non sono il lavoro di oggi; il resto del lavoro leggero; le seconde varianti (la seconda spinta, la seconda tirata).',
    `Se ancora non basta: una serie in meno partendo dall'ultimo esercizio, mai sotto ${SC.SERIE_MIN_CORTA} finché si può. Per ultimi gli esercizi pesanti, ne restano almeno ${SC.PESANTI_MIN_CORTA}.`,
    'Nelle giornate di fascia e tecnica escono prima gli esercizi ripetuti, il massaggio e la mobilità. Quelli con la palla sono gli ultimi.',
    'Se dopo i tagli avanzano minuti, rientra l\'esercizio più importante che ci sta.',
  ],
  'mai-promesse-e-mai-diagnosi': [
    'Vietate nei testi per il ragazzo: «previene», «cura», «rischio di infortunio», «overtraining», nomi di patologie.',
    'Con un dolore l\'app riduce o ferma gli esercizi e dice di farsi vedere. Il via libera per ripartire lo dà lui, sotto la sua responsabilità.',
    'Il motivo è anche legale: un\'app che promette scopi medici è un dispositivo medico.',
    'Esempio: Copenhagen e Nordic si chiamano «complementari».',
  ],

  // ─── 2. Come nasce la settimana ───
  'claude-propone-le-regole-decidono': [
    'Claude riceve: setup, obiettivi, livelli, le sedute che questo ragazzo può fare, squadra e partita, com\'è andata nelle ultime settimane, dolori, carico, check-in.',
    'Claude risponde solo con quali sedute, in quale giorno, e due righe per il ragazzo. Non scrive serie, ripetizioni o chili.',
    'Poi il programma corregge da solo gli errori semplici: un giorno sbagliato, una seduta troppo lunga, due sedute uguali, troppe giornate.',
    'Poi controlla tutte le regole. Se una è rotta rimanda a Claude il piano con l\'errore, fino a 3 volte.',
    'Alla fine mette le dosi del ragazzo e ricontrolla seduta per seduta. Le correzioni si leggono sotto la settimana, in «Ho sistemato».',
  ],
  'il-primo-obiettivo-e-il-filo': [
    'Conta come fatto se in quella giornata c\'è un blocco di quella qualità.',
    'I posti si contano sui giorni fisici ancora liberi: da oggi in poi, non la partita e non il giorno prima.',
    'Esempio: gambe primo e parte alta secondo, con 3 giornate fisiche. Lunedì gambe, mercoledì gambe e parte alta breve, venerdì parte alta.',
    'Eccezione: velocità e kettlebell hanno una sola giornata a settimana, quindi non se ne pretendono due. In preparazione con la squadra è obbligatorio solo il primo obiettivo.',
    'Se un obiettivo non entra per colpa della partita (resistenza con solo martedì e venerdì liberi) non è preteso e glielo si dice.',
  ],
  'tutto-in-equilibrio': [
    'Gli aspetti sono: parte alta, gambe, esplosività e salti, velocità, resistenza, tecnica. La fascia non conta, perché c\'è quasi sempre.',
    `Ogni lunedì li mette in fila: per primi quelli fatti in meno settimane nelle ultime ${M.MESE_SETTIMANE}.`,
    'Esempio: nel mese parte alta 4 settimane su 4, gambe 3, salti 1, tecnica 0. La settimana parte da tecnica e salti.',
    'In stagione la resistenza resta fuori anche con «Tutto»: entra solo se la sceglie come obiettivo.',
  ],
  'il-mese-riequilibra': [
    'Contano solo le settimane in cui ha fatto almeno una seduta. Una settimana vuota per esami o vacanza non dice niente.',
    `Serve uno storico di almeno ${M.MESE_SETTIMANE_MIN} settimane, altrimenti resta l'ordine del setup. Il primo obiettivo non si sposta mai.`,
    'Esempio: obiettivi gambe, parte alta, tecnica. Nel mese parte alta 4 volte e tecnica 1: questa settimana la tecnica passa seconda.',
    `La domanda «vuoi davvero allenarlo?» ha due risposte. «Sì»: resta, e non si richiede per ${M.DOMANDA_SOSPESA_SETTIMANE} settimane. «No»: esce dagli obiettivi. Può scrivere perché lo salta.`,
    'Finché non risponde, quell\'aspetto entra solo se avanza posto.',
  ],
  'cosa-non-sta-nello-stesso-giorno': [
    'Velocità e qualunque resistenza: anche metabolico e resistenza alla velocità.',
    'Forza massima e resistenza aerobica.',
    'Resistenza alla velocità e salti intensi.',
    'Eccezione: le tue sedute che hanno già dentro sprint e resistenza insieme restano come le hai fatte.',
    'Se la regola è rotta la settimana viene rifiutata, non è un consiglio.',
  ],
  'le-sedute-saltate': [
    'Ieri si può ancora fare oggi. Da due giorni fa in poi è saltata.',
    'Spostarla: al giorno dopo, una volta sola, se quel giorno è libero. Mai sul giorno della partita, una seduta fisica mai il giorno prima, mai oltre la domenica. Dopo lo spostamento la settimana si ricontrolla.',
    'La settimana dopo le fisiche saltate tornano uguali nei primi giorni utili, se entrano nel tempo e se ha ancora gli attrezzi.',
    'Eccezione: se quel lunedì il ragazzo chiede lui una settimana nuova, i recuperi entrano solo se avanza posto.',
  ],
  'quello-che-ha-fatto-resta': [
    'La seduta fatta resta nel suo giorno, anche se era di una versione precedente della settimana.',
    'Conta nei tetti: se lunedì ha già fatto gambe, quella è una delle 3 giornate di gambe.',
    `Le ${RQ.PIANI_MAX_SETTIMANA} volte non contano quando la settimana è venuta male per colpa nostra, quando si adatta da sola a un cambio di calendario, o dopo un ok sul dolore.`,
    'Rifarla riguarda solo i giorni da oggi in poi.',
  ],
  'se-claude-non-passa': [
    'Dopo 3 tentativi si guarda giornata per giornata: quelle senza errori restano, le altre le costruisce il programma dagli obiettivi.',
    'Due tipi di regole. Quelle di completezza (un obiettivo in una giornata sola, una giornata in meno) si possono perdere, e glielo si scrive. Quelle di sicurezza e metodo (partita, carico, livello, attrezzi) mai: esce la giornata che le rompe.',
    'Esempio di riga: «Velocità in una sola giornata invece di due: con i giorni di questa settimana non ci stava di più».',
    'Se non resta niente di possibile l\'app lo dice al ragazzo con il motivo, e a te arriva un messaggio su Telegram.',
  ],

  // ─── 3. In stagione ───
  'il-giorno-dopo-la-partita-parte-alta-pesante': [
    'La seduta: riscaldamento, core di parte alta a giri (panca, trazione, spinta in alto o rematore), poi 2 o 3 dinamici per le gambe senza pesi.',
    'Esempio: partita domenica. Lunedì panca, trazione e rematore con la massimale da 3-4, poi affondi, ponte e stacco a una gamba, 2 serie da 10.',
    'Le serie dinamiche di gambe si riducono da quanto ha giocato (regola qui sotto).',
    'Eccezione: dopo una partita da 10 su 10 solo recupero.',
    'Oggi nell\'app: il giorno dopo la parte alta è già permessa ma nella versione breve, senza massimali.',
  ],
  'le-gambe-pesanti-quando-sono-pronte': [
    'Quando sono pronte: al mattino gambe indolenzite sotto 7 su 10, energia non molto sotto il suo solito, nessun dolore alle gambe.',
    'A 4 giorni: seduta piena, due massimali e giro leggero.',
    'A 3 giorni: per il core di gambe avvicinamento e una massimale, poi basta. Gli altri core restano pieni.',
    'Esempio: partita domenica. Mercoledì squat 70 kg × 3-4, due volte, poi 65 × 5. Se passa a giovedì: 45 × 5, 70 × 3-4, fine.',
    `Oggi nell'app: la forza massima si ferma ${R.FINESTRA_FORZA_MAX} giorni prima, quindi con la partita domenica il giovedì è vietato. Va aperto.`,
  ],
  'due-giorni-prima-seduta-corta': [
    'L\'ordine: due esercizi di parte alta, poi sprint corti, poi pochi salti.',
    `Limiti di quel giorno: sprint fino a ${V.VELOCITA_PURA_METRI} metri e al massimo ${R.SPRINT_MAX_VICINO_PARTITA}, corti compresi. Salti intensi ${R.PLIO_INTENSIVA_MENO2.serieMax} × ${R.PLIO_INTENSIVA_MENO2.repsMax}. Gambe pesanti no.`,
    'Se le gambe pesanti sono slittate a 3 giorni dalla partita: sprint e salti solo se al mattino le gambe stanno bene, e al minimo.',
    'Esempio di venerdì: 20-25 minuti al minuto. Trazione 2, piegamento a un braccio 2 per lato, sprint 15 metri, salto in lungo 2.',
    'Oggi nell\'app: con obiettivi gambe e parte alta il venerdì può uscire una seduta di gambe piena. Da correggere.',
  ],
  'alto-e-basso-divisi-o-tutto-insieme': [
    'Una seduta: a 3 o 4 giorni dalla partita, 3 core (gambe, spinta, tirata) con una massimale ciascuno, senza giro leggero, un esercizio di potenza e un complementare dietro. Circa 40 minuti. Settimane A e B alternate.',
    'Due sedute: lunedì parte alta pesante con i dinamici per le gambe, giovedì gambe con una massimale e un richiamo corto di parte alta.',
    'Tre sedute: lunedì parte alta, mercoledì gambe, venerdì corta.',
    'Con una seduta sola niente sprint né salti se li fa la squadra.',
  ],
  'quante-gambe-il-giorno-dopo': [
    `Intera, o se non risponde: ${pct(g.intera)}. Meno di ${RC.PARTITA_MINUTI_PIENI} minuti con fatica fino a ${RC.PARTITA_MENO_RPE}: ${pct(g.meno)}. Meno di ${RC.PARTITA_META_MINUTI} minuti: ${pct(g.meta)}. Meno di ${RC.PARTITA_SPEZZONE_MINUTI}: ${pct(g.spezzone)}.`,
    'Si riducono le serie, mai le ripetizioni, e ne resta sempre almeno una.',
    'Esempio: 3 serie di affondi. Partita intera: 1 serie. Mezz\'ora giocata: 2 serie.',
    'Se risponde dopo che la settimana è già pronta, le serie si ricalcolano dalla dose piena.',
    'Il giorno dopo restano sempre fuori: velocità, salti, resistenza, forza massima ed EMOM di gambe.',
  ],
  'se-non-e-entrato': [
    `Vale in due casi: 0 minuti, oppure fino a ${RC.PARTITA_POCO_MINUTI} minuti con fatica sotto ${RC.PARTITA_POCO_RPE}. Servono tutte e due le cose, minuti e fatica.`,
    'Cadono tutte le regole del dopo partita: gambe piene, velocità e salti permessi.',
    'Esempio: 15 minuti con fatica 3, lunedì si allena normale. 15 minuti con fatica 6 conta come uno spezzone: gambe al 60 %.',
    'Senza risposta si considera sempre partita intera.',
  ],
  'partita-da-10-su-10': [
    `Giorno dopo: corsetta lenta ${RC.RECUPERO_CORSETTINA_MIN} minuti, rolling, yoga di recupero. Prende il posto della seduta che c'era.`,
    `Secondo giorno: serie al ${pct(RC.RESOCONTO_LEGGERO_SCALA)}, con lo yoga come alternativa.`,
    'Una fatica di 7, 8 o 9 con qualche dolore dopo una partita intera è normale: non cambia niente oltre alle regole del giorno dopo.',
  ],
  'velocita-lunga-dopo-la-partita': [
    `Velocità lunga: una seduta di velocità con almeno uno sprint oltre ${V.VELOCITA_PURA_METRI} metri. Le salite non contano come velocità lunga.`,
    `Il giorno dopo niente velocità. A 2 e a ${V.VELOCITA_PURA_DOPO_PARTITA_GIORNI} giorni solo sprint fino a ${V.VELOCITA_PURA_METRI} metri, rapidità e salti.`,
    `Eccezione: ha giocato meno di ${RC.PARTITA_INTERA_MINUTI} minuti con fatica fino a ${RC.PARTITA_MENO_RPE}. Allora da 2 giorni dopo può correre anche lungo.`,
    'Con la partita ogni domenica gli sprint lunghi cadono tutti al giovedì, che è 4 giorni dopo e 3 prima.',
  ],
  'resistenza-a-meta-settimana': [
    `Almeno ${RE.RE_DOPO_PARTITA} giorni dopo e al massimo ${RE.RE_FINESTRA_PRIMA} giorni prima della partita.`,
    'Tra i giorni possibili si sceglie quello più lontano da tutte e due le partite.',
    'Esempio: partita sabato, i giorni buoni sono lunedì, martedì e mercoledì, il migliore è martedì o mercoledì.',
    'Se nessun giorno va bene la resistenza salta, non si forza.',
  ],
  'il-giorno-prima': [
    'Nessuna seduta di forza, salti, resistenza o velocità normale.',
    'Il tuo blocco pre partita: 20 minuti, distanze brevi, poche ripetizioni, con la sua attivazione dentro. Non conta come giornata di velocità.',
    `Tecnica leggera, facoltativa: palleggi, passaggi, un dribbling corto, al massimo ${TC.TIRI_MAX_GIORNO_PRIMA} tiri, circa ${TC.LEGGERA_MINUTI} minuti.`,
    'Yoga di recupero no, né il giorno prima né il giorno della partita.',
    'Il blocco pre partita non esce negli altri giorni.',
  ],
  'tabella-tre-settimane-con-la-partita-la-domenica': [
    'È la traduzione in giorni delle regole di questa sezione, con la partita la domenica. Con la partita in un altro giorno si contano i giorni prima e dopo, non i nomi.',
    'Esempio: partita sabato e 3 sedute. Domenica o lunedì parte alta, martedì gambe pesanti, giovedì corta.',
    'I giorni sono quelli che ha dato lui: se il mercoledì non può, si prende il giorno più vicino che rispetta la regola.',
  ],
  'tabella-il-calendario-intorno-alla-partita': [
    'I giorni si contano da tutte e due le partite, quella passata e quella che arriva. Se un giorno ne ha una da una parte e una dall\'altra vale la regola più stretta.',
    'Con due partite in settimana, per esempio mercoledì e domenica, resta quasi solo parte alta, tecnica e fascia.',
    'Il «no» è un blocco vero: la settimana viene corretta o rifiutata. Le caselle sulle gambe pesanti e sulla potenza seguono le regole nuove e non sono ancora nell\'app.',
  ],

  // ─── 4. Off season ───
  'prima-il-volume-poi-la-qualita': [
    'Prima metà: 2 giornate di resistenza lunga, forza con 3 serie da 5-8, salti Base.',
    'Seconda metà: la seconda giornata di resistenza diventa più corta o con la palla, partono le massimali, salgono sprint e salti Avanzati.',
    'La forza graduale: le prime 2-3 settimane imparare e test, poi le massimali, prima con una serie e poi con due.',
    'Oggi nell\'app: ogni settimana di off season ha le stesse regole. Le fasi non ci sono.',
    'Manca: la data in cui ricomincia la squadra, per sapere quante settimane ha.',
  ],
  'l-ordine-della-resistenza': [
    `Aerobica: serie da ${RE.RE_MINUTI_SERIE.B}, ${RE.RE_MINUTI_SERIE.A} o ${RE.RE_MINUTI_SERIE.PRO} minuti secondo il livello, fartlek e palla.`,
    'Metabolico: stesse serie, dentro 30 secondi forte e 30 piano, oppure 15 e 15.',
    `Resistenza alla velocità: ${RE.RSA_REPS} ripetizioni da ${RE.RSA_LAVORO_SEC.B}-${RE.RSA_LAVORO_SEC.PRO} secondi a tutta, ${RE.RSA_TRA_SERIE_SEC / 60} minuti tra le serie.`,
    'Oggi nell\'app: tutte e tre sono disponibili dalla prima settimana e il metabolico può uscire subito, anche dentro la seduta aerobica.',
    'Attenzione: nei tuoi programmi su Everfit il metabolico arriva in settimana 4-5 e la resistenza alla velocità in 7-8. Coincide con questo ordine.',
  ],
  'se-le-settimane-sono-poche-si-taglia-la-fine': [
    'Il ragazzo dà la data in cui ricomincia con la squadra e l\'app conta le settimane all\'indietro.',
    '8 settimane: 3 aerobica, 3 metabolico, 2 resistenza alla velocità. 6: 3, 2, 1. 5: 3 e 2. 4: 2 e 2. 3 o 2: aerobica, metabolico solo nell\'ultima.',
    'Più di 8: prima forza e un po\' di aerobica, poi parte la scala da 8.',
    'Chi arriva fermo da tanto fa una settimana in più di aerobica. Chi si è sempre allenato una in meno.',
    'La fine si taglia e non l\'inizio perché la resistenza alla velocità la farà la squadra.',
    'Manca: la sessione dedicata alla preparazione, con le vacanze in mezzo e come la chiede il ragazzo.',
  ],
  'chi-ha-meno-di-5-giorni': [
    '4 giorni: 1, 2, 3 e 5. Esce il giorno di resistenza leggera.',
    '3 giorni: 1, 2 e 5. La parte alta entra nel giorno 1 o nel 5, con i core a giri.',
    '2 giorni: 1 e 5 con tutto il corpo, e la resistenza corta in fondo a uno dei due se è un obiettivo.',
    'Prima di tutto resta quello che ha scelto di allenare: se il primo obiettivo è la resistenza, esce un altro giorno.',
  ],
  'tabella-la-settimana-di-off-season-5-giorni': [
    'L\'ordine dentro ogni giorno è quello che hai scritto tu: fascia, mobilità, riscaldamento, lavoro da freschi, forza, tecnica in fondo.',
    `Il giorno 1 e il 5 hanno sprint e salti: al massimo ${T.SPRINT_MAX_SETTIMANA_OFF_SEASON} sprint oltre i ${R.SPRINT_CORTO_METRI} metri in tutta la settimana.`,
    'I 2 giorni di resistenza sono lontani dagli sprint, perché insieme non stanno.',
    `Durata massima in off season ${S.MAX_DURATA_PER_FASE.off_season} minuti, ma vale il tempo che ha dato lui.`,
    'Su Everfit c\'è anche una sesta giornata di yoga di recupero. Qui non c\'è: dimmi se la vuoi.',
  ],

  // ─── 5. La seduta di forza ───
  'il-riscaldamento': [
    '5-8 minuti: anche, caviglie e spalle, poi due tenute. Copenhagen 30 secondi per lato e wall sit 30 secondi.',
    'Le tenute sono brevi apposta: accendono senza stancare. Sotto il minuto.',
    'Se dopo ci sono sprint si aggiunge il riscaldamento della velocità (sezione 14).',
    'Oggi nell\'app: il riscaldamento della forza non esiste, c\'è solo il rolling facoltativo. Il Copenhagen sta in fondo e solo nella versione non ancora online.',
    'Manca: i video degli esercizi con la pallina da tennis.',
  ],
  '2-o-3-esercizi-core-a-giri': [
    'Tre core con 40 minuti o più, due con meno.',
    'Il giro: squat, 1 minuto e mezzo, panca, 1 minuto e mezzo, trazione, e si ricomincia. Così tra uno squat e l\'altro passano circa 5-6 minuti.',
    'In tutto 12 serie con tre core: 3 di avvicinamento, 6 massimali e 3 più leggere. Circa 25-30 minuti.',
    'Se la palestra è piena e non può girare: fa i core uno dopo l\'altro con 3 minuti di recupero.',
    'Oggi nell\'app: nessuna seduta ha tutti e tre i core. Gambe e parte alta stanno sempre in giorni diversi e la massimale c\'è solo sulle gambe in palestra, 4 × 4.',
  ],
  'primo-giro': [
    'Il 60-70 % si calcola sul peso della massimale di oggi, non sul massimale stimato.',
    'Esempio: massimale di oggi 70 kg × 3-4. Avvicinamento 45 kg × 5, un minuto e mezzo, poi 70 × 3-4.',
    'Quanto pesa la massimale: circa il 90 % del massimale stimato. Con 80 kg di massimale stimato sono circa 70-72.',
    'A corpo libero l\'avvicinamento è un gradino sotto, 3-5 ripetizioni.',
  ],
  'secondo-giro-la-seconda-massimale': [
    'Dopo la prima massimale l\'app chiede quante ne avrebbe fatte ancora.',
    'Ne aveva almeno una: stesso peso. Era al limite, o l\'ultima è venuta storta: 5 % in meno.',
    'Esempio: 70 kg × 4 con una di riserva, si rifà 70. Se era al limite si scende a 66 o 67,5.',
    'La volta dopo: tutte e due le massimali a 4 ripetizioni pulite, si sale di 2,5 kg (1 kg con i manubri).',
  ],
  'terzo-giro': [
    'Il peso si toglie da quello della massimale di oggi.',
    'Esempio: 70 kg nella massimale, terzo giro 63-66 kg × 4-5.',
    'È il primo pezzo che esce: con 45 minuti, a 3 giorni dalla partita, con una seduta sola a settimana, o nella versione più leggera.',
  ],
  'poi-la-potenza': [
    'Subito dopo l\'ultimo giro, 2-3 minuti di pausa e poi un esercizio in stagione o due in off season.',
    '3 serie da 5-6 ripetizioni veloci. Si guarda la velocità, non la fatica: se il gesto rallenta la serie finisce.',
    'Il peso è quello con cui riesce a essere veloce, di solito uno o due kettlebell sotto quello che userebbe per la forza.',
  ],
  'in-fondo-il-contorno-della-forza': [
    'Dietro: ponte sul rialzo, stacco a una gamba leggero, estensioni, lombari.',
    'Sotto: polpacci, tibiali, caviglia.',
    'Core: tenute, rotazioni, addome dinamico.',
    'Esempio: ponte a una gamba 3 × 8 per lato, polpacci 3 × 15, Russian Twist 2 × 20.',
    'Il voto resta tra 6 e 7: è lavoro in più, non un\'altra seduta.',
  ],
  'la-seduta-di-forza-con-meno-tempo': [
    '60 minuti: riscaldamento 7, core 28, potenza 8, contorno 14.',
    '45 minuti: escono il giro leggero e un contorno. Resta tutto il resto.',
    '30 minuti: riscaldamento corto, core con due massimali, una potenza. Niente contorno.',
    'I minuti sono una mia stima. Le ripetizioni e il peso non cambiano mai.',
    'Oggi nell\'app: la regola di togliere prima il meno importante c\'è già, ma non conosce core, potenza e giro leggero.',
  ],
  'quattro-modi-sullo-stesso-esercizio': [
    'Forza massima: 3-5 ripetizioni all\'85-90 %, recupero 2-3 minuti. Conta chiudere la ripetizione.',
    'Volume: 8-12 al 65-75 %, recupero 1 minuto. Tante ripetizioni pulite.',
    'Tecnica: 5-6 al 50-60 %, recupero 1 minuto e mezzo. Meno peso, alla velocità giusta e pulito.',
    'Esplosiva: 3-5 al 30-60 %, recupero 2 minuti. Alla massima velocità, ci si ferma quando rallenta.',
    'Esempio con uno squat da 100 kg: 4 × 4 a 87, oppure 3 × 10 a 70, oppure 3 × 5 a 55 puliti, oppure 3 × 4 a 45 velocissimi.',
    'Le percentuali e i recuperi li ho messi io: correggili pure.',
    'Oggi nell\'app: la scritta sotto il nome è pronta ma non online. Lo capisce da ripetizioni, recupero e tipo di esercizio.',
  ],
  'il-giro-di-4-settimane': [
    'Il ritmo è sempre 3 settimane di lavoro e 1 di scarico: il test sta nella prima dopo lo scarico, quando è fresco.',
    'Esempio con lo squat da 100 kg. Settimana 1: 2 massimali da 4 a 85, una leggera da 5 a 77, poi volume 2 × 8 a 70.',
    'Settimana 2: 2 massimali da 3 a 90, una leggera da 5 a 82, volume 2 × 8 a 72.',
    'Settimana 3: una serie da 3 a 80 comoda, tecnica 2 × 5 a 60, esplosiva 3 × 4 a 45.',
    'Settimana 4: si sale fino alla serie più pesante da 3-5 pulite, poi una leggera. Niente volume. Da lì l\'app ricalcola i pesi.',
    'Metà dei core per giro: seduta A in uno e seduta B in quello dopo. Ogni esercizio si ritesta ogni 8 settimane, perché in 4 il miglioramento può essere più piccolo dell\'errore del test. Nel frattempo il massimale lo aggiornano le sedute.',
    'Nello scarico la serie pesante comoda serve a non perdere forza.',
    'I due ritocchi (metà esercizi per giro, una serie pesante nello scarico) li hai confermati il 29/12.',
    'In stagione il test si fa solo a 3 o più giorni dalla partita.',
  ],
  'seduta-a-e-seduta-b': [
    'Così squat e stacco non capitano mai nello stesso giorno.',
    'Due sedute a settimana: una A e una B. Una sola: settimana A e settimana B. Tre: A, B e la seduta corta.',
    'Quando alto e basso sono divisi si prendono i pezzi: lunedì panca, trazione, spinta in alto o rematore; mercoledì squat, e la settimana dopo stacco.',
    'Ogni core torna quindi ogni 7 o 14 giorni: per quello che torna ogni 14 la progressione è più lenta.',
  ],
  'la-seduta-leggera': [
    'Serve a muoversi e a mettere lavoro senza togliere freschezza al giorno forte dopo.',
    'Esempio: affondi in camminata 3 × 10 per lato, ponte 3 × 12, stacco a una gamba 3 × 8, rematore leggero 3 × 12, core 3 × 30 secondi. Recupero 45-60 secondi, 30-40 minuti.',
    'Se il voto passa 6 il peso è troppo alto: la volta dopo scende.',
    'Con 4 sedute: due forti e due leggere, mai due forti di fila.',
  ],
  'la-seduta-corta-al-minuto': [
    'Ogni minuto un esercizio, 1 o 2 ripetizioni al massimo, poi riposo fino allo scadere.',
    'Esempio: minuto 1 salto in lungo × 2, minuto 2 trazione × 2, minuto 3 sprint 15 metri, minuto 4 piegamento a un braccio × 2 per lato. Cinque giri, 20 minuti.',
    `Oggi nell'app: c'è già qualcosa di simile, l'EMOM di parte alta, circa ${PA.EMOM_MINUTI_TARGET} minuti. ${PA.EMOM_REPS} ripetizioni sul gradino sopra il suo (${PA.EMOM_REPS_GRADINI_BASSI} sui gradini bassi), con 2 salti e uno sprint da 10 metri se allena anche le gambe.`,
    `Da correggere: gli sprint arrivano a 20 metri e vanno contati nel limite dei ${R.SPRINT_MAX_VICINO_PARTITA} di due giorni prima della partita.`,
  ],
  'il-copenhagen-ha-il-suo-test': [
    'Il test: ginocchio sul rialzo, corpo in linea, 30 secondi per lato. Vale il lato peggiore.',
    'Riesce pulito: passa alla versione con il piede sul rialzo, si parte da 15 secondi e si sale di 5 fino a 30.',
    'Non riesce: resta con il ginocchio, 2 serie al 70 % di quello che ha tenuto.',
    `Oggi nell'app: Base con il ginocchio e Avanzato con il piede, ${PB.COPENHAGEN_SERIE} × ${PB.COPENHAGEN_SEC} secondi per lato, senza test. Non ancora online.`,
  ],

  // ─── 6. Gli esercizi core ───
  'uno-per-zona': [
    'Le zone sono sei: gambe davanti, gambe dietro, spinta in avanti, spinta in alto, tirata in alto, tirata in avanti.',
    'La scelta segue gli attrezzi del setup: palestra, poi manubri, poi kettlebell, poi corpo libero.',
    'Lo stesso esercizio resta per almeno un giro di spinta (3 settimane), così si vede se sale. Si cambia se è fermo da due giri e non è stanco.',
    'Manca: nel setup la voce «Manubri a casa». Oggi i manubri contano come palestra.',
  ],
  'se-il-peso-non-basta': [
    'Il peso non basta quando ne fa più di 8 pulite.',
    'Primo passo: un lato alla volta. Squat bulgaro al posto dello squat, rematore a un braccio, piegamento a un braccio.',
    'Secondo passo: discesa in 3-5 secondi, con 1 secondo di fermo in basso.',
    'Esempio: ha un manubrio da 16 kg. Floor press a due braccia 12 pulite: passa a un braccio con discesa lenta, 5 per lato.',
  ],
  'per-tirare-serve-la-sbarra': [
    'Con la sbarra: la scala delle trazioni, fino a quella a un braccio.',
    'Senza sbarra, con il kettlebell: Gorilla Row, che è una tirata in avanti.',
    'Senza niente: rematore sotto al tavolo, che diventa presto facile, poi dorso a terra ed elastici.',
    'Il consiglio di comprarla sta nel setup quando la sbarra manca e la parte alta è tra gli obiettivi.',
    'Oggi nell\'app: senza sbarra la scala della tirata si spegne e restano i rematori. Il consiglio non c\'è.',
  ],
  'dietro-senza-bilanciere': [
    'Tenuta: 3 × 20-30 secondi per lato, tallone sul rialzo, bacino alto.',
    'Dinamico: 6-10 ripetizioni per lato. A 10 pulite si aggiunge un peso sul bacino.',
    'Esempio: 3 × 10 a corpo libero, poi 3 × 6 con 8 kg, su fino a 10, poi 12 kg.',
    'Nella scala del ponte che c\'è già nell\'app sta al quinto gradino, senza peso.',
  ],
  'il-nordic-e-un-core': [
    'Da fresco: primo esercizio della seduta B quando fa da core dietro.',
    'Si parte dalla sola discesa, più lenta che riesce, 3 × 3-5. Poi con l\'elastico che aiuta, poi anche la risalita.',
    'Serie assistita: con l\'elastico o con le mani, 4-5 ripetizioni facili prima di quelle vere.',
    `Oggi nell'app: la distanza dalla partita (${PB.NORDIC_FINESTRA_PARTITA} giorni) c'è già sulla scala del ponte, dove il Nordic è agli ultimi gradini. Più vicino diventa il ponte sul rialzo. Mai nello scarico.`,
    'Da correggere: nelle sedute sta in fondo, 2 × 4.',
  ],
  'tabella-i-sei-core-e-le-alternative': [
    'Sulle scale a corpo libero si usa il gradino più duro che viene pulito per 1-4 ripetizioni.',
    'Con più attrezzi si sceglie da sinistra: chi ha la palestra usa quella, il corpo libero resta per la seduta corta.',
    'Alcuni esercizi non ci sono ancora nel catalogo e servono i video: trazione con peso, floor press e rematore a un braccio con manubrio, stacco a una gamba con manubri e con kettlebell, squat bulgaro con kettlebell, rematore a un braccio a corpo libero.',
  ],

  // ─── 7. La potenza ───
  'prima-il-kettlebell': [
    'Ordine di scelta: kettlebell se ce l\'ha, poi palla medica, poi manubri o bilanciere solo per chi segna di saperli già fare.',
    'Chi non ha niente: salto in lungo e in alto da fermo, 3 × 3. Contano tra i salti.',
    `Oggi nell'app: il kettlebell esce solo se è tra gli obiettivi, in una seduta sua, una volta a settimana.`,
    'Manca: la voce «Palla medica» nel setup e tre esercizi con il video, Slam, Rotational Slam e Rotational Throw.',
  ],
  'la-scala-del-kettlebell': [
    'Si parte dallo swing a due mani anche se è forte: conta il gesto.',
    'Si sale dopo 2 volte di fila «ok» a «Com\'è venuto?» con voto fino a 6. Un «non riesco» riporta al gradino prima.',
    `Oggi nell'app: tre gruppi. L'intermedio si apre dopo ${K.KB_SETTIMANE_BASE} settimane facili sul base, l'avanzato dopo ${K.KB_SETTIMANE_INTERMEDIO} sull'intermedio. Facile vuol dire voto medio fino a ${K.KB_RPE_FACILE}.`,
    'Da correggere: oggi Rotational Swing sta con gli avanzati e Snatch con gli intermedi. Vanno invertiti.',
  ],
  'lo-swing-e-la-base': [
    'Oggi nell\'app: apre tutte e tre le sedute kettlebell. Base 4 × 15, poi 3 × 12.',
    `Il peso parte dal suo peso corporeo: 12 kg a 60 kg, 16 kg a 70, 20 kg da 80 in su. Sale di ${DO.KB_PASSO_KG} kg.`,
    'Nella parte di potenza della nuova seduta le ripetizioni scendono a 6-8, più veloci e con più peso.',
  ],
  'quanta-potenza': [
    'In stagione 3 serie in tutto, in off season 6 (due esercizi).',
    'Esempio: Clean 16 kg 3 × 5 per lato, un minuto tra le serie.',
    'La serie si chiude quando il gesto rallenta, anche alla quarta ripetizione. L\'app può solo chiederlo, non lo vede.',
    'Si sale di peso quando tutte e 3 le serie restano veloci, per 2 volte.',
  ],
  'lo-squat-jump-con-il-peso-conta-tra-i-salti-intensi': [
    'Conta nel limite di salti a seduta e nelle 2 giornate di salti a settimana.',
    'Esempio: 3 × 5 sono 15 salti, che si tolgono dai 100, 120 o 140.',
    'Peso leggero: un kettlebell da 8-12 kg. Serve saltare alto, non caricare.',
    'Manca: non è nel catalogo, serve il video.',
  ],
  'gli-altri-kettlebell-sono-contorno': [
    'Vanno nella parte finale, 2-3 serie, voto fino a 7.',
    'Cross Chop e Figure 8 valgono come core, i rematori come tirata, il Windmill come spalle e mobilità.',
    'Oggi nell\'app: stanno mischiati agli esercizi di potenza dentro le sedute kettlebell.',
  ],
  'in-futuro-la-velocita-delle-ripetizioni': [
    'Si misura con il telefono di lato, come già facciamo per salti e corsa: quanto ci mette la salita con lo stesso peso.',
    'Stesso peso e salita più veloce vuol dire più forte, anche senza provare un peso nuovo.',
    'Per la potenza: lo stesso squat al 40-60 % del massimale, più veloce possibile.',
    'Non è progettato ancora: per ora è solo un\'idea segnata.',
  ],

  // ─── 8. Da freschi ───
  'sprint-solo-da-freschi': [
    'Nella seduta: subito dopo il riscaldamento della velocità, prima di salti e forza.',
    'Nella settimana: il giorno prima non ci sono massimali di gambe, salti intensi o resistenza.',
    'Esempio: gambe pesanti mercoledì, sprint venerdì va bene. Sprint giovedì no.',
    'Oggi nell\'app: nella seduta sì. Il giorno prima viene guardato solo se era un\'altra giornata di velocità o di salti.',
  ],
  'se-e-stanco-o-ha-le-gambe-dure-niente-sprint': [
    `Quando scatta: gambe indolenzite da ${REGOLE.scaricoGambeMin} in su, o energia molto sotto il suo solito, o meno di ${REGOLE.scaricoSonnoNotteOre} ore di sonno.`,
    'Prima scelta: si spostano al giorno libero dopo, se le regole della partita lo permettono. Altrimenti saltano, non si recuperano.',
    'Il resto della seduta resta, nella versione più leggera se la sceglie.',
    'Costruito ma non online: scegliendo «più leggera» gli sprint escono. Manca lo spostamento automatico.',
  ],
  'tabella-chi-va-prima': [
    'Vale quando due cose stanno nello stesso giorno. Se il tempo non basta per tutte, esce quella più in basso.',
    'Esempio: sprint, forza e tecnica in 60 minuti. Sprint 15 minuti, forza 35, la tecnica passa a un altro giorno.',
    'Oggi nell\'app l\'ordine della seduta è: riscaldamento, fascia, velocità, salti, forza esplosiva, forza, core, resistenza.',
  ],

  // ─── 9. I test sui core ───
  'un-test-per-ogni-core-che-usa': [
    'Come si fa: 8 ripetizioni leggere, 5 medie, 3 pesanti facili, poi la serie del test da 3-5 con una di riserva. Tra una e l\'altra 2-3 minuti.',
    'Esempio: 70 kg × 5 danno un massimale stimato di circa 79 kg. 100 × 3 circa 106.',
    'La stima usa la formula di Brzycki, la stessa che c\'è già. È precisa fino a 5 ripetizioni, oltre 12 non vale.',
    'Con una ripetizione di riserva la stima viene un po\' bassa: meglio così per partire.',
    'Oggi nell\'app: ci sono squat, stacco rumeno, hip thrust, bulgaro, panca, spinta in alto e trazione. Mancano stacco da terra e rematore.',
  ],
  'il-massimale-si-aggiorna-dalle-sedute': [
    `Conta la serie migliore della seduta: ripetizioni fatte più quelle che aveva ancora (10 meno il voto, al massimo ${MS.RISERVA_MAX}).`,
    `Esempio: test di squat a 100 kg. Fa 92,5 × 3 con voto 8, quindi ne aveva ancora 2: il massimale stimato diventa ${Math.round(MS.massimoDallaSerie({ session_key: 'a', esercizio_id: 'fpb-squat', unita: 'reps', quantita_prevista: 3, quantita_fatta: 3, carico_previsto_kg: 92.5, carico_fatto_kg: null, rpe: 8, esecuzione: 'ok', created_at: '' })!)} kg.`,
    `Sale subito, al massimo del ${pct(MS.SALITA_MAX_PCT)} a seduta: così un numero scritto male non raddoppia i pesi.`,
    'Scende solo se due sedute di fila dicono meno: una giornata storta non conta.',
    `Le serie oltre ${MS.REPS_STIMA_MAX} ripetizioni non contano, la formula lì non è affidabile. Neanche quelle con «non riesco».`,
    'Il test resta la misura vera: quando lo rifà si riparte da quello.',
    'Le soglie (10 % in su, due sedute in giù) sono mie. Il calcolo è scritto sul ramo di lavoro, non ancora online.',
  ],
  'il-peso-proposto': [
    'Il peso che gli fa chiudere quelle ripetizioni tenendone almeno una di riserva, arrotondato in giù al peso che esiste.',
    `Esempio con un massimale di 100 kg: 4 ripetizioni con 2 di riserva a ${MS.pesoEsistente(MS.pesoPerRipetizioni(100, 4, 2), 'bilanciere')} kg, 3 con una di riserva a ${MS.pesoEsistente(MS.pesoPerRipetizioni(100, 3, 1), 'bilanciere')} kg, 8 di volume con 3 di riserva a ${MS.pesoEsistente(MS.pesoPerRipetizioni(100, 8, 3), 'bilanciere')} kg.`.replace(/(\d)\.(\d)/g, '$1,$2'),
    'Se il massimale stimato sale, la seduta dopo i chili sono già quelli nuovi.',
    'Il ragazzo può sempre cambiarli: quello che usa davvero è quello che conta.',
  ],
  'a-corpo-libero-cambiano-ripetizioni-ed-esercizio': [
    'Massimale: il gradino più duro che fa pulito per almeno 3 ripetizioni, tenendone 1 o 2 di riserva.',
    'Quando il suo massimo su quel gradino supera la soglia si passa al gradino sopra. Se non c\'è (è in cima alla scala) salgono le ripetizioni, poi la variante più dura: discesa lenta, zaino con peso o One-Arm Deep Push-Up.',
    'Volume: il gradino sotto, circa il 70 % del massimo, da 6 a 15 ripetizioni.',
    'Esempio, il tuo caso: test di 7 One-Arm Decline. Il 29/12 la prima serie da 5 aveva voto 7, quindi il massimo stimato è circa 8. Massimale: 4 × 6. Volume: One-Arm Push-Up, massimo 14, 3 × 10.',
    'Anche qui il massimo si aggiorna da solo dopo ogni seduta.',
    'I numeri (70 %, 6-15 ripetizioni) sono miei.',
  ],
  'i-test-dentro-le-prime-sedute': [
    'Prima seduta (A): squat, panca, trazione. Seconda (B): stacco, spinta in alto, rematore.',
    'La serie del test prende il posto della prima massimale. Le altre serie di quell\'esercizio, quel giorno, sono più leggere.',
    'Se i suoi numeri li sa: li scrive con peso e ripetizioni e l\'app parte da lì.',
    `Mai il giorno della partita o quello prima. Per la parte alta il giorno dopo va bene, per le gambe no.`,
    `Oggi nell'app: i test per partire entrano già nelle sedute, ${RT.PARTENZA_TEST_PER_SEDUTA} a seduta, ma solo quelli a corpo libero e da campo. Il giorno dopo la partita oggi non ne entra nessuno.`,
  ],
  'decide-il-test-non-l-eta': [
    'Con il test di quell\'esercizio: può arrivare fino al 90-95 % del massimale stimato, a qualsiasi età.',
    'Senza test: niente massimali, si lavora a 5-8 ripetizioni e il peso sale da quello che solleva.',
    `Oggi nell'app: 60 % a chi non ha esperienza di palestra o ha meno di 18 anni; 90 % a chi ha esperienza, più di 18 anni ed è Avanzato o PRO; 70 % a tutti gli altri.`,
    'Perché va cambiato: una serie da 3-4 pesa circa il 90 %. Con il limite di oggi quasi nessuno potrebbe farla.',
    'Eccezione che resta: i chili che ha già sollevato lui non hanno limite.',
  ],
  'quando-partono-le-massimali': [
    'Ha esperienza e il test è da Intermedio in su: massimali dalla seduta dopo il test.',
    'Ha esperienza ma il test è basso: 2-3 settimane di 3 × 5, poi si riprova.',
    'Esercizio nuovo: 4 settimane di 3 serie da 5-8 con «ok» a «Com\'è venuto?», poi il test.',
    'Esempio: forte in panca, mai fatto lo stacco. Panca massimale subito, stacco 3 × 6 per 4 settimane, nella stessa seduta.',
    'Per Intermedio si guarda la tabella dei test: squat 1 volta il suo peso, panca 0,6.',
  ],
  'il-primo-peso': [
    'Conto: peso del catalogo × il suo peso diviso 70, arrotondato al peso che esiste (kettlebell di 4 in 4, manubri di 1, bilanciere di 2,5).',
    'Esempio: Goblet Squat nel catalogo 16 kg. A 60 kg parte da 12, a 70 da 16, da 80 in su da 20.',
    'Eccezione: con il bilanciere si parte sempre dalla barra vuota, 20 kg, qualunque peso abbia.',
    'Attenzione: un ragazzo di 95 kg che sa già fare squat parte da 20 kg lo stesso. Lo sistemano i test o quello che scrive lui.',
    `Poi, se per ${AD.SEDUTE_FACILI_PER_SALIRE} volte è facile, sale di un passo da quello che ha usato davvero.`,
  ],
  'se-non-ha-quel-peso': [
    'Più leggero: stessi chili in tutto. 16 kg × 10 con un 12 diventano 13 ripetizioni.',
    `Più pesante: si calcola quante ne reggerebbe. 16 × 10 con un 20 diventano 3, e sotto ${PP.RIPETIZIONI_MIN_CONSIGLIATE} l'app consiglia quello più leggero.`,
    `Mai oltre ${PP.RIPETIZIONI_MAX_PIU_LEGGERO} ripetizioni: lì dice che è troppo leggero.`,
    'Se nel setup ha scritto i pesi più pesanti che ha, la settimana esce già con quelli.',
    'Da rivedere con le massimali: per i core non si arriva a 13 ripetizioni, vale la regola «se il peso non basta».',
  ],

  // ─── 10. Quanto si allena ───
  'sedute-fisiche-a-settimana': [
    'Fisica è una seduta con forza, salti, velocità o resistenza. Fascia, tecnica, yoga e blocco pre partita sono leggere.',
    `In tutto: in stagione fino a ${S.maxSeduteTotali('in_season')}, in off season ${S.maxSeduteTotali('off_season')}, in preparazione ${S.maxSeduteTotali('preparazione_squadra')}.`,
    'Il tetto non cambia con quanti allenamenti ha con la squadra. Con 3 o più Claude ha l\'indicazione di preferire 2 fisiche corte.',
    'Se nel setup chiede 4 giornate, l\'app ne mette esattamente 4 quando i giorni e il carico lo permettono.',
  ],
  'durata-massima': [
    'L\'apertura facoltativa sta fuori dal conto e l\'app la mostra a parte: «45 minuti, più 9 di apertura se hai tempo».',
    'Esempio: 60 minuti a disposizione e una seduta da 50 più 15 di tecnica. Esce la tecnica. Con 45 minuti entra la versione breve.',
    'Per i calcoli: ogni serie circa 40 secondi più il recupero. I tempi veri del ragazzo si usano nel carico, non per accorciare le sedute dopo.',
  ],
  'giornate-per-qualita-a-settimana': [
    `Una giornata di velocità è quella con sprint oltre i ${R.SPRINT_CORTO_METRI} metri. Le giornate con pochi scatti corti sono di rapidità e contano a parte.`,
    'Quando una qualità è al tetto, le giornate in più vanno ai suoi complementi. Velocità: salti Base e gambe. Salti: salti Base, velocità, gambe. Parte alta: core e fascia. Gambe: salti, velocità, core. Resistenza: tecnica e fascia.',
    'Nelle gambe conta anche la forza esplosiva (non ancora online). Kettlebell: una seduta a settimana. Salite: una.',
    'Esempio: obiettivo solo velocità e 4 giornate in stagione. Una di velocità, una di rapidità e salti, una di gambe, una leggera.',
  ],
  'si-sale-una-seduta-alla-volta': [
    `Una seduta conta per una parte se almeno un quarto del suo carico è di quella parte (${pct(L.QUOTA_PARTE_SEDUTA)}).`,
    'Esempio: nelle ultime 3 settimane ha fatto 1, 2 e 1 sedute di gambe. Questa settimana può arrivare a 3. Se ne ha chieste 4, la quarta è facoltativa.',
    `Non sale se: è scarico, è stanco secondo le ultime 2 settimane, o la settimana scorsa le sedute avevano voto medio da ${L.VOTO_FERMA_PROGRESSIONE} in su.`,
    'Mai oltre le giornate che ha chiesto lui.',
  ],
  'tetto-di-carico': [
    'Il carico è minuti per voto. Una seduta da 60 minuti con voto 7 vale 420.',
    'Esempio sulle gambe, squadra compresa: ultime 4 settimane 1800, 2000, 2100, 1900. Media 1950, più il 30 % fa 2535. Questa settimana la squadra ne prende 1440: per l\'app restano 1095, circa due sedute e mezza.',
    'Per la parte alta e la tecnica la squadra non conta.',
    `Da stanco il tetto scende del ${meno(C.TETTO_DURO_STANCO)}, nello scarico del 25 %.`,
    'Eccezione: anche se il conto dice meno, può sempre fare le sedute della regola prima (la settimana più piena, più una).',
    'Il voto previsto di una seduta si corregge sul suo modo di votare: chi vota sempre basso ha previsioni più basse.',
  ],
  'chi-comincia': [
    'Comincia chi non ha mai fatto una seduta con l\'app. Se nel setup chiede 4 giornate, ne trova 4 dalla prima settimana.',
    'Le sedute partono comunque dal livello Base senza test, e dal peso leggero.',
    'Dalla seconda settimana valgono le regole sulla salita.',
  ],
  'dopo-uno-stop': [
    `Vale per chi aveva già cominciato e non ha fatto niente nelle ultime 2 settimane complete.`,
    `Trova le giornate che chiede di solito: le prime ${L.SEDUTE_DOPO_STOP} sono da fare, le altre hanno scritto «facoltativa».`,
    'Le dosi: valgono i voti delle ultime 4 settimane. Dopo uno stop più lungo si riparte da test e programma.',
    'Attenzione: non c\'è una riduzione delle serie al rientro. Se la vuoi, scrivilo qui.',
  ],

  // ─── 11. Come sale e scende ogni esercizio ───
  'contano-le-ripetizioni-fatte': [
    `Vale se in almeno metà delle serie ne ha fatte di più e il voto medio è sotto ${AD.DIFFICILE_RPE_MIN}.`,
    'Esempio: 3 × 8 previste, fatte 10, 10 e 8 con voto 6. La volta dopo si parte da 9, la sua media.',
    'Se il voto era 7 o più resta a 8.',
    'Non è ancora «un passo in più»: si riparte da quello che ha dimostrato. Per il passo servono 2 volte facili.',
    'Vale anche per i chili: il piano dice 20, lui ne usa 40 e chiude le ripetizioni. La volta dopo parte da 40. Corretto il 29/12, non ancora online: nell\'app di oggi trova ancora 20.',
  ],
  'il-passo-in-piu': [
    `Facile vuol dire: tutte le serie fatte e voto medio fino a ${AD.FACILE_RPE_MAX}. Se non dà il voto, basta che ne abbia fatte di più in metà delle serie.`,
    'Ripetizioni: +1 fino a 10, +2 sopra. Secondi: +5 fino a 30, +10 sopra. Chili: +2,5 %, almeno 1 kg.',
    `Esempi: 8 ripetizioni diventano 9, 12 diventano 14, un plank da 40 secondi 50, 40 kg diventano 41, un kettlebell da 16 passa a ${16 + DO.KB_PASSO_KG}.`,
    'Eccezione: non si adattano le sedute al minuto, il riscaldamento, il blocco pre partita e gli sprint.',
  ],
  'fermo-sulla-stessa-dose': [
    `Vale se per ${AD.SEDUTE_GIUSTE_PER_SALIRE} sedute di fila la dose era identica, tutte le serie sono state fatte e il voto medio è rimasto sotto ${AD.DIFFICILE_RPE_MIN}.`,
    'Esempio: squat 2 × 13 per tre volte con voto 5 o 6. La quarta volta 2 × 15.',
    'È nato da una prova: un ragazzo votava sempre «giusta» e in otto settimane non cambiava niente.',
  ],
  'quando-la-dose-scende': [
    'Conta se ha finito: con tutte le ripetizioni chiuse un voto 10 una volta ci sta e la dose si ripete. Corretto il 29/12, non ancora online.',
    'Un passo indietro: −1 o 2 ripetizioni, −5 o 10 secondi, −5 % di peso (almeno 1 kg), kettlebell −4 kg.',
    'Esempio: 40 kg votati 10 per due volte di fila diventano 38. 3 × 10 fatte 10, 8 e 7 diventano 3 × 7: si parte dalla sua media, 8, e si toglie una.',
    'La volta dopo, se è giusta, non torna subito al programma: risale un passo alla volta.',
    'Con le massimali un voto 9 o 10 su una serie da 3 è normale.',
  ],
  'il-massimo-e-il-minimo': [
    'Esempio: la tua seduta dice 10. Da solo sale fino a 13. Se un giorno ne fa 16, si riparte da 16. Il tetto vero è 20. Il minimo 7.',
    `Ripetizioni mai oltre ${R.ACCESSORI_CORPO_LIBERO_REPS_MAX}, tenute mai oltre ${DO.SECONDI_MAX} secondi.`,
    'Oltre il doppio un numero scritto non si prende per buono: di solito è un errore di battitura.',
    'Nei salti e negli sprint resta il +30 % perché lì conta quante volte tocca terra.',
    'Oggi nell\'app: la parte «fino al doppio» non è ancora online.',
  ],
  'a-corpo-libero-si-cambia-esercizio': [
    'Vale su otto scale: spinta, tirata, core, dorsali, squat, affondi, stacco, ponte. Le soglie sono nella sezione 24.',
    `Raggiunta in seduta: almeno metà delle serie alla soglia, voto sotto ${AD.DIFFICILE_RPE_MIN}. Conta come il test fatto e resta scritto.`,
    `Esempio: piegamenti, soglia 20. Aveva 3 × 14, ne fa 20, 20 e 16: la volta dopo il gradino sopra, 3 × 10 (${pct(PG.GRADINO_SCALA)} di 14).`,
    'Altra strada: se è arrivato al massimo della dose ed è ancora facile, passa al gradino dopo anche senza la soglia.',
    `Cambiano anche serie e recupero: fino a ${PG.GRADINO_REPS_FORZA_MAX} ripetizioni al massimo ${PG.GRADINO_SERIE_MAX} serie, con almeno ${PG.GRADINO_RECUPERO_MIN_SEC} secondi. Esempio: massimo 7 di One-Arm Decline, 4 × 5 con 1'30". Corretto il 29/12, non ancora online: oggi può uscire 5 × 5 con 1'.`,
    'Eccezione: dopo il Copenhagen a gamba tesa si sale solo di tempo.',
  ],
  'gia-in-settimana': [
    `Tre condizioni insieme: tutte le serie di quell'esercizio con voto fino a 4, nessuna sotto il previsto, voto della seduta fino a ${RP.SEDUTA_FACILE_MAX} se l'ha dato.`,
    'Esempio: lunedì 3 × 8 con voti 3, 3 e 4. Giovedì lo stesso esercizio è già 3 × 9.',
    'Eccezione: non vale per tecnica, sedute al minuto, recupero, e per gli esercizi ridotti per dolore.',
    'Il lunedì dopo si riparte da quello che ha fatto davvero.',
  ],
  'prima-pulito-poi-pesante': [
    '«Com\'è venuto?» compare a fine esercizio. Se non tocca niente vale «ok».',
    `Esempio con i chili: 40 kg diventano 34. A corpo libero 10 ripetizioni diventano 8, mai sotto ${E.ESECUZIONE_REPS_MIN}. Le tenute mai sotto ${E.ESECUZIONE_SEC_MIN} secondi.`,
    'Sulle scale: il gradino sotto con le stesse ripetizioni.',
    'Vince sul voto: anche con voto 3 non si sale finché non è pulito 2 volte.',
    'Un solo «faccio fatica» non cambia la dose, ma blocca l\'aumento.',
  ],
  'se-ancora-non-viene': [
    'Dopo il passo indietro è ancora «faccio fatica» o «non riesco»: nella seduta di forza va il gradino sotto, quello vero passa nell\'EMOM.',
    `Nell'EMOM: ${E.EMOM_DIFFICOLTA_REPS} ripetizioni al minuto, o ${E.EMOM_DIFFICOLTA_SEC} secondi se è una tenuta. Al massimo ${E.EMOM_DIFFICOLTA_MAX} esercizi così in più.`,
    'Esempio: piegamento arciere non pulito due volte. Nelle serie fa i piegamenti sotto, nell\'EMOM 3 arcieri fatti bene al minuto.',
    'Kettlebell da 16 per 10 ripetizioni: 12 kg per 7, nella stessa seduta.',
    'Con la tecnica: l\'esercizio torna nel ripasso.',
  ],
  'destro-e-sinistro': [
    `Il conto: la differenza diviso il lato migliore. Fino al ${Q.SOGLIA_LATO_LIEVE} % è normale, fino al ${Q.SOGLIA_LATO_MARCATO} % lieve, oltre marcata.`,
    'Esempio: salto su una gamba 190 e 165 cm. Differenza 13 %, lieve.',
    'I test che si guardano: affondo in tenuta, wall sit, salto su una gamba, caviglia rigida, equilibrio.',
    `Anche dalle sedute: un lato più duro di almeno ${Q.SOGLIA_SERIE_RPE} punto, o con meno del ${pct(Q.SOGLIA_SERIE_QUANTITA)} delle ripetizioni, in ${Q.SEDUTE_MIN_SERIE} sedute.`,
    'Gambe e braccia sono separate: una gamba debole non aggiunge serie al braccio.',
    `Anche spinta e tirata si confrontano: da ${Q.SOGLIA_PUSH_PULL} punti di differenza si preferisce quella indietro. E il piede debole, sotto il ${pct(Q.SOGLIA_PIEDE_DEBOLE)} del forte.`,
  ],
  'seduta-lasciata-a-meta': [
    `Si contano gli esercizi con almeno una serie fatta. Sotto il ${pct(SA.BLOCCO_FATTO_MIN)} il blocco non conta.`,
    'Esempio: 6 esercizi, ne fa 2. Non sale di codice e nel carico pesa un terzo, se non ci sono i minuti veri.',
    'I singoli esercizi fatti valgono lo stesso: la loro dose si adatta.',
  ],

  // ─── 12. Come sta il ragazzo ───
  'il-suo-solito': [
    `Il voto che si guarda è la media tra corpo e recupero. Il solito è la media delle ultime ${LR.SOLITO_GIORNI / 7} settimane, e servono almeno ${LR.SOLITO_CHECKIN_MIN} check-in. Prima valgono solo i limiti fissi.`,
    `Chiaramente sotto: almeno ${it(LR.CHIARO.min)} punto e almeno 1 volta quanto oscilla di solito. Molto sotto: almeno ${it(LR.MOLTO.min)} punti e almeno 2 volte.`,
    'Esempio: chi sta sempre intorno a 7 (oscilla di 0,5) è chiaramente sotto a 6 e molto sotto a 5,5. Chi ha 6,5 e oscilla di 1,2 è chiaramente sotto a 5,3 e molto sotto a 4,1.',
    `Dopo la partita: il lunedì si confronta con i lunedì dopo partita delle ultime ${LR.DOPO_PARTITA_GIORNI / 7} settimane, quando ce ne sono almeno ${LR.DOPO_PARTITA_MIN}.`,
    'Oggi nell\'app: limiti uguali per tutti. Corpo o recupero fino a 4, o meno di 6 ore di sonno, e l\'app dice che è scarico, ogni giorno, anche a chi vota sempre 4.',
  ],
  'un-giorno-storto': [
    `Esce solo se oggi c'è una seduta pesante, e per tre motivi: energia molto sotto il suo solito (o fino a 4, se per lui non è normale), gambe da ${REGOLE.scaricoGambeMin} su 10 in su, meno di ${REGOLE.scaricoSonnoNotteOre} ore di sonno.`,
    'Esempio: «Oggi hai le gambe pesanti e hai dormito poco. Avresti gambe: ti propongo di alleggerirla. Scegli tu quando la apri».',
    'Se sceglie normale, resta normale. I giorni dopo non cambiano.',
    'Oggi nell\'app: la scelta «più leggera» c\'è già nella pagina della seduta, ma senza l\'avviso dopo il check-in.',
  ],
  'cosa-vuol-dire-piu-leggera': [
    'Core: −30 % di serie, mai sotto 2. Il resto: −40 %. Sprint, salti intensi e test escono.',
    'Esempio: panca 4 serie diventano 3, trazione 3 diventano 2, addome 3 diventano 2. Ripetizioni e chili uguali.',
    'Eccezione: se senza sprint e salti non resta niente di pesante, restano con meno serie. Le sedute al minuto non cambiano.',
    'Con la nuova seduta di forza: si fa la prima massimale, escono la seconda e il giro leggero.',
    'Oggi nell\'app: una serie in meno a ogni esercizio, sprint compresi.',
  ],
  'quando-l-app-chiede-della-stanchezza': [
    'Due di fila: gli ultimi 2 check-in, a non più di 2 giorni uno dall\'altro, tutti e due molto sotto.',
    'Quattro su cinque: negli ultimi 7 giorni, chiaramente sotto, e oggi è uno di quelli.',
    'Core che calano: almeno 2 esercizi peggiorati nelle ultime 2 volte. In questo caso chiede anche se lui dice di stare bene.',
    `Mai due volte in ${LR.DOMANDA_OGNI_GIORNI} giorni, e solo dopo un check-in.`,
    'Provato sui check-in veri di tre persone: sarebbe uscita in 3 settimane su 24, 2 su 19 e 2 su 12.',
  ],
  'che-tipo-di-stanchezza-e': [
    `Prima domanda: ${LR.TIPI_STANCHEZZA.map((t) => `${t.label} (${t.sotto})`).join('; ')}.`,
    `Seconda: «È cambiato qualcosa?» ${LR.COSA_E_CAMBIATO.map((c) => c.label).join(', ')}.`,
    'Con «Malanno o febbre»: niente sedute pesanti finché non sta bene.',
    'Se chiude senza rispondere non cambia niente.',
    'Oggi esce solo a chi ha il Fisico Pro o l\'accesso dato da te. L\'avviso del giorno storto a tutti.',
  ],
  'muscoli-affaticati-e-meno-forza-in-spinta': [
    'La risposta dell\'app: «È normale: stai lavorando. Lo scarico arriva tra poco». Alla terza settimana: «La prossima settimana si scarica».',
    'Nessuna serie tolta.',
    'Nella settimana di scarico, o se la domanda è nata dai core che calano, valgono come la spossatezza: decide la prossima seduta.',
    'Se è un fastidio preciso c\'è la scheda del dolore.',
  ],
  'la-spossatezza-la-confermano-gli-esercizi': [
    `Si confronta con le ultime ${LR.CONFRONTO_SEDUTE} volte dello stesso esercizio nelle ultime ${LR.CONFRONTO_GIORNI / 7} settimane, con peso e ripetizioni simili.`,
    'Un punto vale una ripetizione in meno, o un voto in più, o circa il 3 % di peso. Da un punto in giù è «peggio».',
    'Esempio: panca di solito 60 kg × 5 con voto 7. Oggi 60 × 5 con voto 8: peggio di un punto. Compare la proposta di alleggerire il resto.',
    'Se il programma chiedeva meno e l\'ha fatto tutto, non è un calo.',
    `Dopo ${LR.SENSAZIONI_PER_IMPARARE} volte che si dice spossato e poi spinge come sempre, quella risposta da sola non apre più la prova.`,
  ],
  'quando-la-stanchezza-e-vera': [
    'Due core peggiorati: vera. Uno solo: si guarda la seduta dopo. Nessuno: era una sensazione.',
    'Se è vera, le sedute pesanti che restano nella settimana partono già nella versione più leggera. Lui può rimetterle normali.',
    'Se gli esercizi sono nuovi e non c\'è confronto, vale il voto della seduta: un punto e mezzo sopra la sua media vuol dire guardare la prossima.',
    'A fine seduta l\'app glielo dice in una riga.',
  ],
  'ogni-lunedi-due-domande-insieme': [
    'Core: si guardano le ultime 2 volte di ognuno, nelle ultime 3 settimane. Scendono se almeno 2 sono peggiorati tutte e due le volte.',
    'Stanchezza: media degli ultimi 7 giorni contro il suo solito, con almeno 4 check-in. «Un po\'» da mezzo punto, «molto» da un punto.',
    'Salgono, anche con un po\' di stanchezza: si aumenta. Salgono ma dorme poco: il lavoro resta uguale.',
    'Fermi e non stanco: si cambia esercizio e si aggiunge un po\' di lavoro. Se il lavoro era già salito, si cambia solo esercizio.',
    'Scendono ma non è stanco: un passo indietro su quegli esercizi. Scendono e un po\' stanco: si chiede. Scendono e molto stanco: scarico subito.',
    'Costruito, ma non ancora collegato al piano del lunedì.',
  ],
  'dopo-lo-scarico-deve-tornare-al-suo-solito': [
    'Si guarda la settimana dopo lo scarico: stanchezza ancora molto sopra il solito, o core che scendono, o stanchezza confermata in seduta.',
    'Basta uno dei tre per non ripartire a spingere.',
    'Si torna alla settimana più piena che aveva retto bene, prima dell\'ultimo giro di spinta.',
    'Se dopo altre 2 settimane non cambia: consiglio di parlarne con un medico, senza nomi e senza allarmi.',
  ],
  'chi-si-dice-sempre-stanco-ma-spinge': [
    'Esempio: vota 4 tutti i giorni. Il suo solito diventa 4, quindi un 4 non fa scattare niente. Scatta se scende a 2,5.',
    'Se la domanda esce lo stesso, decide la seduta: spinge come sempre, non si tocca niente.',
    'Il contrario: vota sempre 8 ma le ripetizioni calano su 2 core. L\'app chiede come sta e la risposta la dà comunque la seduta.',
  ],
  'la-causa-in-quest-ordine': [
    `Sonno: media dei 7 giorni sotto ${LR.SONNO_BASSO_ORE} ore, o un'ora sotto il suo solito, o l'ha detto lui.`,
    'Squadra: la fatica nelle sue risposte è salita, o l\'ha detto lui. Si toglie dall\'app quello che la squadra fa già.',
    'Programma: il carico dell\'app è salito nelle ultime settimane. Si torna all\'ultimo retto bene.',
    'Testa: stato mentale almeno un punto sotto il suo solito, o pensieri. Lo saprà anche il Coach.',
    'Il consiglio sul sonno esce al massimo una volta a settimana: «Prova ad andare a letto mezz\'ora prima».',
  ],
  'il-battito-del-mattino': [
    'Servono almeno 3 misure nella settimana e 7 nelle 4 settimane prima.',
    'Fuori dal solito: la media della settimana si sposta di oltre metà di quanto oscilla di solito, in su o in giù.',
    'Da solo non cambia niente. Rafforza una stanchezza che c\'è già.',
    'Chi non lo misura non perde niente.',
    'Oggi nell\'app: lo legge il Coach a parole e si vede nelle Stats. Il piano non lo usa.',
  ],
  'testa-altrove': [
    `Scatta con «testa» fino a ${REGOLE.scaricoMentaleMax} nel check-in di oggi.`,
    'Attenzione: vale solo quando la settimana viene costruita quel giorno. Se era già pronta, la seduta di oggi non cambia.',
    'È un\'indicazione a Claude, il programma non la controlla.',
    'Nel messaggio una riga di incoraggiamento. Del resto si occupa il Coach.',
  ],
  'com-e-lo-scarico': [
    'Serie per 0,6, mai sotto 1: 5 diventano 3, 4 e 3 diventano 2.',
    'Ripetizioni, chili e recupero restano uguali. Le sedute durano circa il 20 % in meno.',
    'Le sedute al minuto restano intere, perché non stancano.',
    `Niente salite, niente Nordic, scala del ponte ferma al quinto gradino. Salti solo Base, versione breve.`,
    `Nelle ${C.RITEST_SETTIMANE_DOPO_SCARICO} settimane dopo si rifanno i test.`,
    'Con la nuova seduta di forza: una massimale per core, senza giro leggero e con metà contorno. Da confermare.',
  ],

  // ─── 13. Quanto lavoro regge ───
  'la-settimana-piu-piena-retta-bene': [
    'Il lavoro si misura in serie pesanti, contate per gambe e per parte alta.',
    'Retta bene: core non scesi, nessun campanello, fresco alla partita se c\'era. Lo scarico non conta.',
    'Esempio: settimane da 9, 10, 12 e 11 serie di gambe. In quella da 12 i core sono calati. Il suo numero è 11.',
    'Costruito e provato su cinque ragazzi finti, non ancora collegato al piano. Si collega insieme alle nuove sedute di forza.',
  ],
  'quando-si-aggiunge-lavoro': [
    `Servono ${LR.SETTIMANE_PER_SALIRE} settimane di spinta rette bene, tutte e due vicine al suo massimo (almeno il 95 %).`,
    'Esempio: due settimane da 10 serie rette bene, la terza può arrivare a 11.',
    'Se ha riempito il tempo o le giornate che ha dato, il lavoro non sale: crescono chili, ripetizioni e gradini.',
    'Il +10 % è scelto a tavolino. Uno studio su 16 persone è partito dal volume che facevano già e ha funzionato con +20 %.',
  ],
  'se-dorme-poco-il-lavoro-non-sale': [
    `Poco: media della settimana sotto ${LR.SONNO_BASSO_ORE} ore, o un'ora meno del suo solito, con almeno 3 check-in.`,
    'Le serie restano quelle. Chili e ripetizioni salgono lo stesso, se se li è guadagnati.',
    'La frase: «Stai salendo, ma stai dormendo poco. Il lavoro resta questo: prova ad andare a letto un po\' prima».',
  ],
  'quando-cala-e-si-stanca-troppo': [
    `Si torna alla settimana più piena retta bene prima di quel giro di spinta. Se non c'è, all'${pct(LR.DOPO_CAMPANELLO)} del lavoro di quel giro.`,
    'Le settimane dello stesso giro non valgono anche se sembravano buone: la fatica arriva in ritardo.',
    `Per ${LR.CAMPANELLO_SETTIMANE} settimane si risale del ${pct(LR.PASSO_VOLUME_PIANO)} invece del ${pct(LR.PASSO_VOLUME)}.`,
    `Per ${LR.SOFFITTO_SETTIMANE} settimane non si supera il ${pct(LR.SOTTO_IL_SOFFITTO)} del punto in cui si era fermato.`,
    'Esempio: si ferma a 14 serie. Torna a 11, risale piano e per 4 mesi non passa 13.',
  ],
  'chi-si-affatica-presto': [
    'Conta solo se si è fermato per fatica: core scesi o campanello. Fermo ma fresco è un\'altra cosa, lì si cambia esercizio.',
    `Il lavoro scende al ${pct(LR.LAVORO_QUALITA)} di quello che reggeva. Esempio: da 12 serie a 10.`,
    'Cosa esce, in ordine: contorno, giro leggero dei core, un esercizio di potenza. Le massimali restano.',
    `Dopo ${LR.SETTIMANE_QUALITA} settimane di spinta rette bene riprova con un ${pct(LR.PASSO_VOLUME_PIANO)} in più.`,
    'Nella prova su un ragazzo finto che si affatica presto la forza è salita di 10,7 con questa regola e di 9,0 senza, con meno fatica.',
    'Al ragazzo non si dà un\'etichetta.',
  ],

  // ─── 14. La squadra ───
  'la-squadra-pesa-nel-carico': [
    'Esempio: allenamento 90 minuti con fatica 7 vale 630. Partita da 90 con fatica 9 vale 810.',
    `Senza risposta: i minuti del setup (o 90) per lo sforzo che ha scritto per quel giorno, o ${L.RPE_SQUADRA}. Partita 90 × ${L.RPE_PARTITA}.`,
    'I giorni sono quelli confermati a inizio settimana. Se conferma «niente squadra», vale zero.',
    'Pesa solo sulla parte gambe e corsa, mai sulla parte alta.',
    'Può rispondere il giorno stesso o quello dopo, poi non più.',
  ],
  'differenza-tra-previsto-e-vero': [
    'Il previsto è lo sforzo che ha scritto per quel giorno nel setup, o 6.',
    'Esempio: previsto 6, vero 9. Nella prima seduta fisica dopo, le serie delle qualità che la squadra ha già lavorato diventano facoltative (se non ce ne sono, quelle principali).',
    'Previsto 6, vero 3: può aggiungere una serie agli esercizi principali.',
    'Propone, non obbliga. Cambia solo la prima seduta dopo.',
    'La partita non dà mai serie in più.',
  ],
  'fatica-da-9-in-su-o-un-fastidio': [
    `Serie al ${pct(RC.RESOCONTO_LEGGERO_SCALA)}: 4 diventano 3, 3 diventano 2. Ripetizioni e chili uguali.`,
    'Vale solo per le sedute fisiche. Tecnica e fascia non cambiano.',
    'Vale dopo un allenamento con la squadra. Dopo la partita ci sono le regole della sezione 3.',
    'Nel Fisico Base e Medio si alleggerisce solo la prima seduta dopo.',
  ],
  'due-giorni-duri-di-fila-con-la-squadra': [
    `Duro: almeno ${RC.RESOCONTO_PROPOSTA_DELTA} punti sopra il previsto, o fatica da ${RC.RESOCONTO_FATICA_ALTA} in su. Può essere allenamento o partita.`,
    'Esempio: martedì 9 e mercoledì 9. Nella prima seduta dopo, 10 ripetizioni diventano 8 e le serie sono facoltative.',
    'Se quella seduta era già stata alleggerita non si riduce due volte.',
    'Il contrario: due giorni di fila 3 punti sotto, una serie in più se vuole.',
  ],
  'gli-sprint-della-squadra': [
    `Contano nel ${T.sprintMaxSettimana('in_season', true)} gli sprint oltre i ${R.SPRINT_CORTO_METRI} metri. Quelli corti restano.`,
    'L\'app lo sa in due modi: nel setup ha segnato «rapidità e velocità» in un giorno di squadra di questa settimana, oppure l\'ha scritto nella risposta dopo l\'allenamento.',
    'Il server toglie sprint partendo dai più lunghi.',
    'Attenzione: se lo segna dopo che la settimana è pronta, vale dalla prossima volta che si costruisce.',
  ],
  'non-si-raddoppia': [
    'È un\'indicazione a Claude, non un blocco.',
    'Forte vuol dire sforzo da 7 in su in un giorno in cui ha segnato quella qualità.',
    'Esempio: martedì squadra da 8 con resistenza. Mercoledì parte alta o gambe in versione breve, niente resistenza.',
    'Funziona solo se il ragazzo ha descritto gli allenamenti con la squadra nel setup.',
  ],

  // ─── 15. Dolore ───
  'da-1-a-3-su-10': [
    `Esempio: 3 serie diventano 2, 40 kg diventano ${40 * D.DOLORE_KG_SCALA}. Su tutti gli esercizi che lavorano quella parte.`,
    'Gambe: vale per tutte le zone dal bacino in giù. Spalla: parte alta. La tecnica con la palla non cambia.',
    'Se riguarda le gambe escono anche gli allunghi oltre il 70 %.',
    'Dura finché non dice «è passato». Nel frattempo quegli esercizi non salgono.',
    'Se la seduta era già alleggerita per la partita o la squadra, le serie non scendono due volte.',
  ],
  'da-4-a-6': [
    'Fermi anche gli esercizi che la usano di riflesso. Cosce dietro: niente corsa, salti, tecnica con la palla, addome che lavora con l\'anca. Resta la parte alta.',
    'Una seduta tutta sulla zona sparisce. Una mista resta senza quegli esercizi, se ne avanzano almeno due e almeno metà.',
    'Si riparte con l\'ok «Posso allenarmi normalmente», e comincia il ritorno graduale.',
    'Un dolore più leggero segnalato dopo non accorcia il percorso. Uno più forte lo fa ripartire.',
    'A te arriva un messaggio su Telegram.',
  ],
  'da-7-a-10': [
    'Tutte le sedute ferme, anche rolling e tecnica.',
    '7 o 8: ok 1 «posso allenare le altre parti», con la scelta di aggiungere isometrie ed elastici sulla zona. Ok 2 «posso ricominciare anche con la zona».',
    '9 o 10: ok 1 altre parti. Ok 2 zona leggera, solo corpo libero, isometrie ed elastici, a metà serie. Ok 3 «posso ripartire del tutto».',
    'Ogni ok lo dà lui, dopo aver confermato che ha letto il consiglio di farsi vedere.',
    'Dopo ogni ok la settimana si rifà e non conta tra le volte che può rifarla.',
  ],
  'il-ritorno': [
    'Esempio dopo un 5: 4 serie e 40 kg. Prima settimana 3 serie e 28 kg, poi 3 serie e 34 kg, poi pieno.',
    `Ogni ${DF.DOLORE_GRADUALE_GIORNI} giorni la domanda. «Completo» chiude tutto. «Non ancora» passa alla percentuale dopo, e all'ultima resta lì.`,
    'Può quindi tornare completo dopo la prima settimana, se lo dice lui.',
    'Sprint, salti intensi e allunghi forti: fuori la prima settimana, anche la seconda dopo un 7-10.',
  ],
  'vecchi-infortuni': [
    `Serie per ${it(D.DOLORE_SERIE_SCALA)} e chili per ${it(D.DOLORE_KG_SCALA)}, ma mai sotto ${D.LIMITAZIONE_SERIE_MIN} serie.`,
    'Restano finché li toglie dal setup.',
    'A differenza di un dolore, sprint e salti non escono da soli.',
    'Può scrivere una nota di 300 caratteri, la legge il preparatore.',
    'Attenzione: chi ha un vecchio infortunio e sta bene resta ridotto per sempre su quella parte. Con i test sui core potrebbe non servire più: dimmi cosa ne pensi.',
  ],
  'schiena-e-altro': [
    'Schiena da 1 a 3: serie e chili ridotti ovunque. Da 4 in su: praticamente tutto fermo.',
    '«Altro»: l\'app lo scrive e dice di saltare l\'esercizio se fa male. Il preparatore lo sa.',
    'Un\'idea: chiedere dove, con altre zone (collo, gomito, polso, costole). Scrivimi se la vuoi.',
  ],

  // ─── 16. Velocità ───
  'riscaldamento-sempre-uguale': [
    'Dura circa 15 minuti e conta nel tempo della seduta.',
    'Recupero tra gli allunghi: 1 minuto, 1 e mezzo, 2.',
    'Lo mette il programma da solo in ogni seduta con sprint, se manca. In quelle non serve il rolling.',
    'Eccezione: il blocco pre partita ha già la sua attivazione, e gli allunghi lunghi il giorno prima non si fanno.',
  ],
  'sprint-a-seduta': [
    '«Oltre» vuol dire più lungo di: un 50 metri sta nella fascia dei 35, quindi al massimo 4.',
    'Se una tua seduta ne ha di più si tolgono serie, partendo dalle distanze più lunghe, e lo si scrive.',
    `Se nella settimana c'è già l'EMOM di parte alta con lo sprint, il massimo scende a ${R.SPRINT_MAX_CON_EMOM}.`,
    'Contano gli sprint piani e quelli con partenze diverse. Non contano sprint con la palla, salto e sprint, T-test e salite.',
    'Recupero: resta quello scritto nella tua seduta. Un controllo sul minimo per metro non c\'è.',
  ],
  'sprint-a-settimana': [
    `Contano solo quelli oltre i ${R.SPRINT_CORTO_METRI} metri. Gli allunghi del riscaldamento no.`,
    `In stagione una giornata di velocità, quindi il limite vero è quello della seduta: 6-8. I ${T.SPRINT_MAX_SETTIMANA} servono per le settimane con anche la rapidità.`,
    `Con due giornate, in off season, restano al massimo ${R.SPRINT_MAX_SEDUTA} a seduta. I ${T.SPRINT_MAX_SETTIMANA_OFF_SEASON} comprendono anche quelli della giornata di rapidità.`,
    'Se la squadra fa già velocità scendono a 6 (non ancora online).',
  ],
  'rapidita': [
    'È una giornata di salti o forza esplosiva con qualche scatto dentro.',
    `Oltre ${V.VELOCITA_PURA_METRI} metri gli scatti escono, e ne restano ${T.SCATTI_RAPIDITA_MAX}.`,
    'Si aggiunge alla giornata di velocità, non la sostituisce. Una sola a settimana.',
  ],
  'salite-in-stagione': [
    `Le tue salite vengono portate tra ${V.SALITE_IN_SEASON_METRI_MIN} e ${V.SALITE_IN_SEASON_METRI_MAX} metri, al massimo ${V.SALITE_IN_SEASON_SPRINT_MAX}. Le serie in più escono dal fondo.`,
    'Esempio: la tua Salite Sprint A1 ha 14 salite, da 10 a 50 metri. In stagione diventano 12, tutte tra 20 e 30.',
    'Non contano tra gli sprint della settimana.',
    'In off season restano come le hai scritte, una volta a settimana.',
    'Le salite lunghe di resistenza in stagione non escono mai.',
  ],

  // ─── 17. Salti ───
  'si-parte-da-base': [
    'Si contano le settimane con almeno una seduta di salti fatta, non quelle passate.',
    'Esempio: due settimane di salti, una di pausa, altre due. Alla quinta si aprono gli Avanzati.',
    `Avanzato nei test vuol dire: salto in lungo, caviglia rigida e navetta, con il valore di mezzo da Avanzato in su. Allora bastano ${V.PLIO_SETTIMANE_B_MIN_AVANZATI} settimane.`,
    'Quando sale: prima la seduta Avanzata breve, poi quella intera.',
  ],
  'una-settimana-forte-una-di-richiamo': [
    'Settimana forte: il codice A dopo l\'ultimo fatto, se era facile. Lo stesso, se era giusto.',
    'Richiamo: il codice Base più alto.',
    `Esempio: A1 facile, poi Base 3, poi A2 duro, poi Base 3 per ${MB.ONDA_RICHIAMO_DOPO_DURO} settimane, poi ancora A2.`,
    'Dentro la settimana ci possono stare due giornate di salti, mai di fila.',
  ],
  'quanti-salti-a-seduta': [
    'Il conto: serie per ripetizioni. 4 × 6 fa 24. Con una gamba alla volta non si raddoppia.',
    'Contano solo i salti intensi (balzi, drop, ostacoli). Saltelli e corda no.',
    'Come si taglia: una serie in meno partendo dall\'ultimo esercizio, almeno una per ognuno, poi le ripetizioni. Resta scritto nella nota.',
    `Vicino alla partita: a 2 giorni al massimo ${R.PLIO_INTENSIVA_MENO2.serieMax} × ${R.PLIO_INTENSIVA_MENO2.repsMax} per esercizio.`,
    'Oggi nell\'app: ancora 100, 160 e 200, e le tue sedute non vengono tagliate.',
  ],

  // ─── 18. Resistenza ───
  'in-stagione-solo-se-la-chiede': [
    'Deve scegliere «resistenza» tra gli obiettivi. Con «Tutto, in equilibrio» non entra.',
    'L\'avviso: «In stagione la resistenza la fai già con la squadra: aggiungerla con l\'app alza il rischio di sovraccarico».',
    'La resistenza alla velocità in stagione non entra mai, nemmeno scegliendola.',
    'Resta la finestra: da 2 giorni dopo a 3 giorni prima della partita.',
  ],
  'sempre-a-serie': [
    `Base: ${RE.RE_SERIE_START.B} serie da ${RE.RE_MINUTI_SERIE.B} minuti, fino a ${RE.RE_SERIE_MAX.B}. Avanzato: ${RE.RE_SERIE_START.A} da ${RE.RE_MINUTI_SERIE.A}, fino a ${RE.RE_SERIE_MAX.A}. PRO: ${RE.RE_SERIE_START.PRO} da ${RE.RE_MINUTI_SERIE.PRO}, fino a ${RE.RE_SERIE_MAX.PRO}.`,
    `Prima ${RE.RE_RISCALDAMENTO_MIN} minuti di corsa lenta.`,
    'Il contenuto gira: fartlek, palla, intermittente. Esempio con 3 serie: una per tipo, e la settimana dopo si comincia dal tipo successivo.',
    'Esempio Avanzato: 5 di corsa lenta, poi 3 × 5 minuti con 2 di recupero. Circa 27 minuti.',
    'Se il tempo è poco escono delle serie, mai sotto 2.',
    'I tuoi Fartlek lunghi di Everfit vengono sostituiti da queste.',
  ],
  'prima-il-ritmo-poi-le-serie': [
    'Conta il giudizio a fine seduta sul blocco di resistenza, nelle settimane prima di questa.',
    'Esempio: facile (stesse 3 serie, «spingi di più»), facile (4 serie), giusto (4), molto duro senza finire (3). «Impegnativo» lascia le serie come sono.',
    'Mai sotto le serie di partenza. Un voto della seduta da 9 in su vale come duro.',
    'Con la scala della preparazione questa regola resterà dentro ogni fase.',
  ],
  'resistenza-alla-velocita': [
    'Navetta da 10 metri e circuito con la palla, a serie alterne.',
    'Esempio Avanzato: 4 × 20 secondi con 40 di recupero, 3 minuti di pausa, altre 4. Otto ripetizioni in tutto, massimo 12.',
    'La pausa tra le serie nel player è un timer.',
    'Mai nello stesso giorno di velocità e di salti intensi.',
    `Sale da ${RE.RSA_SERIE_START} a ${RE.RSA_SERIE_MAX} serie dopo 2 «facile» di fila.`,
  ],
  'senza-il-campo': [
    'Le serie ruotano tra fartlek e intermittente.',
    'Stessi minuti, stesse serie e stessi recuperi di chi ha il campo.',
    'Vale anche per sprint e salite: senza campo tra gli attrezzi non escono.',
  ],

  // ─── 19. Tecnica ───
  'quanto-di-ogni-cosa-nel-mese': [
    `Si contano le sedute di tecnica delle ultime ${TC.QUOTE_SETTIMANE} settimane. Se sono meno di ${TC.QUOTE_SEDUTE_MIN} si guarda a ${TC.QUOTE_SETTIMANE_LUNGHE} settimane, così anche dribbling e tiri arrivano.`,
    'Esempio: 8 sedute, i palleggi dovrebbero essere 2. Se ne ha fatta 1, tocca ai palleggi.',
    'Non si ripete l\'ultimo tema se un altro è indietro. Tiri e dribbling, che stancano, non superano la loro parte a meno che li chieda.',
    `La parte più debole nei test: serve una differenza di almeno ${TE.PRIORITA_TECNICA_DIFF_MIN} punti su 100 tra palleggi, passaggi e tiro.`,
    'I passaggi sono pesati quanto i palleggi, come hai deciso tu.',
  ],
  'un-tema-per-seduta': [
    `Due insieme solo tra palleggi, passaggi, visione e dribbling, quando sono indietro tutti e due. Circa due terzi il primo e ${TC.MIX_PEZZI_SECONDO} esercizi del secondo.`,
    'Lo stesso tema una volta a settimana, finché ce ne sono altri.',
    'Ogni esercizio dura da 2 a 8 minuti e si allunga o accorcia con il tempo che ha.',
    'Il giorno dopo una partita giocata tutta: solo palleggi e passaggi.',
    'Quali esercizi: li dà la scala dei palleggi (7 codici) o del muro (6 codici), dalle tue sedute.',
  ],
  'la-seduta-di-tiri': [
    'Due esercizi di passaggi e stop, due di dribbling, il riscaldamento alla traversa, poi i tiri.',
    'I primi 20 tiri: Base 2 × 8, Avanzato 2 × 6 e 8 dall\'angolo, PRO 2 × 6 e 8 con visione.',
    `Il massimo sale di ${TC.TIRI_PASSO} ogni ${TC.TIRI_SEDUTE_PER_PASSO} sedute di tiri non dure. Si aggiungono serie, al massimo 4 per esercizio.`,
    'Se il tempo è poco escono prima passaggi e dribbling: i tiri restano.',
    'Nel conto del mese vale metà tiri, un quarto passaggi e un quarto dribbling.',
  ],
  'gli-esercizi-difficili-tornano': [
    'Nella tecnica il voto dice quanto gli è riuscito, non quanto era faticoso.',
    'Valgono anche «faccio fatica» e «non riesco».',
    `Il ripasso ha la stessa dose, al massimo ${TE.RIPASSO_SERIE_MAX} serie, 1 minuto di recupero. Entra solo se sta nel tempo.`,
    'Quando viene pulito esce da solo.',
  ],
  'si-ricomincia-da-capo': [
    'Il codice sale con «facile» e anche con «giusto». Con «impegnativo» o «molto duro» resta lì.',
    'Esempio palleggi: Base 1, 2, 3, poi Avanzato 1, 2, 3, 4. Poi si torna a Base 1 con una serie in più.',
    'Se dopo 8 settimane è a metà scala torna lo stesso alle basi: era il tuo programma da 12 settimane.',
    'Attenzione: per un ragazzo già bravo tornare a Base 1 può essere noioso. Se vuoi, si può ripartire dal primo del suo livello.',
  ],

  // ─── 20. Fascia ───
  'rolling-prima-della-seduta': [
    'Breve: polpacci, cosce dietro e cosce davanti, un minuto per lato.',
    'Il bottone «Salta l\'apertura» la toglie tutta in un colpo.',
    `La tua Fascia Foundations 1 vale come apertura solo con ${F.APERTURA_PIENA_MIN} minuti o più.`,
    'Senza rullo tra gli attrezzi non esce. Nelle sedute di velocità c\'è il riscaldamento al suo posto.',
    'I minuti contano comunque nel carico, con fatica bassa.',
  ],
  'il-percorso-della-fascia': [
    'Il codice avanza se dopo 2 settimane è «facile».',
    'Esempio Base: 1, 1B, 1D, 2A, 2C, poi si riparte da 2A con una serie in più. Avanzato da A3 ad A6.',
    'La versione «Fascia Tecnica», con pallina e palleggi, è un percorso a parte con le stesse regole.',
    'Le «Fascia Forza» si possono fare anche il giorno dopo la partita.',
  ],
  'le-zone-tese': [
    `Le zone: ${F.ZONE_FASCIA.join(', ')}. Poi dice com'è: ok, teso o fastidio.`,
    'Il preparatore la usa per scegliere quale seduta di fascia mettere. Nessuna modifica automatica.',
    'Negli esercizi per piede e caviglia, a «Dove l\'hai sentito?» ci sono anche coscia e gluteo: se lo sente fin lì la catena sta lavorando bene. Dal 29/12, non ancora online.',
    'Con «fastidio» almeno 2 volte l\'app consiglia di parlarne con chi lo segue o con un medico.',
  ],
  'yoga': [
    'Recupero, 43 minuti: esce al posto della seduta dopo una partita da 10, o come alternativa dopo una fatica da 9. Mai il giorno prima né il giorno della partita.',
    'Prevenzione e rinforzo, 48 minuti: l\'app lo blocca a 1 e 2 giorni dalla partita. Da 3 giorni in su è permesso.',
    '«Solo da molto stanco» è un\'indicazione a Claude, non un blocco.',
  ],

  // ─── 21. Livello ───
  'il-livello-viene-dai-test-qualita-per-qualita': [
    'Parte alta: test AMRAP, piegamenti, trazioni, panca. Gambe: squat, affondi, ponte, massimali, tenute, salti. Salti ed esplosività: salto in lungo, caviglia rigida, navetta. Velocità: 50 metri e T-test. Resistenza: 1 e 3 km.',
    'Vale il valore di mezzo. Se i test sono metà e metà vince il livello più basso.',
    'Esempio: nelle gambe Avanzato, Avanzato e Base danno Avanzato. Avanzato e Base danno Base.',
    `Le scale delle gambe: ${LI.SCALE_GAMBE_MIN_CATENE} scale al gradino ${LI.SCALE_GAMBE_GRADINO_A} o più danno Avanzato, al ${LI.SCALE_GAMBE_GRADINO_PRO} PRO.`,
    'Il livello apre le sedute e decide quante serie. Non decide i chili.',
  ],
  'quando-passa-al-codice-dopo': [
    'Il voto si dà a fine seduta, un tocco per ogni blocco: facile, giusto, impegnativo, molto duro. Quattro voti dal 29/12, non ancora online: oggi sono tre.',
    '«Impegnativo» vuol dire giusto, ma ha chiesto tanto: resta sullo stesso codice.',
    '«Molto duro» fa tornare indietro solo se non ha finito (serie mancate, «non riesco», esercizi saltati) o se succede due volte di fila. Se ha chiuso tutto resta lì.',
    'Esempio: B1 facile, B1 facile, B2 giusto, B2 molto duro senza finire, B2 breve facile, B2 breve facile, B2 intero.',
    'Vale per ogni famiglia di sedute per conto suo. Il codice cambia solo il lunedì, non a metà settimana.',
    'Eccezione: fascia, tecnica e salti hanno le loro regole.',
    'Se Claude sceglie un codice diverso il programma lo sostituisce.',
  ],
  'l-assaggio-del-livello-sopra': [
    'Vale se la seduta sopra non ha esercizi riservati a chi ha già quel livello.',
    'Esempio: B3 facile per 2 settimane, poi A1 con 3 serie al posto di 4, per 2 settimane, poi A1 intero.',
    'Se è «molto duro» e non ha finito torna a B3. Se è «impegnativo» resta con le serie ridotte.',
    'A quel punto l\'app gli dice quali test rifare.',
    'La fascia non ha assaggio: ricomincia la scala.',
  ],
  'portiere': [
    `Sono ${BLOCCHI.filter((b) => b.ruolo).length}: ${BLOCCHI.filter((b) => b.ruolo).map((b) => b.nome).join(', ')}.`,
    'Se nel profilo c\'è «portiere», Claude ha l\'indicazione di preferirle. Può fare anche tutte le altre.',
    'Non fanno parte della scala dei codici: chi fa B1 passa a B2.',
  ],

  // ─── 22. I test ───
  'i-test-principali': [
    `Sono ${PR.TEST_PRINCIPALI.length}, circa ${PR.TEST_PRINCIPALI.reduce((a, t) => a + t.minuti, 0)} minuti in tutto, da spezzare. A casa: ${PR.TEST_PRINCIPALI.filter((t) => t.dove === 'casa').length}. In campo: ${PR.TEST_PRINCIPALI.filter((t) => t.dove === 'campo').length}.`,
    'Escono solo quelli per cui ha gli attrezzi: senza sbarra niente trazioni.',
    `Gli altri sono ${PR.ALTRI_TEST.length}: quello mai fatto, o fatto da più tempo. Uno a settimana.`,
    `«Hai 10 minuti?» esce nei giorni senza seduta, lontano dalla partita, con test a casa fino a ${PR.ALTRO_MINUTI_MAX} minuti.`,
    'Con le nuove sedute di forza entrano anche i test sui sei core.',
  ],
  'dentro-le-sedute': [
    'Per partire: il test prende il posto dello stesso esercizio, se c\'è, oppure va subito dopo l\'apertura.',
    'Nel ri-test: una serie di preparazione (un terzo della soglia), 2 minuti e mezzo di recupero, poi il massimo pulito. Quel giorno l\'esercizio finisce lì.',
    'Esempio: è al gradino con soglia 15. Fa 5 ripetizioni, riposa, poi ne prova più che può. A 15 il gradino è suo.',
    'Se quella settimana non ci stanno tutti, passano alla settimana dopo.',
    'Mai nei giorni alleggeriti e mai sulla zona che fa male.',
  ],
  'in-stagione': [
    `Quando: nelle ${C.RITEST_SETTIMANE_DOPO_SCARICO} settimane dopo lo scarico, quando finisce i codici del suo livello, o dopo ${C.RITEST_SENZA_TEST_SETTIMANE} settimane senza test.`,
    'Quali: per ogni scala il gradino sopra l\'ultimo passato, prima dove le sedute dicono che è pronto. In palestra il massimale, solo se quell\'esercizio è nella settimana.',
    'Eccezione: il T-test, che è corto, si fa anche in stagione.',
    'In off season l\'app propone anche velocità e resistenza, in giorni separati.',
    'I gradini si sbloccano anche senza test, facendo la soglia in seduta.',
  ],
  'velocita-vicino-alla-partita': [
    'Fino a 30 metri: accelerazione, 20 metri, T-test. Lunghi: 50 metri e lanciata.',
    'Partita domenica e ha giocato: test corti mercoledì, giovedì e venerdì. Lunghi mercoledì e giovedì.',
    'Vale sempre, anche in off season se c\'è un\'amichevole nel calendario.',
    'Se non risponde sulla partita, si considera che abbia giocato.',
  ],
  'resistenza-e-sprint-lunghi-in-stagione': [
    'Tutte le condizioni insieme. Ne manca una: il test ha il lucchetto con scritto perché.',
    'Serve il check-in di oggi. Non nella settimana di scarico, non con un dolore in corso.',
    'Esempio: due allenamenti con la squadra, corpo 8 e recupero 7, partita domenica scorsa e domenica prossima. Navetta e chilometri da martedì a giovedì, sprint lunghi mercoledì o giovedì.',
    'Riguarda 1 km, 3 km, navetta, 50 metri e lanciata. Il T-test non ha bisogno dell\'obiettivo.',
  ],
  'nuovo-record-solo-se-e-vero': [
    'Esempio: salto in lungo 200 cm, poi 212. La differenza è 12, sotto il 10 % (20): «come l\'ultima volta».',
    'Salto da fermo 34, poi 36,5 cm: nuovo record, perché passa i 2 cm.',
    'Il numero migliore resta scritto lo stesso, cambia solo la frase.',
    'I margini di salto in lungo, navetta e sprint a mano vengono dagli studi. Gli altri sono prudenza mia: si tarano con prove ripetute.',
    'Attenzione: il 10 % sul salto in lungo è largo. Un ragazzo forte può non vedere mai «nuovo record». Se vuoi scendo al 5 %.',
  ],
  'solo-con-se-stesso': [
    'Vede: il livello di ogni test, quanto manca al prossimo, il suo record, il cambio dall\'ultima volta.',
    'Se va peggio, la frase è: «L\'ultima volta 12: conta come va nel tempo».',
    'Niente punti, niente posizione, niente livello della persona.',
  ],

  // ─── 23. Ragazze ───
  'test-con-le-loro-soglie': [
    'Esempi, per diventare Avanzata: 18 piegamenti contro 30. 4 trazioni contro 8. Salto in lungo 160 cm contro 200. Panca 0,5 volte il suo peso contro 0,8.',
    'Vengono dalle differenze medie trovate negli studi: velocità circa 8-9 %, salti circa 18-20 %, forza della parte alta circa 35-40 %.',
    'Uguali per tutti: tecnica, equilibrio, scale delle gambe, tenute, mobilità.',
    'Se lo dice dopo, i livelli dei test già fatti si ricalcolano.',
  ],
  'pesi': [
    'Esempio: swing a 60 kg di peso. Tutti e due partono da 12 kg, perché i kettlebell vanno di 4 in 4.',
    `Con il bilanciere si parte dalla barra da ${SX.BILANCIERE_F_MIN} kg.`,
    `I chili scritti nelle tue sedute, pensati per ragazzi, si riducono al ${pct(SX.FATTORE_PESO_F)} per le gambe e al ${pct(SX.FATTORE_PESO_F_ALTO)} per la parte alta, finché non ha un test.`,
    'Con il test decide il suo massimale, come per tutti.',
  ],
  'ragazze-il-resto-e-uguale': [
    'Stesse giornate, stesse regole di partita, stesso scarico, stesse progressioni.',
    'Sul ciclo: gli studi non danno una regola valida per tutte. La cosa sensata è ascoltare come sta, che è quello che fa già il check-in.',
    'Se vuoi si può aggiungere una domanda facoltativa, solo per avere il dato e senza cambiare gli allenamenti.',
  ],
};

/** Il dettaglio di una scala a corpo libero: come si usa e un esempio con la dose vera. */
export function dettaglioScala(area: string, primo: { nome: string; soglia: number; secondi: boolean }, ultimo: string): string[] {
  const alta = ['spinta', 'tirata', 'core', 'lombari'].includes(area);
  const max = Math.round(primo.soglia * 1.25);
  const dose = primo.secondi ? Math.min(PA.SERIE_HOLD_CAP_SEC, Math.round(max * PA.SERIE_HOLD_PCT)) : Math.round(max * (alta ? PA.SERIE_DOSE_PCT : PB.PB_SERIE_DOSE_PCT));
  const u = primo.secondi ? 'secondi' : 'ripetizioni';
  return [
    'Il punto di partenza è il test sul primo gradino. Poi si prova quello dopo, finché non arriva alla soglia.',
    `Nelle serie lavora sull'ultimo gradino passato, al ${primo.secondi ? `${pct(PA.SERIE_HOLD_PCT)} del massimo (mai oltre ${PA.SERIE_HOLD_CAP_SEC} secondi)` : `${pct(alta ? PA.SERIE_DOSE_PCT : PB.PB_SERIE_DOSE_PCT)} del massimo`}.${area === 'core' || area === 'lombari' ? '' : ' Nell\'EMOM sul gradino sopra, 2 o 3 ripetizioni al minuto.'}`,
    `Esempio: ${primo.nome}, massimo ${max} ${u}. Fa ${area === 'core' || area === 'lombari' ? '3' : '3 o 4'} serie da ${dose}.`,
    `L'ultimo gradino è ${ultimo}: da lì non c'è un esercizio dopo, si sale solo di dose.`,
  ];
}
