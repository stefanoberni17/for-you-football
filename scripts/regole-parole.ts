/**
 * Le regole spiegate come a voce (Ste, 29/12: «il linguaggio a volte non è molto comprensibile… più umano»). Una spiegazione per ogni
 * chiave di scripts/documento-regole.mts: frasi intere, un ragazzo con un nome e un esempio vero. Il testo corto e i numeri precisi
 * restano sotto, in «I numeri precisi» (scripts/regole-dettagli.ts). Se cambia una regola si cambia anche qui.
 */
export const PAROLE: Record<string, string> = {
  // ─── 1. I principi ───
  'il-programma-si-adatta-alla-persona':
    'Due ragazzi con lo stesso livello non reggono per forza lo stesso lavoro. Immagina Marco e Luca: tutti e due fanno 80 kg di squat, stesse serie. Marco chiude tutto e sta bene: la volta dopo trova 82,5 kg. Le serie restano quelle, cresce il peso. Luca invece dopo due settimane fa meno ripetizioni del solito e si sente a terra: per lui quel lavoro è troppo. Gli togliamo un esercizio meno importante, lo squat resta, e quando si riprende torna a salire anche lui di peso.\n\nOggi l\'app fa già la prima parte: sale su ogni esercizio in base a come è andato. Capire quanto lavoro regge ognuno è costruito, ma va ancora collegato.',
  'si-cerca-sempre-di-salire':
    'Il programma prova sempre a far crescere il ragazzo, e crescere vuol dire più peso o un esercizio più difficile. Se Marco fa lo squat con 80 kg e gli viene facile, la volta dopo ne trova 82,5. Se è a corpo libero, dai piegamenti normali passa a quelli arciere. Le ripetizioni in più servono solo per arrivare al passo dopo. Le serie restano quelle: farne una in più non è l\'obiettivo. Un allenamento in più si aggiunge solo se Marco dice di avere quel giorno.',
  'tre-settimane-di-spinta-una-di-scarico':
    'Per tre settimane si spinge e un po\' di stanchezza è normale: vuol dire che si sta lavorando. La quarta è più leggera, perché è lì che il corpo recupera e diventa più forte. Se un ragazzo arriva alla quarta settimana ancora fresco, la settimana leggera si salta. Se invece è cotto già alla terza, si anticipa.\n\nCon la nuova seduta di forza il giro diventa: due settimane di spinta, una leggera, una con i test.',
  'mai-lo-stesso-lavoro-pesante-due-giorni-di-fila':
    'Se lunedì Marco fa i salti, martedì non fa altri salti: le gambe non hanno avuto il tempo di riprendersi. Martedì può fare forza per le gambe, che è un lavoro diverso. Ma mercoledì le gambe si fermano, e si passa alla parte alta o alla palla. Quindi al massimo due giorni duri di gambe di seguito, e mai uguali.',
  'le-cose-che-chiedono-freschezza-vanno-per-prime':
    'Uno sprint fatto da stanchi non ti rende più veloce: ti abitua a correre piano. Per questo sprint e salti stanno all\'inizio della seduta, poi viene la forza, e la resistenza alla fine. Lo stesso vale nella settimana: il giorno degli sprint va meglio dopo un giorno di riposo o leggero.\n\nL\'ordine dentro la seduta nell\'app c\'è già. Quello nella settimana per ora solo in parte.',
  'priorita-alla-catena-posteriore':
    'La catena posteriore è tutto quello che sta dietro: glutei, dietro della coscia, schiena bassa. È quello che ti spinge avanti quando corri, e di solito si allena poco. Quindi in ogni seduta di forza c\'è almeno un esercizio per il dietro, anche leggero. Per esempio: Marco fa squat, panca e trazioni, e in fondo un ponte su una gamba.',
  'tanti-esercizi-dinamici':
    'Gli esercizi dinamici sono quelli in cui ti muovi in modo ampio e fluido, senza peso o con poco: affondi camminando, ponti, stacchi su una gamba. Servono a muoversi bene, non solo a essere forti. La mia idea è che siano circa un terzo del lavoro: se in una settimana Marco fa 45 serie, 15 sono così. Il «terzo» l\'ho messo io: se per te è troppo o troppo poco, dimmelo.',
  'una-seduta-corta-toglie-esercizi-non-qualita':
    'Se Marco ha solo 30 minuti invece di 60, non fa tutto di fretta. Fa meno esercizi, ma quelli importanti li fa bene: stesso peso, stesse ripetizioni, stesso recupero. Escono prima le cose meno importanti, come gli addominali di fine seduta o un secondo esercizio di spinta. Lo squat resta.',
  'mai-promesse-e-mai-diagnosi':
    'Al ragazzo non diciamo mai «questo esercizio previene gli infortuni», perché non possiamo garantirlo e perché legalmente un\'app che promette cure è un\'altra cosa. Diciamo che sono esercizi complementari. Se ha male, l\'app riduce o ferma il lavoro e gli consiglia di farsi vedere da un fisioterapista o da un medico.',

  // ─── 2. Come nasce la settimana ───
  'claude-propone-le-regole-decidono':
    'Ci sono due teste al lavoro. Claude fa il preparatore: guarda il ragazzo e dice «lunedì gambe, mercoledì parte alta, venerdì qualcosa di corto». Poi arrivano le nostre regole, che controllano tutto e mettono serie, ripetizioni e chili. Se Claude mette le gambe pesanti il giorno prima della partita, le regole lo fermano e lui deve rifare. Così la fantasia è sua, ma i limiti sono i nostri.',
  'il-primo-obiettivo-e-il-filo':
    'Quando Marco sceglie gli obiettivi, il primo conta più degli altri. Se mette «gambe» per primo e si allena tre volte, le gambe ci sono in due di quei tre giorni, e nei primi della settimana. Così se poi salta il venerdì, il lavoro che gli interessava di più l\'ha già fatto.',
  'tutto-in-equilibrio':
    'È la scelta per chi non ha un obiettivo preciso e vuole un po\' di tutto. L\'app guarda cosa ha fatto meno nell\'ultimo mese e parte da lì. Se Luca ha fatto quattro settimane di parte alta e zero di tecnica, questa settimana trova la tecnica.',
  'il-mese-riequilibra':
    'Una settimana non basta per fare tutto, quindi l\'app ragiona sul mese. Se Marco vuole gambe, parte alta e tecnica, e la tecnica è rimasta indietro, questa settimana la tecnica passa davanti. Se invece una cosa gliela mettiamo per tre settimane e lui la salta sempre, non insistiamo: gli chiediamo «vuoi davvero allenarla?».',
  'cosa-non-sta-nello-stesso-giorno':
    'Certe cose insieme si rovinano a vicenda. Se corri a lungo e poi fai sprint, gli sprint vengono lenti. Se fai forza pesante e poi resistenza, la forza rende meno. Quindi vanno in giorni diversi. Forza pesante e poi due o tre salti invece va benissimo, perché le gambe sono già accese.',
  'le-sedute-saltate':
    'Se Marco salta la seduta di martedì può ancora farla mercoledì. Se passano due giorni, è saltata e si va avanti. Quelle importanti (forza, salti, corsa) tornano la settimana dopo. Quelle leggere, come fascia o tecnica, no: non ha senso rincorrerle.',
  'quello-che-ha-fatto-resta':
    'Se lunedì Marco ha fatto le gambe e mercoledì decide di rifare la settimana, il lunedì resta lì. L\'app sa che le gambe le ha già fatte e costruisce il resto di conseguenza. Può rifare la settimana sei volte, poi basta: se no uno passa il tempo a cambiare piano invece di allenarsi.',
  'se-claude-non-passa':
    'Ogni tanto Claude propone una settimana che non rispetta le regole, anche dopo tre tentativi. In quel caso teniamo i giorni che andavano bene e gli altri li costruisce il programma. Se resta fuori qualcosa lo diciamo al ragazzo in modo chiaro, per esempio «questa settimana la velocità c\'è una volta sola, di più non ci stava». Nessuno riceve un piano uguale per tutti.',

  // ─── 3. In stagione ───
  'il-giorno-dopo-la-partita-parte-alta-pesante':
    'Domenica Marco gioca, lunedì le gambe sono cotte ma braccia, petto e schiena no. Allora lunedì è il giorno giusto per panca e trazioni, anche pesanti. Per le gambe solo movimenti leggeri senza peso, giusto per scioglierle. In più i dolori forti alle gambe di solito arrivano martedì, quindi lunedì si allena ancora bene.',
  'le-gambe-pesanti-quando-sono-pronte':
    'Con la partita la domenica, il giorno migliore per le gambe pesanti è mercoledì: abbastanza lontano da quella passata e da quella che viene. Ma se mercoledì mattina Marco si sveglia con le gambe dure, si sposta a giovedì. Giovedì però la partita è vicina, quindi fa una serie pesante sola e poi basta.',
  'due-giorni-prima-seduta-corta':
    'Il venerdì, con la partita la domenica, non si costruisce più niente: si arriva bene. Quindi venti minuti: un po\' di parte alta, qualche sprint corto, due o tre salti fatti bene. Marco deve uscire dicendo «ne avrei fatte ancora».',
  'alto-e-basso-divisi-o-tutto-insieme':
    'Dipende da quante volte si allena con l\'app. Se Marco ha due o tre giorni, un giorno fa la parte alta e un altro le gambe, così ogni zona ha tempo di riposare. Se ha un giorno solo, fa tutto il corpo insieme: un esercizio per le gambe, uno per spingere, uno per tirare. Fatti bene, senza esagerare.',
  'quante-gambe-il-giorno-dopo':
    'Quanto far lavorare le gambe il lunedì dipende da quanto ha giocato la domenica. Se Marco ha fatto novanta minuti, invece di tre serie di affondi ne fa una. Se è entrato per mezz\'ora, ne fa due. Se non ci dice niente, facciamo finta che abbia giocato tutta, così non sbagliamo per eccesso.',
  'se-non-e-entrato':
    'Luca è rimasto in panchina, o è entrato gli ultimi quindici minuti senza stancarsi. Per il suo corpo è come se non avesse giocato, quindi lunedì si allena normale, gambe comprese. Contano tutte e due le cose, minuti e fatica: quindici minuti fatti a mille non sono la stessa cosa.',
  'partita-da-10-su-10':
    'Ci sono partite che ti svuotano. Se Marco dice «dieci su dieci», il giorno dopo niente allenamento vero: una corsetta lenta, il rullo, un po\' di yoga. Il giorno dopo ancora ricomincia, ma con meno serie del solito.',
  'velocita-lunga-dopo-la-partita':
    'Correre 40 o 50 metri a tutta tira molto il dietro della coscia. Se Marco ha giocato domenica, quegli sprint lunghi non li fa prima di giovedì. Quelli corti, fino a 30 metri, li può fare già da martedì.',
  'resistenza-a-meta-settimana':
    'La resistenza stanca a lungo, quindi va lontana dalla partita da tutte e due le parti. Con la partita la domenica il giorno migliore è mercoledì. Se in una settimana un giorno buono non c\'è, si salta e pazienza: non la mettiamo a forza dove fa danni.',
  'il-giorno-prima':
    'Il giorno prima della partita non si allena niente: ci si accende. C\'è il tuo blocco pre partita da venti minuti, con poche cose brevi. Chi vuole può toccare un po\' la palla, senza fare cinquanta tiri.',

  // ─── 4. Off season ───
  'prima-il-volume-poi-la-qualita':
    'Quando non c\'è la squadra c\'è tempo per costruire. All\'inizio si fa tanto e non troppo forte: corse più lunghe, serie con più ripetizioni. Più ci si avvicina al ritiro, più i lavori diventano corti e veloci: meno corsa, più forza, più sprint. È come fare prima le fondamenta e poi la casa. Oggi l\'app non lo fa: ogni settimana di off season è uguale alle altre.',
  'l-ordine-della-resistenza':
    'La resistenza si costruisce a gradini. Prima correre a ritmo medio per qualche minuto. Poi alternare forte e piano, per esempio trenta secondi e trenta. Alla fine correre quasi a tutta per venti o trenta secondi, più volte. Se Marco parte subito dall\'ultima cosa si distrugge e non migliora.',
  'se-le-settimane-sono-poche-si-taglia-la-fine':
    'Se Marco ha otto settimane prima del ritiro fa tutti e tre i gradini della resistenza. Se ne ha quattro, fa bene i primi due e lascia perdere l\'ultimo, quello più duro. Meglio una base solida che un po\' di tutto fatto male: il lavoro duro tanto lo farà con la squadra.',
  'chi-ha-meno-di-5-giorni':
    'La settimana ideale di off season ha cinque giorni, ma non tutti li hanno. Con quattro togliamo il giorno di corsa leggera. Con tre teniamo i giorni più importanti e ci infiliamo dentro la parte alta. In ogni caso resta quello che il ragazzo ha scelto come primo obiettivo.',

  // ─── 5. Seduta di forza ───
  'il-riscaldamento':
    'Cinque o otto minuti prima di caricare. Un po\' di movimento per anche, caviglie e spalle, poi due posizioni tenute ferme per mezzo minuto, tipo il Copenhagen e la sedia al muro. Servono ad accendere i muscoli, non a stancarli. Quando avrai i video, ci mettiamo anche gli esercizi con la pallina da tennis.',
  '2-o-3-esercizi-core-a-giri':
    'I «core» sono i due o tre esercizi importanti della giornata: per esempio squat, panca e trazioni. Marco non fa tutte le serie di squat di fila. Fa una serie di squat, riposa un minuto e mezzo, una di panca, riposa, una di trazioni, e ricomincia. Così mentre spinge con le braccia le gambe si riposano, e in meno tempo ogni serie viene meglio.',
  'primo-giro':
    'Prima una serie facile per prendere confidenza, poi subito quella pesante. Se oggi Marco deve fare 70 kg di squat, prima ne fa 45 per cinque volte, poi 70 per tre o quattro. Non facciamo tante serie a salire, perché arriverebbe alla più importante già stanco.',
  'secondo-giro-la-seconda-massimale':
    'Si rifà la serie pesante. Se la prima è venuta pulita e Marco ne avrebbe fatta ancora una, tiene lo stesso peso. Se era proprio al limite, o l\'ultima è uscita storta, toglie qualche chilo: da 70 passa a 66 o 67.',
  'terzo-giro':
    'L\'ultimo giro è più leggero: un po\' meno peso e una ripetizione in più. Se prima erano 70 kg, adesso sono 63 o 65. Serve a mettere ancora un po\' di lavoro fatto bene. Se c\'è poco tempo o la partita è vicina è la prima cosa che togliamo.',
  'poi-la-potenza':
    'Dopo la forza si passa ai movimenti veloci, come lo swing con il kettlebell o un lancio con la palla medica. La forza ti dice quanto spingi, questa ti insegna a spingere in fretta, che è quello che serve in campo. Il peso è più basso, conta la velocità. Quando il gesto rallenta, la serie è finita.',
  'in-fondo-il-contorno-della-forza':
    'A fine seduta due o tre esercizi piccoli per le zone che gli esercizi grandi lasciano indietro: qualcosa per il dietro della coscia o la schiena bassa, qualcosa per i polpacci, qualcosa per l\'addome. Non deve essere un\'altra seduta: Marco deve finire e poterne fare ancora.',
  'la-seduta-di-forza-con-meno-tempo':
    'La seduta completa dura un\'ora. Se Marco ha 45 minuti togliamo il giro leggero e un esercizio piccolo in fondo. Se ne ha 30, restano gli esercizi importanti e uno veloce. Il peso e le ripetizioni non cambiano mai: fa meno cose, non le fa peggio.',
  'quattro-modi-sullo-stesso-esercizio':
    'Lo stesso squat può allenare quattro cose diverse, dipende da come lo fai. Se Marco al massimo solleva 100 kg: con 87 kg per quattro volte lavora sulla forza, con 70 per dieci fa crescere il muscolo, con 55 lento e pulito impara il gesto, con 45 più veloce che può allena l\'esplosività. Nell\'app, sotto il nome dell\'esercizio, c\'è scritto quale delle quattro sta facendo.',
  'il-giro-di-4-settimane':
    'È il ritmo del mese. Settimana 1 e 2 si spinge, con le serie pesanti e un po\' di volume. La 3 si alleggerisce: tecnica, cose esplosive e una serie pesante ma comoda, per non perdere forza. La 4 si fanno i test, freschi e con poco altro. Da lì l\'app sa quanto è diventato forte e rifà i pesi.\n\nNon ritestiamo tutto ogni mese: un mese squat, panca e trazioni, il mese dopo stacco, spinta in alto e rematore. In quattro settimane su un esercizio si migliora poco, e il test non riuscirebbe a vederlo.',
  'seduta-a-e-seduta-b':
    'Abbiamo due sedute diverse. Nella A ci sono squat, panca e trazioni. Nella B stacco, spinta sopra la testa e rematore. Squat e stacco sono i due che stancano di più, e così non capitano mai lo stesso giorno. Chi si allena due volte fa una A e una B. Chi si allena una volta sola le alterna una settimana ciascuna.',
  'la-seduta-leggera':
    'È il giorno in cui ti muovi senza spingere: affondi, ponti, rematori leggeri, un po\' di addome. Dura mezz\'ora e serve a fare lavoro senza arrivare stanchi al giorno pesante. Se Marco finisce e dice che era duro, abbiamo messo troppo: la volta dopo si toglie.',
  'la-seduta-corta-al-minuto':
    'Ogni volta che scatta il minuto fai una cosa sola, una o due volte, al massimo delle tue possibilità, poi riposi finché non scatta quello dopo. Per esempio: minuto uno due salti in lungo, minuto due due trazioni, minuto tre uno sprint di quindici metri. In venti minuti fai tante cose forti senza mai stancarti davvero.',
  'il-copenhagen-ha-il-suo-test':
    'Il Copenhagen è l\'esercizio per l\'interno coscia: è duro, e non tutti partono dallo stesso punto. Quindi si prova: trenta secondi per lato con il ginocchio appoggiato. Se Marco li tiene puliti passa alla versione più difficile, con la gamba tesa. Altrimenti resta lì e costruisce.',

  // ─── 6. Core ───
  'uno-per-zona':
    'Per ogni zona del corpo c\'è un esercizio principale, il più pesante che il ragazzo riesce a fare bene con quello che ha. In palestra per le gambe è lo squat con il bilanciere. A casa con due manubri è lo squat su una gamba. Senza niente è il pistol. Resta lo stesso per qualche settimana: se lo cambi ogni volta non capisci mai se sei migliorato.',
  'se-il-peso-non-basta':
    'A casa spesso i pesi sono leggeri. Se Marco con i suoi manubri fa dodici ripetizioni facili, non arriviamo a venti: quella non è più forza. Prima lo facciamo lavorare con un braccio o una gamba alla volta. Se è ancora facile, scende in tre o cinque secondi. Con lo stesso manubrio diventa di nuovo dura.',
  'per-tirare-serve-la-sbarra':
    'Per la schiena niente sostituisce le trazioni. A chi non ha la sbarra lo diciamo chiaro: compratela, o trovane una al parco. Nel frattempo facciamo rematori con quello che c\'è, e gli diciamo la verità: aiuta, ma la forza non cresce allo stesso modo.',
  'dietro-senza-bilanciere':
    'Chi non ha il bilanciere per il dietro della coscia ha un esercizio ottimo: sdraiato, tallone su un rialzo, alza il bacino con una gamba sola. Si può tenere fermo o fare su e giù. Quando ne fa dieci pulite si mette un peso sul bacino. È anche il movimento che somiglia di più alla spinta della corsa.',
  'il-nordic-e-un-core':
    'Il Nordic è quello in cui ti lasci scendere in avanti da in ginocchio, frenando con il dietro della coscia. È durissimo, quindi va fatto all\'inizio, da fresco, non in fondo quando sei stanco. E mai negli ultimi tre giorni prima della partita, perché lascia le gambe indolenzite.',

  // ─── 7. Potenza ───
  'prima-il-kettlebell':
    'Per i movimenti veloci il primo attrezzo è il kettlebell. Se non c\'è, la palla medica, con lanci e colpi a terra. Le alzate veloci con il bilanciere solo per chi le sa già fare: sono difficili, e impararle da soli non ha senso. Chi non ha niente salta: anche quella è potenza.',
  'la-scala-del-kettlebell':
    'Si parte per tutti dallo swing, anche se uno è forte, perché lì conta il gesto. Poi si passa a movimenti più difficili, con una mano, con la rotazione, fino al salto con il peso. Marco sale quando l\'esercizio gli viene pulito due volte di fila. Se non gli viene, torna indietro di uno.',
  'lo-swing-e-la-base':
    'Lo swing sembra semplice e invece è quello che insegna tutto: spingere con le anche, non con le braccia. Per questo c\'è sempre. Il peso di partenza dipende da quanto pesa il ragazzo: chi pesa 60 kg parte da 12, chi ne pesa 70 da 16.',
  'quanta-potenza':
    'Poca e fatta bene. In stagione un esercizio, tre serie da cinque. Fuori stagione due esercizi. Appena Marco sente che il movimento rallenta si ferma, anche se mancava una ripetizione: da lì in poi allenerebbe la fatica, non la velocità.',
  'lo-squat-jump-con-il-peso-conta-tra-i-salti-intensi':
    'Saltare tenendo un kettlebell carica molto le gambe quando atterri. Quindi lo trattiamo come gli altri salti forti: non negli ultimi due giorni prima della partita e non il giorno dopo. Il peso resta leggero, perché l\'obiettivo è saltare alto.',
  'gli-altri-kettlebell-sono-contorno':
    'Non tutti gli esercizi con il kettlebell servono a diventare esplosivi. Quelli dove lo passi intorno alle gambe, o lo tieni sopra la testa mentre ti pieghi, sono utili per addome, spalle e mobilità. Stanno in fondo alla seduta, senza cercare il peso massimo.',
  'in-futuro-la-velocita-delle-ripetizioni':
    'Un\'idea per dopo. Se Marco fa 80 kg di squat e ci mette un secondo a salire, e un mese dopo con gli stessi 80 kg ci mette sette decimi, è diventato più forte anche senza aggiungere peso. Si potrebbe misurare con il telefono, come facciamo già per i salti. Per ora è solo un appunto.',

  // ─── 8. Da freschi ───
  'sprint-solo-da-freschi':
    'Lo sprint è la prima cosa dopo il riscaldamento. E il giorno prima non ci devono essere gambe pesanti o salti forti. Se Marco fa le gambe mercoledì, gli sprint li fa venerdì, non giovedì. Correre veloce con le gambe pesanti non ti rende più veloce.',
  'se-e-stanco-o-ha-le-gambe-dure-niente-sprint':
    'Se Marco si sveglia con le gambe dure o ha dormito quattro ore, quel giorno niente sprint. Si spostano al giorno dopo, se c\'è spazio prima della partita, altrimenti si saltano. Il resto dell\'allenamento lo può fare.',

  // ─── 9. Test e chili ───
  'un-test-per-ogni-core-che-usa':
    'Per sapere che peso dare a Marco dobbiamo sapere quanto è forte. Ma non gli facciamo provare il massimo assoluto. Sale di peso fino a una serie da tre o cinque ripetizioni pulite, e da quella l\'app calcola il suo massimo. Se fa 70 kg per cinque volte, il massimo è circa 79. A corpo libero invece vale l\'esercizio più difficile che gli viene bene.',
  'i-test-dentro-le-prime-sedute':
    'Non serve una giornata solo di test. Nelle prime due sedute la serie pesante diventa il test: in una squat, panca e trazioni, nell\'altra stacco, spinta in alto e rematore. Dopo due allenamenti sappiamo già da dove partire. Se Marco i suoi numeri li sa, li scrive e basta.',
  'decide-il-test-non-l-eta':
    'Prima l\'app diceva: hai meno di 18 anni, non superi il 60 % del tuo massimo. Ma un ragazzo di 17 anni che si allena bene da due anni è più pronto di uno di 25 che non ha mai toccato un bilanciere. Adesso conta quello che dimostra nel test. Chi il test non l\'ha fatto lavora con pesi medi e sale piano.',
  'il-massimale-si-aggiorna-dalle-sedute':
    'Non aspettiamo il test per accorgerci che uno è migliorato. Se nel test Marco faceva 100 kg di squat, e oggi ne fa 92,5 per tre volte dicendo che ne aveva ancora due, l\'app capisce che adesso vale circa 104. Dalla seduta dopo gli propone pesi più alti. Se invece un giorno va male non succede niente: per abbassare il numero servono due giornate dure di fila sotto.',
  'il-peso-proposto':
    'Marco non deve fare conti. L\'app sa quanto vale e sa quante ripetizioni deve fare, quindi gli scrive il peso. Se il suo massimo è 100 kg, per quattro ripetizioni gli propone 85, per otto gliene propone 70. Se lui ne mette di più o di meno va bene: l\'app impara da quello che ha usato davvero.',
  'a-corpo-libero-cambiano-ripetizioni-ed-esercizio':
    'Senza pesi non puoi aggiungere chili, quindi si aggiungono ripetizioni o si passa a un esercizio più difficile. Il caso tuo: facevi al massimo 7 piegamenti declinati a un braccio. Se in seduta ne fai 5 e te ne restano ancora, l\'app capisce che ora ne vali 8 e la volta dopo te ne propone 6. Per il volume usi la versione più facile, con più ripetizioni.',
  'quando-partono-le-massimali':
    'Le serie pesanti non sono per tutti dal primo giorno, e si decide esercizio per esercizio. Se Marco è forte in panca ma non ha mai fatto lo stacco, in panca carica subito e nello stacco fa tre serie medie per imparare. Dopo qualche settimana, se gli viene bene, comincia a caricare anche lì.',
  'il-primo-peso':
    'Quando di un ragazzo non sappiamo niente, partiamo da quanto pesa. Per uno squat con il kettlebell, chi pesa 60 kg parte da 12, chi ne pesa 70 da 16. È volutamente basso: ci mette due allenamenti a salire, mentre partire troppo pesanti insegna a farlo male.',
  'se-non-ha-quel-peso':
    'L\'app chiede 16 kg per dieci volte, ma Marco a casa ha solo 12. Tocca «Non hai questo peso?», scrive 12 e l\'app gli dice di farne tredici: il lavoro totale è lo stesso. Se invece ha solo un 20, gli dice quante ne può reggere. Se sono troppo poche gli consiglia quello più leggero.',

  // ─── 10. Quanto si allena ───
  'sedute-fisiche-a-settimana':
    'In stagione, con la squadra e la partita, tre allenamenti fisici nostri sono il massimo. Fuori stagione si arriva a sei. Durante la preparazione con la squadra uno solo, perché lì li distruggono già. Fascia, tecnica e recupero non contano in questi numeri: se ne possono aggiungere due.',
  'durata-massima':
    'Il ragazzo dice quanto tempo ha e noi ci stiamo dentro. Se ha un\'ora e la seduta più la tecnica fanno 65 minuti, esce la tecnica. Se ha 45 minuti entra la versione breve. Il rullo iniziale è facoltativo, quindi lo scriviamo a parte: «45 minuti, più 9 se hai tempo».',
  'giornate-per-qualita-a-settimana':
    'Anche se a uno piace solo correre veloce, non può fare sprint cinque volte a settimana. Ogni cosa ha il suo massimo: la velocità una volta, i salti due, le gambe tre. Se Marco sceglie solo «velocità» e si allena quattro volte, gli altri giorni fa le cose che lo aiutano a essere veloce: salti, gambe, un po\' di rapidità.',
  'si-sale-una-seduta-alla-volta':
    'Se Marco nelle ultime settimane ha fatto due allenamenti di gambe, la prossima può farne tre, non cinque. Se ne ha chiesti di più, il quarto glielo mettiamo come facoltativo. E se la settimana prima ha votato tutto otto o nove, resta dov\'è: non è il momento di aggiungere.',
  'tetto-di-carico':
    'È il freno generale. Ogni allenamento ha un peso: quanto dura per quanto è stato duro. Li sommiamo, e la settimana nuova non può superare di oltre il 30 % quella media dell\'ultimo mese. Per le gambe contiamo anche la squadra: se lì ne hanno fatte tante, con noi ne resta meno. Il 30 % è un numero di buon senso, gli studi non sono d\'accordo tra loro.',
  'chi-comincia':
    'Chi è appena arrivato non ha un passato da confrontare, quindi facciamo quello che chiede: se dice quattro giorni, ne trova quattro. Però parte da esercizi base e pesi leggeri. Dalla seconda settimana valgono le regole normali.',
  'dopo-uno-stop':
    'Marco è stato fermo due settimane per gli esami. Quando torna trova la sua settimana di sempre, ma solo le prime due sedute sono da fare. Le altre sono facoltative: se sta bene le fa, altrimenti nessun problema. Attenzione: i pesi e le serie non li abbassiamo ancora. Se secondo te al rientro vanno abbassati, scrivimelo.',

  // ─── 11. Come sale ogni esercizio ───
  'contano-le-ripetizioni-fatte':
    'L\'app dice otto, Marco ne fa dieci senza fatica. La volta dopo non ha senso ripartire da otto, si riparte da dieci. Lo stesso vale per i chili: se il piano dice 20 e lui usa 40, la volta dopo trova 40.',
  'il-passo-in-piu':
    'Per aumentare aspettiamo due volte facili di fila, perché una sola può essere una giornata buona. Poi si sale di poco. Con i pesi salgono i chili: da 40 a 41, o il kettlebell dopo. A corpo libero sale una ripetizione, finché non arriva al numero che sblocca l\'esercizio più difficile. È quello l\'obiettivo, non fare sempre più ripetizioni.',
  'fermo-sulla-stessa-dose':
    'C\'è chi non dice mai «facile», nemmeno quando lo è. Così rischiava di restare fermo per mesi. Adesso, se per tre volte di fila Marco fa tutto e dice «giusto», saliamo lo stesso di un passo. Se poi è troppo ce lo dirà il voto dopo.',
  'quando-la-dose-scende':
    'Se Marco non riesce a finire almeno metà delle serie, la volta dopo gli chiediamo un po\' meno. Se invece finisce tutto ma arriva morto non scendiamo subito: una volta può capitare. Se succede due volte di fila, allora sì, un passo indietro.',
  'il-massimo-e-il-minimo':
    'La tua seduta dice 10 ripetizioni. Da solo il programma può salire fino a 13, poi si ferma, perché oltre conviene cambiare esercizio. Ma se un giorno Marco ne fa 16 davvero, si riparte da 16. E anche nei periodi brutti non si scende sotto 7. Nei salti e negli sprint restiamo più stretti, perché lì ogni ripetizione è un colpo per le gambe.',
  'a-corpo-libero-si-cambia-esercizio':
    'Quando i piegamenti normali diventano facili non ne facciamo cinquanta: si passa a una versione più dura. Se Marco arriva a 20 puliti, la volta dopo trova i piegamenti arciere, partendo con meno ripetizioni. E cambiano anche serie e recupero: meno serie e più riposo, perché è un esercizio più pesante.',
  'gia-in-settimana':
    'Se lunedì un esercizio era davvero facilissimo, non aspettiamo la settimana dopo. Marco lunedì fa otto ripetizioni e vota tre in tutte le serie: giovedì lo stesso esercizio è già da nove. Succede solo quando tutto era leggero, anche la seduta intera.',
  'prima-pulito-poi-pesante':
    'A fine esercizio chiediamo «com\'è venuto?». Se Marco dice «non riesco», anche se non era stanco, togliamo peso: da 40 kg a 34. Prima lo deve fare bene, poi si torna a caricare. E per risalire servono due volte pulite.',
  'se-ancora-non-viene':
    'Se anche con meno peso l\'esercizio viene male, cambiamo strada. Nella seduta di forza Marco fa la versione più facile. Quella difficile la prova a parte, con tre ripetizioni al minuto e tanto riposo, dove può pensare solo a farla bene. Quando gli viene pulita due volte torna nella seduta di forza.',
  'destro-e-sinistro':
    'Quasi tutti hanno un lato più forte, e fino al 10 % di differenza è normale. Se Marco salta 190 con la destra e 165 con la sinistra la differenza è più grande, e allora lavoriamo di più sul lato debole: soprattutto con gli esercizi di fascia su una gamba, più una serie in più in un esercizio.',
  'seduta-lasciata-a-meta':
    'Se Marco fa due esercizi su sei e poi smette, quella seduta non conta come fatta. Altrimenti l\'app penserebbe che è pronto per la versione più difficile quando non ha finito nemmeno quella. I due esercizi che ha fatto però valgono, e da lì si aggiornano.',

  // ─── 12. Come sta ───
  'il-suo-solito':
    'Il 5 di uno non è il 5 di un altro. Luca vota sempre 5 e sta benissimo. Marco vota sempre 8: se oggi dice 5, qualcosa è successo. Quindi non guardiamo il numero in sé, guardiamo quanto è lontano dal suo normale. E i lunedì dopo la partita li confrontiamo con gli altri lunedì dopo la partita, perché lì è normale stare peggio.',
  'un-giorno-storto':
    'Una giornata no capita a tutti, e non cambia il programma. Se Marco si sveglia con le gambe pesanti dopo quattro ore di sonno e oggi ha le gambe, l\'app glielo dice: «Ti propongo di alleggerirla». Poi decide lui. I giorni dopo restano come sono.',
  'cosa-vuol-dire-piu-leggera':
    'Più leggera non vuol dire togliere una serie a tutto. Gli esercizi importanti restano, con meno serie. Escono le cose che chiedono freschezza, come sprint e salti, e quelle meno importanti. Se Marco doveva fare quattro serie di panca ne fa tre, con lo stesso peso.',
  'quando-l-app-chiede-della-stanchezza':
    'Non vogliamo assillarlo con le domande. L\'app chiede come sta solo quando c\'è un motivo: due mattine di fila molto sotto il suo normale, quasi tutta la settimana un po\' giù, oppure gli esercizi importanti che peggiorano. E comunque mai più di una volta a settimana.',
  'che-tipo-di-stanchezza-e':
    '«Sono stanco» può voler dire cose diverse. Avere i muscoli indolenziti perché ti sei allenato va bene. Sentirsi svuotati in tutto il corpo è un\'altra cosa. Quindi glielo chiediamo, e gli chiediamo anche se è cambiato qualcosa: dorme poco, la squadra ha spinto di più, la scuola, un malanno.',
  'muscoli-affaticati-e-meno-forza-in-spinta':
    'Se siamo nelle settimane in cui si spinge e Marco dice «ho i muscoli stanchi», è quello che ci aspettiamo. Non togliamo niente e glielo spieghiamo: «È normale, stai lavorando. Tra poco arriva la settimana leggera». Se invece lo dice durante la settimana leggera, allora lo guardiamo con più attenzione.',
  'la-spossatezza-la-confermano-gli-esercizi':
    'A volte ti senti a terra e poi, quando cominci, spingi benissimo. Quindi Marco comincia normale. Dopo il primo esercizio importante l\'app guarda com\'è andata: se di solito fa 60 kg per cinque volte e oggi fatica molto di più, gli propone di alleggerire il resto. Se va come sempre, era solo una sensazione e si continua.',
  'quando-la-stanchezza-e-vera':
    'La prendiamo sul serio quando la dicono due esercizi importanti nella stessa seduta, non uno solo. Se Marco peggiora sia nello squat sia nella panca, è stanco davvero: le altre sedute pesanti della settimana partono già più leggere. Se peggiora solo in uno, aspettiamo la prossima.',
  'ogni-lunedi-due-domande-insieme':
    'Ogni lunedì ci chiediamo due cose: sta migliorando? È più stanco del solito? Metterle insieme è quello che conta. Se migliora ed è un po\' stanco va bene, si va avanti. Se è fermo ma fresco, forse si è abituato: cambiamo esercizio. Se peggiora ed è sempre più stanco, la settimana leggera arriva prima.',
  'dopo-lo-scarico-deve-tornare-al-suo-solito':
    'La settimana leggera serve a recuperare. Se dopo quella Marco è ancora a terra, non ricominciamo a spingere come se niente fosse: torniamo all\'ultimo lavoro che reggeva bene. Se passano altre due settimane e non cambia, gli consigliamo di parlarne con un medico, senza spaventarlo.',
  'chi-si-dice-sempre-stanco-ma-spinge':
    'C\'è chi si lamenta sempre e poi in allenamento va come un treno. Non gli togliamo lavoro per quello: è il suo modo di dare i voti. E c\'è chi dice sempre «tutto bene» mentre i numeri calano. In tutti e due i casi crediamo più a quello che fa che a quello che dice.',
  'la-causa-in-quest-ordine':
    'Quando uno è stanco davvero cerchiamo il perché, e partiamo dalla cosa più comune: quanto dorme. Poi la squadra, che magari ha aumentato. Poi noi, che magari abbiamo messo troppo. Poi la testa: esami, pensieri. A seconda della risposta cambia quello che facciamo. Se dorme cinque ore a notte togliere una serie non risolve.',
  'il-battito-del-mattino':
    'Il battito misurato con il telefono dà un\'idea di quanto uno ha recuperato, ma un giorno solo non dice niente: basta una cena tardi. Guardiamo la media della settimana, e solo per confermare una stanchezza che si vede già da altre parti. Chi non lo misura non perde niente. Per ora il piano non lo usa.',
  'testa-altrove':
    'Se Marco scrive che oggi la testa è a 3 su 10, non è il giorno per provare un peso nuovo o un esercizio difficile. Meglio cose che conosce, fatte tranquille. Funziona però solo se la settimana si costruisce quel giorno: se era già pronta, oggi non cambia da sola.',
  'com-e-lo-scarico':
    'Nella settimana leggera non si usano pesi leggeri: si fanno meno serie. Se Marco faceva cinque serie con 80 kg ne fa tre, sempre con 80. Così il corpo recupera ma non si dimentica cosa vuol dire caricare. Via anche le cose che lasciano le gambe dure, come il Nordic e le salite.',

  // ─── 13. Quanto regge ───
  'la-settimana-piu-piena-retta-bene':
    'Per ogni ragazzo vogliamo sapere quanto lavoro regge. Se Marco si allena sempre con le stesse serie e continua a salire di peso, quel lavoro va bene per lui. Se invece in una settimana più piena comincia a calare, abbiamo trovato il suo limite, e l\'app se lo ricorda. Gambe e parte alta si guardano separate, perché uno può reggere tanto in una e poco nell\'altra.',
  'quando-si-aggiunge-lavoro':
    'Se Marco sta bene non gli diamo una serie in più: gli diamo più peso, o l\'esercizio più difficile. Passare da 10 a 11 serie non cambia niente, passare da 80 a 85 kg sì. Se è fermo da un po\' e non è stanco cambiamo esercizio, non aggiungiamo roba. Il lavoro totale cresce solo se è lui a darci più tempo o un giorno in più.',
  'se-dorme-poco-il-lavoro-non-sale':
    'I muscoli crescono mentre dormi. Se Marco dorme sei ore a notte e gli esercizi vanno bene, il peso può salire lo stesso, ma non gli mettiamo un allenamento in più. E glielo diciamo: «Stai salendo, ma dormi poco. Prova ad andare a letto un po\' prima».',
  'quando-cala-e-si-stanca-troppo':
    'Se Marco comincia a calare ed è sempre più stanco, torniamo al lavoro che faceva quando stava bene: qualche serie in meno, partendo dalle cose meno importanti. Da lì riparte e cresce di peso. L\'app si ricorda dove si è fermato, e per qualche mese non lo riporta a quel punto.',
  'chi-si-affatica-presto':
    'C\'è chi con tanto lavoro va a fondo. Se a Marco succede due volte, il problema non è lui: gli stiamo dando troppo. Gli togliamo un po\' di serie, partendo dalle cose meno importanti, e lo facciamo crescere sul peso. Meno roba ma più pesante. A lui non diciamo «sei uno che si stanca»: cambia solo il programma.',

  // ─── 14. Squadra ───
  'la-squadra-pesa-nel-carico':
    'L\'allenamento con la squadra stanca tanto quanto il nostro, quindi lo contiamo. Dopo l\'allenamento Marco ci dice quanto è stato duro e quanto è durato. Se non ce lo dice facciamo una stima. Conta solo per gambe e corsa: correre in campo non stanca le braccia.',
  'differenza-tra-previsto-e-vero':
    'Marco di solito vota 6 l\'allenamento del martedì. Se questa volta dice 9 non facciamo finta di niente: nella nostra seduta dopo alcune serie diventano facoltative, e le fa solo se se la sente. Se invece dice 3, può aggiungerne una. È una proposta, non un obbligo.',
  'fatica-da-9-in-su-o-un-fastidio':
    'Se con la squadra è stato un massacro, o gli è venuto un fastidio, nei due giorni dopo le nostre sedute sono più corte: quattro serie diventano tre, con lo stesso peso. E se preferisce può fare lo yoga di recupero.',
  'due-giorni-duri-di-fila-con-la-squadra':
    'Martedì 9 e mercoledì 9: due mazzate di fila. Nella nostra seduta dopo Marco trova meno ripetizioni, otto invece di dieci, e le serie sono facoltative. Vale anche al contrario: due giorni leggeri di fila, può fare qualcosa in più.',
  'gli-sprint-della-squadra':
    'Se il mister fa già fare sprint e scatti, noi ne mettiamo la metà. Altrimenti Marco farebbe il doppio della velocità senza saperlo. L\'app però lo sa solo se lui lo scrive, nel setup o quando racconta com\'è andato l\'allenamento.',
  'non-si-raddoppia':
    'Se martedì la squadra ha fatto resistenza forte, mercoledì noi non facciamo resistenza: facciamo parte alta, o qualcosa di breve. Non è un divieto di allenarsi, è non rifare la stessa cosa due volte. Se però quella è proprio la cosa che lui vuole migliorare, si può.',

  // ─── 15. Dolore ───
  'da-1-a-3-su-10':
    'Un fastidio leggero al ginocchio: Marco si allena, ma tutto quello che coinvolge le gambe ha meno serie e meno peso, e niente sprint o salti. La parte alta resta uguale. Va avanti così finché non ci dice che è passato.',
  'da-4-a-6':
    'Qui il dolore è vero. Tutto quello che tocca quella zona si ferma, il resto si può fare. Se Marco ha male dietro la coscia: niente corsa, niente salti, niente palla, ma la parte alta sì. E gli consigliamo di farsi vedere. Quando ci dice che sta bene si riparte piano.',
  'da-7-a-10':
    'Dolore forte: ci fermiamo del tutto e gli diciamo di andare da un medico o da un fisioterapista. Poi si riparte a passi, e ogni passo lo decide lui: prima le altre parti del corpo, poi la zona che faceva male. Se il dolore era 9 o 10 c\'è un passo in più, con la zona usata solo in modo leggero.',
  'il-ritorno':
    'Tornare da un dolore non è riaccendere un interruttore. Se Marco faceva quattro serie con 40 kg, la prima settimana ne fa tre con 28, poi tre con 34, poi torna normale. Ogni settimana gli chiediamo «sei pronto a tornare come prima?». Sprint e salti forti aspettano un po\' di più.',
  'vecchi-infortuni':
    'Se uno ha una caviglia o un ginocchio che gli ha dato problemi lo scrive nel setup, e su quella zona l\'app carica sempre un po\' meno. Ho un dubbio però: se Marco oggi sta benissimo resta ridotto per sempre, finché non si ricorda di toglierlo. Dimmi se per te va bene.',
  'schiena-e-altro':
    'La schiena lavora quasi in tutto, quindi se fa male la schiena riduciamo tutto. Se invece Marco scrive «altro» l\'app non sa dove ha male e non può togliere niente: gli dice solo di saltare quello che gli dà fastidio. Potremmo aggiungere altre zone, come collo o polso, se ti serve.',

  // ─── 16. Velocità ───
  'riscaldamento-sempre-uguale':
    'Prima degli sprint il riscaldamento è sempre quello: quattro minuti di corsetta, un po\' di mobilità, poi sei allunghi in cui la velocità sale piano piano. Così la prima corsa a tutta non è mai a freddo. Se una seduta non ce l\'ha, l\'app lo aggiunge da sola.',
  'sprint-a-seduta':
    'Sei o otto sprint veri, con tutto il recupero che serve. Più sono lunghi, meno ne fai: da 60 metri al massimo due, da 30 fino a sei. Quelli cortissimi, dieci o quindici metri, stancano meno e li contiamo a parte. Se in una delle tue sedute ce ne sono di più, l\'app toglie quelli in eccesso.',
  'sprint-a-settimana':
    'In stagione al massimo dodici sprint in tutta la settimana, fuori stagione venti. Sembrano pochi, ma sono fatti a tutta, e poi ci sono quelli con la squadra e in partita. Quelli sotto i 15 metri non li contiamo.',
  'rapidita':
    'È un giorno in più con pochi scatti brevi dentro una seduta di salti: tre o quattro, mai più di 30 metri. Non è un allenamento di velocità, è un richiamo. Serve a Marco per restare svelto senza stancarsi.',
  'salite-in-stagione':
    'Le salite sono ottime ma caricano tanto, quindi in stagione le usiamo ogni tanto: una volta al mese, corte, con molto recupero. Se una tua seduta ha salite da 50 metri, in stagione diventano da 30.',

  // ─── 17. Salti ───
  'si-parte-da-base':
    'Quando salti il problema non è salire, è atterrare. Tendini e muscoli hanno bisogno di qualche settimana per abituarsi. Quindi quattro settimane di salti semplici per tutti, due per chi nei test è già bravo. Poi prima li rendiamo più difficili, e solo dopo ne facciamo di più.',
  'una-settimana-forte-una-di-richiamo':
    'I salti difficili non si fanno tutte le settimane. Una sì, e quella dopo si torna a salti più semplici, per dare respiro ai tendini. Se Marco dice che quella forte è stata troppo, le settimane di respiro diventano due.',
  'quanti-salti-a-seduta':
    'Contiamo quante volte atterri. Chi comincia non supera i 100 salti in una seduta, chi è bravo 120, i PRO 140. Vale anche per le tue sedute: una ne aveva 170 e l\'app ne toglie un po\' dal fondo. Dopo un certo numero non salti più alto, ti stanchi e basta.',

  // ─── 18. Resistenza ───
  'in-stagione-solo-se-la-chiede':
    'Durante la stagione la resistenza la fanno già la squadra e la partita. Quindi noi non la mettiamo, a meno che Marco non la scelga apposta. In quel caso gliene diamo una a settimana e lo avvisiamo che si sta caricando di più.',
  'sempre-a-serie':
    'Niente corse di quaranta minuti tutte uguali. In campo si corre, si recupera e si riparte, quindi ci alleniamo così: per esempio tre volte cinque minuti, con due di recupero. Dentro i cinque minuti si cambia: ritmo che varia, esercizi con la palla, trenta secondi forte e trenta piano.',
  'prima-il-ritmo-poi-le-serie':
    'Se tre serie sono facili, la prima cosa che chiediamo a Marco è di correre più forte, non di correre di più. Se anche così è facile, allora aggiungiamo la quarta. Se è stata troppo dura ne togliamo una.',
  'resistenza-alla-velocita':
    'È quella che brucia: venti o trenta secondi quasi a tutta, poco recupero, più volte. Allena a ripetere gli sprint quando sei stanco. È molto pesante, quindi si fa solo fuori stagione, e in tutto otto o dodici ripetizioni, non di più.',
  'senza-il-campo':
    'Non serve un campo per correre. Chi non ce l\'ha fa le stesse serie su strada o al parco, con gli stessi minuti. Restano fuori solo le parti con la palla e i circuiti.',

  // ─── 19. Tecnica ───
  'quanto-di-ogni-cosa-nel-mese':
    'In un mese la tecnica deve toccare un po\' di tutto: metà tra palleggi e passaggi, il resto diviso tra freestyle, visione, dribbling e tiri. Marco non deve pensarci: l\'app guarda cosa ha fatto meno e gli propone quello. Se in due settimane non ha mai tirato, prima o poi arrivano i tiri.',
  'un-tema-per-seduta':
    'Una seduta di tecnica lavora su una cosa sola, così migliori davvero in quella. Se c\'è più tempo se ne possono mettere due che stanno bene insieme, tipo passaggi e dribbling. Si chiude spesso con un po\' di freestyle, che è la parte divertente.',
  'la-seduta-di-tiri':
    'Non si comincia tirando. Prima passaggi e stop, poi un po\' di dribbling, poi dieci tiri per piede alla traversa per scaldare la gamba, e alla fine i tiri veri. Si parte da venti e si aumenta piano, perché tirare forte stanca le gambe più di quanto sembri.',
  'gli-esercizi-difficili-tornano':
    'Se un esercizio con la palla a Marco non è riuscito, non lo lasciamo lì. La volta dopo lo ritrova in fondo alla seduta e riprova. Se dopo tre volte non viene ancora, gli consigliamo una versione più facile: vuol dire che manca un pezzo prima.',
  'si-ricomincia-da-capo':
    'Arrivato in fondo alla scala dei palleggi si riparte dall\'inizio, con una serie in più. Le basi non finiscono mai, anche per chi è bravo. Ho un dubbio: per uno già forte ripartire proprio dal primo esercizio può essere noioso. Se vuoi lo facciamo ripartire dal suo livello.',

  // ─── 20. Fascia ───
  'rolling-prima-della-seduta':
    'Passare il rullo sulle gambe prima di allenarsi aiuta a sentirsi più sciolti. È facoltativo: chi ha poco tempo lo salta con un tocco. Se la seduta è corta c\'è la versione da nove minuti, se è lunga quella completa. Non promettiamo che faccia recuperare prima, perché non è dimostrato.',
  'il-percorso-della-fascia':
    'È un percorso di esercizi per piedi, caviglie e gambe, nei giorni leggeri. Ogni tappa dura due settimane, poi si passa a quella dopo. Finito il giro si ricomincia con una serie in più. Le tenute più dure invece le contiamo come allenamento di gambe, perché quello sono.',
  'le-zone-tese':
    'Dopo il rullo chiediamo a Marco dove ha sentito tirare. Una volta non vuol dire niente. Se per tre volte dice «polpacci», il preparatore lo sa e sceglie gli esercizi di conseguenza. Se dice che gli dà proprio fastidio, gli consigliamo di farlo vedere.',
  'yoga':
    'Ci sono due yoga diversi. Quello di recupero è lungo e rilassante: va bene dopo una partita dura, mai prima, perché ti toglie reattività. Quello di rinforzo è un allenamento vero, e va fatto lontano dalla partita.',

  // ─── 21. Livello e sedute ───
  'il-livello-viene-dai-test-qualita-per-qualita':
    'Uno non è «bravo» o «scarso» in tutto. Marco può essere fortissimo nei salti e indietro nella resistenza. Quindi ogni cosa ha il suo livello, preso dai test di quella cosa. Chi i test non li ha fatti parte dal livello base. Il livello decide quali sedute gli diamo, non quanti chili solleva.',
  'quando-passa-al-codice-dopo':
    'Le tue sedute hanno un ordine: B1, B2, B3 e così via. Marco passa alla successiva quando per due volte di fila la trova facile. Se è giusta, o impegnativa, la rifà. Torna indietro solo se non riesce a finirla, o se è troppo dura due volte di fila. Non salta mai un passaggio.',
  'l-assaggio-del-livello-sopra':
    'Marco ha finito tutte le sedute base e gli vengono facili. Prima di farlo salire di livello gli facciamo assaggiare la prima seduta avanzata, con meno serie. Se per due settimane va bene la fa intera. Per andare ancora più su deve rifare i test.',
  'portiere':
    'Le sedute che hai fatto per i portieri le vedono solo i portieri. Per loro sono le preferite, ma possono fare anche tutte le altre.',

  // ─── 22. Test ───
  'i-test-principali':
    'Sono tredici, scelti per avere un quadro completo: forza, equilibrio, palla, salti, velocità. Si rifanno una volta al mese. Tutti insieme sarebbero quasi un\'ora, quindi si spezzano: un po\' dentro gli allenamenti, un po\' quando l\'app chiede «Hai 10 minuti?». Quelli per cui non ha gli attrezzi non glieli mostriamo.',
  'dentro-le-sedute':
    'I test si nascondono nell\'allenamento. Se Marco oggi ha i piegamenti ed è ora di ritestarli, invece delle solite serie ne fa una al massimo. Fatto, senza una giornata apposta. Mai vicino alla partita, e mai se l\'ha fatto da meno di un mese.',
  'in-stagione':
    'Durante la stagione ripetiamo in automatico solo i test di forza, perché si fanno in un attimo dentro la seduta. Velocità e resistenza stancano troppo per farle con la partita alle porte. La tecnica non ha bisogno di test: si vede già dalle sedute se sta migliorando.',
  'velocita-vicino-alla-partita':
    'Un test di velocità lo fai a tutta, quindi va trattato come uno sprint vero. Se Marco ha giocato domenica, prima di mercoledì niente. Se gioca la domenica dopo, il venerdì può fare solo quelli corti e il sabato nessuno.',
  'resistenza-e-sprint-lunghi-in-stagione':
    'Correre un chilometro a tutta in piena stagione è pesante. Lo permettiamo solo se tutto è a posto: è un suo obiettivo, si allena poco con la squadra, sta bene e la partita è lontana. Se manca una di queste cose il test resta chiuso, e l\'app gli scrive il perché.',
  'nuovo-record-solo-se-e-vero':
    'Se misuri due volte lo stesso salto, due numeri uguali non li ottieni mai. Quindi se Marco fa 200 e poi 205 non gli diciamo «record»: potrebbe essere solo il metro. Glielo diciamo quando il miglioramento è più grande dell\'errore. Così quando legge «nuovo record» sa che è vero. Sul salto in lungo forse siamo troppo severi, dimmi tu.',
  'solo-con-se-stesso':
    'Niente classifiche. Marco vede quanto ha fatto oggi, quanto faceva prima e quanto gli manca al livello dopo. Con gli altri non si confronta mai. Chi è indietro smette quando vede che è ultimo, e a noi interessa che continui.',

  // ─── 23. Ragazze ───
  'test-con-le-loro-soglie':
    'Se Giulia fa 18 piegamenti è brava, e per un ragazzo il numero corrispondente è 30. Usare la stessa tabella sarebbe sbagliato: le diremmo che è scarsa quando non lo è. Le differenze vengono dagli studi. Dove differenza non c\'è, come nella tecnica o nell\'equilibrio, le soglie sono le stesse.',
  'pesi':
    'A parità di peso corporeo una ragazza parte un po\' più leggera, soprattutto con le braccia. Se un ragazzo di 60 kg parte da 10 kg in un esercizio di spinta, Giulia parte da 6. Conta solo per il primo peso. Poi sale da quello che solleva, come tutti.',
  'ragazze-il-resto-e-uguale':
    'Per il resto non cambia niente: stessi giorni, stesse regole, stesse progressioni. Il ciclo oggi non lo consideriamo. Gli studi non dicono la stessa cosa per tutte, e il check-in del mattino racconta già come sta. Se vuoi si può aggiungere una domanda facoltativa.',
};
