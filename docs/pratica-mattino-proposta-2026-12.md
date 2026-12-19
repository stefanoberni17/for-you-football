# La pratica del mattino: proposta (19/12/2026)

Ste, 17/12: «al mattino, dopo il battito; respiro consapevole per qualche minuto o una pratica diversa per settimana, progressiva». Ste, 19/12: «proponi dopo battito».

Niente codice finché Ste non approva.

## Dove sta

Il rituale del mattino resta uno solo, nell'ordine in cui si fa:

1. **Battito** (facoltativo), con il respiro normale. Già in cima al check-in.
2. **Check-in**, con i voti di ieri come base.
3. **La pratica del mattino**, subito dopo «Salva e continua». Facoltativa, con «Oggi no» che vale fino a domani.

Il battito va prima della pratica: il respiro lento alza la variabilità da solo e le mattine non si confronterebbero più. È già scritto nel consiglio della misura («al mattino, fermo, prima del Reset»).

Oggi dopo il check-in il Reset si propone da solo solo se il giorno del percorso è già fatto, e al mattino quasi non succede mai: la pratica del mattino prende quel posto. Fatta la pratica, il Reset non si ripropone da solo nel resto della giornata (`last_meditation_completed` di oggi), ma resta sempre apribile a mano.

Dal secondo giorno, come il check-in: il primo giorno si comincia dal percorso.

## Quanto dura

**5 minuti, con la scelta di 3.** L'unica prova quotidiana che ha funzionato è di 5 minuti al giorno per un mese (Balban 2023, in `docs/ricerca-metodo-2026-10.md` §8); sotto, le micro-pratiche non sono mai state misurate. Tre minuti restano per i giorni di fretta: meglio tre che saltarla.

## Cosa si fa: la base fissa più lo strumento della settimana

Ogni mattina la stessa base, così diventa un'abitudine: **il respiro 4-6 con gesto e mantra** (il Reset, già noto dal G3). Negli ultimi 1-2 minuti si aggiunge lo strumento della settimana, solo quelli già presentati (regola anticipazioni). I testi esistono già: sono gli esercizi della Palestra e gli strumenti della Cassetta, approvati.

| Settimana | Base | Poi, gli ultimi 1-2 minuti |
|---|---|---|
| W1, G1-G2 | Il conteggio (respiro contato, senza gesto né mantra: il Reset non è ancora completo) | niente |
| W1 dal G3 | Reset 4-6 con gesto e mantra | niente: si costruisce la base |
| W2 | Reset | Observer: un pensiero alla volta, nominalo (passato, futuro, giudizio) e torna al respiro |
| W3 | Reset | Body Check: piedi, stomaco, petto, spalle. Solo notare |
| W4 | Reset | Il Protocollo provato a freddo: immagina un momento della prossima partita, senti, nomina, torna |
| W5 | Reset | Fare spazio (l'esercizio di Accettazione della Palestra) |
| W6 | Reset | Fatto vs Storia su una cosa di ieri: cosa è successo, cosa ti racconti |
| W7 | Reset | L'Anticipo (dal G4): la situazione di oggi che può accenderti, e cosa fai quando sale |
| W8 | Reset | Il Rilascio (dal G4): lo zaino posato |
| W9 | Reset | La routine (dal G2): ripassala una volta, pezzo per pezzo |
| W10 | Reset breve | Tre Reset brevi di fila, come in campo |
| W11 | Reset | Il Protocollo For You (dal G4): leggi il tuo PRIMA |
| W12 | **La sceglie lui** tra quelle fatte | La tua pratica: è la settimana in cui il percorso la chiede |

Nelle settimane dove lo strumento arriva a metà (W7, W8, W11 dal G4, W9 dal G2) i giorni prima si fa solo la base.

Dalla W12 in poi la pratica del mattino resta quella che ha scelto: le abitudini reggono di più se scelte da sé (Singh 2024, stesso §8).

## Come si vede

- Un foglio come il Reset (`Sheet` a schermo intero): titolo «La pratica del mattino», una riga su cosa si fa oggi, 3 o 5 minuti, «Inizia» e «Oggi no».
- Durante: il cerchio del respiro 4-6 del Reset, e all'ultimo o ai due ultimi minuti la riga dello strumento («Ora nota un pensiero e dagli un nome»). Il suono Natura o Focus come nel Reset.
- Alla fine una riga e basta, niente festeggiamenti.

## Cosa conta e dove va

- Vale come un Reset fatto: evento `reset_completed` (con `mattino: true`), così la punta Presenza della Carta la conta già, e `last_meditation_completed`. In più l'evento `pratica_mattino` con la settimana e i minuti, per vedere quanti la fanno.
- Il Coach sa solo se la fa («al mattino fa la sua pratica: 4 mattine su 7»), senza numeri del battito.
- Niente migration: bastano gli eventi.

## Cosa costa

Circa una giornata di codice: un componente nuovo sul modello di `MeditationPopup`, la tabella della settimana in un modulo puro con i test (regola anticipazioni compresa), il passaggio dal check-in. Niente audio nella prima versione: la voce si aggiunge dopo, se serve, con ElevenLabs.

## Da decidere (Ste)

1. **5 minuti con la scelta di 3**: va bene, o 3 di base?
2. **Chi ha solo il Corpo**: oggi ha il check-in e il battito ma non il percorso. Proposta: per lui solo il respiro (Il respiro che spegne o il 4-6), senza gli strumenti. Oppure niente.
3. **I testi della colonna di destra**: li scrivo io dagli esercizi che ci sono e li rivedi, oppure li scrivi tu su Notion.
