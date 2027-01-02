# Revisione delle regole fatta da Ste (30/12/2026 - 1/1/2027)

Fonte: i commenti sulla pagina «Regole allenamento» (database dell'artefatto, collezione `voti`, 152 righe). Niente di quello che segue è nel codice, salvo dove scritto. Stato: [ ] da fare · [?] da decidere insieme · [x] fatto.

Coperti: 13 decisioni su 13, 13 principi su 13, 103 regole dentro su 154 (le altre 51 senza commento = vanno bene così), 7 scale su 8 (squat vuota), 13 test su 47.

## A. Le cose grandi, da decidere insieme (una alla volta)

1. [x] **La fatica attesa** (ok di Ste il 2/1, `lib/faticaAttesa.ts`, test in `tests/faticaAttesa.test.ts`; sul ramo, non online). Il ragazzo non vede il numero.
   - **Principali:** ogni serie pesante porta il voto previsto (`PlanItem.atteso`). «Fanne almeno 4, se ne hai di più segna quante.» Se ne aveva almeno 2 in più del previsto, la serie dopo nella stessa seduta sale: di peso se ne avrebbe fatte 7 o più (massimo +10 %), altrimenti di ripetizioni. Non chiusa o molto più dura: 5 % in meno (kettlebell: stesso peso, una ripetizione in meno). Un punto in più o in meno non cambia niente. Nello scarico e da stanco non si sale.
   - **Contorno con i pesi:** da 8 a 12 ripetizioni, poi peso nuovo e si riparte. Voto fino a 4: sale la volta dopo. 5-7: resta. Da 8 in su, o serie non chiuse: si toglie subito.
   - **Principali e contorno fuori dalla seduta a giri:** basta una seduta molto più facile del previsto per salire (prima due di fila). Palla, fascia, salti: ancora due.
   - **Salti, sprint, esplosivi:** le ripetizioni non salgono.
   - Da fare: «fermo da 3 sedute, si prova a salire anche con il voto un po' alto» sui principali a giri; testi della pagina delle regole, tutti insieme alla fine.
2. [?] **Il programma del mese.** Blocchi costruiti da noi in modo fluido, non codici B1/B2; proporzioni tra le qualità secondo gli obiettivi, tenute nel mese; una sessione per l'obiettivo più i lavori che lo aiutano (velocità: pliometria, forza esplosiva, rapidità, coordinazione); «Tutto, in equilibrio» con percentuali fisse nostre più le carenze del ragazzo. Con 1 o 2 sedute a settimana non si allena tutto. Chi è già molto forte in una cosa: si mantiene e si lavora su quello che manca.
3. [?] **Il cervellone.** Qualcosa sopra ai programmi che vede l'andamento, manda notifiche, fa domande e passa quello che capisce a chi costruisce la settimana. Ste lo vede come il Coach con cui parla il ragazzo.
4. [?] **Sprint: la formula.** Massimo a seduta: oltre 50 m 2-3, 30-40 m 5, 20 m 6, 10 m una decina, ma non tutti insieme: serve una formula sulla distanza totale. Esempio di giovedì: 10 m all'80 %, 20 m all'80 %, 10 m al 90 %, poi 3 × 10, 2 × 20, 2-3 × 30 (solo i più preparati). Mai oltre 15-20 in tutto, preparatori compresi. Il tetto a settimana: cercare gli studi. Le salite tolgono un po' di sprint (rapporto da decidere).
5. [?] **Da dove parte chi si allena a corpo libero con le gambe.** Ste toglie i test di squat, affondi, stacco e ponte a corpo libero, ma oggi le scale delle gambe partono da lì.
6. [?] **Dolore e infortuni.** Omino in 3D da girare e toccare (rosso, arancio, giallo; grigio i passati), collegato alle statistiche. Banner sempre presente finché non lo toglie lui: grave → dopo la visita → può ricominciare leggero → fastidio → sta bene, poi un periodo di rientro. Infortuni passati: zona, quando, muscolo o legamento, quanto grave. **I vecchi infortuni non tolgono lavoro**: restano un'informazione.
7. [?] **Domande nuove al ragazzo.** Quante volte si allena già da solo; lavoro o studio, ore, tipo (ufficio, manuale, in viaggio), da aggiornare ogni tanto; settimane di off season, vacanze, tornei.
8. [?] **Check-in prima della seduta**, solo nei giorni pesanti (forza massima, velocità), più dettagliato di quello del mattino.
9. [?] **Quanto costa** tutto questo per pacchetto, e cosa togliere a Base e Medio.
10. [?] **Claude e le regole.** Dargli le regole prima invece di fargli rifare il piano, e un metodo che riesca sempre a generare la settimana.
11. [?] **Livello, serie e chili**: il livello decide esercizi, serie e recuperi, i chili vengono dalla forza.
12. [?] Seduta del giorno prima della partita, seduta del lunedì per chi non ha giocato, riscaldamento della velocità: da costruire insieme con i video nuovi (pallina da tennis, coordinazione).
13. [?] Fine della scala dei palleggi: Ste non ha capito la domanda, rifarla.

## B. Chiare, si possono fare

**Forza**
- [ ] Squat e stacco liberi, anche nella stessa seduta. Nessuna regola che lo vieti: una lista di esercizi intercambiabili per obiettivo, con i preferiti di Ste, a rotazione.
- [ ] Lo squat non è obbligatorio: alternare. Davanti anche FY Split Squat (un po' più avanzato) e Front Squat (chi ha meno peso).
- [ ] FY Kettlebell Push-Up: gradino tra Archer e One-Arm Push-Up.
- [ ] Via il terzo giro leggero: un'altra massimale, oppure niente e si va alla potenza.
- [ ] Il giro leggero iniziale resta sempre, anche con poco tempo: leggero A, recupero, massimale A, leggero B, recupero, massimale B. Se non può girare, tutte le serie di A e poi B.
- [x] Se la prima massimale era pulita e più facile del previsto, la seconda sale.
- [ ] Sedute divise alto/basso: più serie pesanti sulle gambe (es. squat 3 × 3, FY split squat 3 × 3 per lato).
- [ ] A e B anche nello stesso giorno.
- [x] Una gamba o un braccio: stesse ripetizioni degli altri (3-4 → 6-7). `REPS_PIU_UN_LATO` = 0.
- [ ] Potenza 5-6 ripetizioni alla massima intensità (Swing, Squat Jump con peso, Broad Jump). In stagione 2 esercizi da 2 × 5, meno se ha fatto tanta forza o è stanco. Squat Jump con kettlebell allo stesso livello dello Swing. Via Figure 8.
- [ ] Contorno: più catena posteriore (lombari, estensioni, ponti) e polpacci.
- [ ] Dinamici: almeno tante serie quante forza massima e potenza insieme, da provare con le simulazioni.
- [ ] Seduta leggera: kettlebell e movimenti dinamici.
- [ ] Seduta al minuto per le gambe come quella della parte alta: gradino sopra, Broad Jump, salto da fermo, sprint breve, Drop Jump, Depth Jump.
- [ ] Fermo sulla stessa dose per 3 sedute: si prova a salire, se la fatica generale non è alta.
- [ ] Massimale: un 10 nel test che supera il vecchio lo aggiorna; un 10 sotto il vecchio no (era stanco). Il confronto vero dopo lo scarico, tenendo conto di com'era la volta prima.
- [ ] Settimana dei test: raggruppati, prima quelli dei suoi obiettivi, mai tutti nello stesso giorno o in due giorni di fila.
- [ ] Il massimo dei gradini si aggiorna anche dagli allenamenti.
- [ ] Gradino nuovo: «obiettivo arrivare a N, segna quelle che riesci a fare», meno serie e più recupero, poi si sale.
- [ ] Se il ragazzo non segnala niente, l'esercizio era pulito.

**Scale a corpo libero (quante per passare)**
- [ ] One-Arm Decline Push-Up 10 per lato, poi peso sulla schiena (zaino).
- [ ] Archer Pull-Up 10 (5 + 5), Typewriter 10, Assisted One-Arm 10 per lato.
- [ ] Core: Dragon Flag Negative 10, poi Dragon Flag a ginocchia piegate 8 (nuovo), poi Dragon Flag intera (nuovo).
- [ ] Arch Rocks 20. Assisted ATG Split Squat 10 per lato, prima dell'ATG (nuovo).
- [?] Eccentric Hamstring Bridge: l'esercizio che intende Ste è un altro, forse con il video non ancora montato (2/1). Il gradino resta com'è finché non manda il video.
- [ ] La scala dello stacco a corpo libero è solo contorno.
- [?] Scala squat: nessun commento.

**Partita e settimana**
- [ ] Gambe pesanti anche 3 giorni prima; meglio 3 giorni dopo.
- [ ] Giorno dopo una partita da 10: parte alta lo stesso, 5 % di peso in meno e qualche serie in meno, secondo il check-in di quel mattino.
- [ ] Sprint 2 giorni prima o dopo la partita: fino a 20 m; 30-40 solo se sta benissimo e pochi. Sprint lunghi il giovedì (partita la domenica), il venerdì fino a 30 m. Test di velocità giovedì o venerdì, mai i 50 m.
- [ ] Non ha giocato: il lunedì si sfrutta (sprint, forza, pliometria, eventuale circuito).
- [ ] Resistenza con la partita la domenica: martedì solo lavori lunghi (fartlek), mercoledì tutto, giovedì come mercoledì, venerdì solo fartlek o 4' continui.
- [ ] Due partite a settimana: recupero se ha giocato, tecnica, parte alta non troppo pesante, fascia, mobilità, dinamici leggeri.
- [ ] Una seduta a settimana non è per forza da 40': dipende dal tempo che ha.

**Carico e stanchezza**
- [ ] Squadra: il voto si confronta con i voti che lui dà alle sedute dell'app. Un 8-9 di martedì o mercoledì è normale per chi gioca in alto: conta l'andamento. Se il voto è anomalo e l'allenamento era lo stesso, glielo si dice.
- [ ] Non raddoppiare: se la squadra ha fatto forte la stessa cosa, la nostra è più bassa e le serie in più facoltative.
- [ ] Sprint della squadra: consigliare i nostri prima dell'allenamento; senza informazioni si pensa al peggio.
- [ ] Fatica da 9 in su: meno serie e anche meno peso, con la nota che spiega e il margine per fare di più se se la sente.
- [ ] Prima di aumentare il carico, a inizio settimana: «questa settimana saliamo un po', te la senti?».
- [ ] Chi comincia: 3 sedute con poco volume e qualche esercizio pesante, poi si sale; di più se ne faceva già.
- [ ] Dopo uno stop: 2 settimane −5/10 % di peso e meno serie la prima settimana; 3 settimane circa −20 %; di più 60-70 % del carico o test nuovi, mai dal livello base. Attenzione al calo nei giorni dopo il rientro.
- [ ] «Più leggera»: prima escono gli sprint lunghi, i 10 m possono restare, i salti si alleggeriscono.
- [ ] Testa altrove: allenamento uguale, si tiene solo in considerazione.
- [ ] Calo dopo lo scarico: niente medico come prima cosa; glielo diciamo, può parlarne col Coach, e se continua con qualcuno. Cause: sonno nel lungo periodo, carichi nostri e squadra, stress, malattie, stagione.
- [ ] Chi si affatica presto: anche una seduta in meno o più riposo, non solo meno lavoro.
- [ ] Spiegare bene al ragazzo perché i voti contano.

**Sprint e salti**
- [ ] Salti a seduta: pesanti (drop) 10 al massimo, intermedi 40, leggeri a tempo senza limite.
- [ ] Salti: settimana forte anche ogni settimana; un calciatore parte già abituato, graduale solo chi era fermo.
- [ ] Rapidità: 10-12 scatti da 10 m. Velocità fino a 2 giorni a settimana se fresco in tutti e due.
- [ ] Pliometria leggera prima della velocità.
- [ ] Stanco o gambe dure: niente sprint o versione leggera, chiedendolo con un banner.
- [ ] Portieri: priorità a pliometria, forza, sprint fino a 10-20 m.

**Off season e resistenza**
- [ ] 8 settimane: 2 aerobica, 2 metabolica, 2 resistenza alla velocità, 2 miste. Con meno tempo si toglie: 1 mista, 1 aerobica, 1 resistenza alla velocità, 1 metabolica, 1 mista, 1 resistenza alla velocità, 1 metabolica.
- [ ] Meno di 5 giorni: si toglie il giorno 5, poi il 4, poi il 3.
- [ ] Giorno 5: rapidità sul corto con poco recupero. Aggiungere una seduta di yoga.
- [ ] Corsa continua: 4' di lavoro per tutti, cambiano intensità e serie. Metabolico: fartlek oppure distanze fisse 1:1 (10"-10" sui 40-50 m, 20"-20" sui 100 m), distanza dal test.
- [ ] Test di resistenza: navetta 20-40-60 m per 5 giri (è il Bronco test, 1200 m), al posto di 1 e 3 km.
- [ ] In stagione solo se la chiede, spiegandogli che stanca; con 2 allenamenti di squadra a settimana può entrare tutto.

**Test**
- [ ] Via: squat, affondi, stacco, ponte a corpo libero; uno dei due Ankle Stiffness.
- [ ] Trazioni 2-6-10, ragazze la metà; piegamenti, ragazze la metà; palleggi piede debole 30-60-90; navetta 10 m ragazze 6-8-10.
- [ ] Passaggi al muro di prima: quanti senza farla cadere, 3 tentativi.
- [ ] Salto in lungo: nuovo record da 3 cm (1-2 %), dopo le prove di Ste.
- [ ] Nessun test obbligatorio; fatto da meno di un mese, si rifà quando capita.
- [ ] Ragazze: ricontrollare gli studi per le proporzioni; niente domande sul ciclo per ora.

**Altro**
- [ ] Rolling: i minuti contano, la fatica quasi niente.
- [ ] Durata massima: si taglia solo quello che serve per stare nel tempo.
- [ ] Sedute saltate: si recuperano solo se quel lavoro può andare il giorno dopo.
- [ ] Assaggio del livello sopra: dopo 2 settimane facili; la fascia segue il suo percorso.
- [ ] Una seduta con gli attrezzi di oggi: già fatta il 31/12, da scrivere nella pagina.
