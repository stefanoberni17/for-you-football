# I test principali (21/12/2026, proposta da scegliere)

Ste, 21/12: «Dovremmo selezionare i test principali che magari gli proponiamo anche in season gestendo bene le cose, poi tutti gli altri andando avanti nelle settimane o quando ha tempo… dovremmo selezionare i principali test da tenere».

Lista scelta il 22/12; niente codice finché non sono chiusi i punti in «Da scegliere».

## Com'è oggi

- **Per partire:** i test scelti dagli obiettivi (`lib/testPerObiettivi.ts`), sempre piegamenti e squat. Quelli che restano li fa negli allenamenti, due per seduta.
- **Ogni 4 settimane (ri-test):** solo la forza, cioè il gradino dopo quello passato. In off season anche i test da campo.
- **Tutto il resto** sta nella pagina Test e in quella dei test dal video. Nessuno glieli propone.

## I test principali (Ste, 21-22/12)

Le 8 della proposta, più quelli aggiunti da Ste il 22/12: «Metterei anche il T test, 20mt, palleggi piede debole, drop jump e cmj. Poi aggiungerei anche passaggi al muro a 2 tocchi senza caduta». Sono 14, si fanno anche in season.

| # | Test | Cosa dice al programma | Dove, quanto | C'è già? |
|---|---|---|---|---|
| 1 | Piegamenti, il massimo | Gradino della spinta | Casa, 3' | Sì |
| 2 | Trazioni, il massimo (se ha la sbarra) | Gradino della tirata | Casa, 3' | Sì |
| 3 | Squat a corpo libero, il massimo | Gradino delle gambe | Casa, 3' | Sì |
| 4 | Ponte, il massimo | Catena posteriore | Casa, 3' | Sì |
| 5 | Equilibrio a occhi chiusi, per lato | Piede, caviglia, destra e sinistra | Casa, 4' | Sì |
| 6 | Salto in lungo da fermo | Esplosività | Campo, 8' | Sì |
| 7 | CMJ, salto in alto da fermo (dal video) | Esplosività verticale | Casa o campo, 5' | Solo nella pagina di prova: da portare nei test dal video, senza livelli finché non scegliamo le soglie |
| 8 | Drop jump (dal video) | Rigidità, ritorno elastico | Casa o campo, 5' | Sì |
| 9 | Accelerazione 10 m (cronometro dal vivo) | Velocità corta | Campo, 10' insieme al 20 m | Sì |
| 10 | 20 m dalla stessa corsa | Velocità fino a 20 m | Nella stessa corsa del 10 m | Misurato ma non salvato come test: da salvare a parte, senza livelli finché non scegliamo le soglie |
| 11 | T-test | Cambi di direzione | Campo, 8' | Sì (T-Sprint) |
| 12 | Palleggi, piede forte | Tecnica | 3' | Sì |
| 13 | Palleggi, piede debole | Tecnica, il lato debole | 3' | Sì |
| 14 | Passaggi al muro a 2 tocchi senza caduta | Controllo e passaggio | Muro, 3' | No: test nuovo, da definire (vedi sotto) |

In tutto circa un'ora: ~16' a casa (1-5) e ~45' in campo, da spezzare in più giorni.

In season la velocità corta (accelerazione, 20 m, T-test) sta tra i principali per tutti, non solo per chi la ha tra gli obiettivi. Vale la regola della partita e il check-in di oggi; 50 m e lanciata restano come adesso.

## Gli altri, andando avanti

Tutti gli altri test: affondi, RDL, plank, superman, wall sit, affondo fermo, muro di prima in 2', tiri e passaggi, ankle stiffness, 50 m, lanciata, 1 e 3 km, navetta, massimali in palestra, pogo, salto e atterraggio su una gamba, caviglia al muro, tenute dal video.

Due strade, anche insieme:

1. **Uno alla volta nelle sedute:** dopo i principali, l'app aggiunge un test nuovo a settimana in una seduta che ha spazio. Sceglie quello della qualità che allena di più e non l'ha ancora misurato. Segue le stesse regole della partita.
2. **«Hai 10 minuti?»:** nella pagina Test e nella Home, nei giorni senza seduta e lontani dalla partita, compare un test nuovo da fare.

Velocità e resistenza lunghe (50 m, lanciata, 1 e 3 km, navetta) restano con le regole di adesso. In season si fanno solo se sono tra gli obiettivi e se sta bene; in off season l'app le propone.

## Da scegliere

1. Il test nuovo al muro: come si conta (quanti di fila o quanti in un tempo), a che distanza, con quali piedi.
2. La velocità corta in season per tutti, anche senza la velocità tra gli obiettivi: va bene?
3. Per gli altri test: uno a settimana nelle sedute, «Hai 10 minuti?», o tutte e due?
4. Le soglie del CMJ e dei 20 m: le cerco negli studi come per gli altri test dal video.

## Fatto il 21/12: la velocità vicino alla partita

Regola di Ste: «non far fare i test velocità il giorno prima o nei 2 giorni dopo partita se ha giocato il ragazzo, al massimo quelli fino a 30 mt va bene prima». La lanciata conta oltre i 30 m.

- Il giorno della partita e quello prima: nessun test di velocità.
- Due giorni prima: solo fino a 30 m (accelerazione 5-10-20 m, T-sprint). Niente 50 m né lanciata.
- Nei 2 giorni dopo: niente, se ha giocato. Lo dice il resoconto; senza resoconto si conta che abbia giocato. Se è «quasi non giocato» si può.

Vale in ogni fase, anche in off season. Si applica alla pagina Test, al cronometro della corsa e alle serie test dentro le sedute.

La regola sta in `velocitaVicinoPartita` in `lib/trainingRitest.ts`, con i test in `tests/velocitaPartita.test.ts`. Prima lo sprint lungo era vietato fino a 3 giorni dopo, senza guardare il resoconto, e la corsa dal video non aveva nessun limite.
