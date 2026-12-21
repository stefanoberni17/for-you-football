# I test principali (21/12/2026, proposta da scegliere)

Ste, 21/12: «Dovremmo selezionare i test principali che magari gli proponiamo anche in season gestendo bene le cose, poi tutti gli altri andando avanti nelle settimane o quando ha tempo… dovremmo selezionare i principali test da tenere».

Niente codice finché Ste non sceglie la lista.

## Com'è oggi

- **Per partire:** i test scelti dagli obiettivi (`lib/testPerObiettivi.ts`), sempre piegamenti e squat. Quelli che restano li fa negli allenamenti, due per seduta.
- **Ogni 4 settimane (ri-test):** solo la forza, cioè il gradino dopo quello passato. In off season anche i test da campo.
- **Tutto il resto** sta nella pagina Test e in quella dei test dal video. Nessuno glieli propone.

## La proposta: 8 test principali

Si fanno anche in season: sono corti, a basso rischio e ognuno serve a una cosa che il programma usa davvero.

| # | Test | Cosa dice al programma | Dove, quanto | In season |
|---|---|---|---|---|
| 1 | Piegamenti, il massimo | Gradino della spinta, parte alta | Casa, 3' | Sì |
| 2 | Trazioni, il massimo (se ha la sbarra) | Gradino della tirata | Casa, 3' | Sì |
| 3 | Squat a corpo libero, il massimo | Gradino delle gambe | Casa, 3' | Sì |
| 4 | Ponte, il massimo | Catena posteriore | Casa, 3' | Sì |
| 5 | Equilibrio a occhi chiusi, per lato | Piede, caviglia, destra e sinistra | Casa, 4' | Sì |
| 6 | Salto in lungo da fermo | Esplosività | Campo, 8' | Sì, non a ±1 dalla partita |
| 7 | Accelerazione 10 m (cronometro dal vivo) | Velocità, fino a 30 m | Campo, 10' | Sì, non a −1 e nei 2 giorni dopo se ha giocato |
| 8 | Palleggi, piede forte | Tecnica | Campo o cortile, 3' | Sì |

In season l'accelerazione 10 m prende il posto dei 50 m: si può fare anche a −2 dalla partita.

## Gli altri, andando avanti

Tutti gli altri test: affondi, RDL, plank, superman, wall sit, affondo fermo, piede debole, muro, tiri e passaggi, ankle stiffness, 50 m, lanciata, T-sprint, 1 e 3 km, navetta, massimali in palestra, drop jump, pogo, salto e atterraggio su una gamba, caviglia al muro, tenute dal video.

Due strade, anche insieme:

1. **Uno alla volta nelle sedute:** dopo i principali, l'app aggiunge un test nuovo a settimana in una seduta che ha spazio. Sceglie quello della qualità che allena di più e non l'ha ancora misurato. Segue le stesse regole della partita.
2. **«Hai 10 minuti?»:** nella pagina Test e nella Home, nei giorni senza seduta e lontani dalla partita, compare un test nuovo da fare.

Velocità e resistenza lunghe (50 m, lanciata, 1 e 3 km, navetta) restano con le regole di adesso. In season si fanno solo se sono tra gli obiettivi e se sta bene; in off season l'app le propone.

## Da scegliere

1. Gli 8 test vanno bene, o ne cambi qualcuno?
2. Il piede debole entra tra i principali, insieme al forte?
3. Per gli altri: uno a settimana nelle sedute, «Hai 10 minuti?», o tutte e due?

## Fatto il 21/12: la velocità vicino alla partita

Regola di Ste: «non far fare i test velocità il giorno prima o nei 2 giorni dopo partita se ha giocato il ragazzo, al massimo quelli fino a 30 mt va bene prima». La lanciata conta oltre i 30 m.

- Il giorno della partita e quello prima: nessun test di velocità.
- Due giorni prima: solo fino a 30 m (accelerazione 5-10-20 m, T-sprint). Niente 50 m né lanciata.
- Nei 2 giorni dopo: niente, se ha giocato. Lo dice il resoconto; senza resoconto si conta che abbia giocato. Se è «quasi non giocato» si può.

Vale in ogni fase, anche in off season. Si applica alla pagina Test, al cronometro della corsa e alle serie test dentro le sedute.

La regola sta in `velocitaVicinoPartita` in `lib/trainingRitest.ts`, con i test in `tests/velocitaPartita.test.ts`. Prima lo sprint lungo era vietato fino a 3 giorni dopo, senza guardare il resoconto, e la corsa dal video non aveva nessun limite.
