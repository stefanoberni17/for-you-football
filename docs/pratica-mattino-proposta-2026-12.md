# La pratica del mattino (19-21/12/2026)

Ste, 17/12: «al mattino, dopo il battito; respiro consapevole per qualche minuto o una pratica diversa per settimana, progressiva». Ste, 19/12: «proponi dopo battito». Ste, 20/12: «le pratiche le terrei semplici: 1) respiro e tornare con la mente sul respiro appena ti accorgi; 2) respiro e osservare i pensieri e lasciarli andare. Andrei avanti con le settimane ma lo terrei un esercizio abbastanza basilare… sempre 3 o 5 minuti». Ste, 21/12: «nel W3 W4 partiamo con 1 minuto focus respiro poi ascolto del corpo con body scan».

Nel codice dal 21/12: `lib/praticaMattino.ts` (puro, test in `tests/praticaMattino.test.ts`), `components/PraticaMattinoPopup.tsx`, il passaggio in `components/GlobalCheckinWrapper.tsx`.

## Dove sta

Il rituale del mattino, nell'ordine:

1. **Battito** (facoltativo), con il respiro normale, in cima al check-in.
2. **Check-in**, con i voti di ieri come base.
3. **La pratica del mattino**, subito dopo «Salva e continua». Facoltativa: «Oggi no» vale fino a domani.

Si propone solo al mattino (prima delle 13, come il battito), solo a chi fa il percorso della Mente (almeno un giorno fatto), una volta al giorno. Il resto del rituale (Reset, settimana con la squadra) aspetta che si chiuda. Fatta, conta come un Reset: il Reset non si ripropone da solo oggi, ma resta apribile a mano.

## Quanto dura

3 o 5 minuti, li sceglie lui (si ricorda la scelta). Alla fine due suoni e «Ho finito», che compare già dal 60 %.

## Cosa si fa

Il respiro è quello normale, come viene: non il 4-6 del Reset. È lo stesso respiro del battito, e la pratica è tornare, non controllare. Dalla seconda settimana il primo minuto è sempre sul respiro, poi la cosa della settimana (Ste l'ha detto per W3-W4; l'ho tenuto uguale per tutte, da confermare).

| Settimana | La pratica |
|---|---|
| W1 | **Torna al respiro**: respira normale, quando ti accorgi che la testa è andata via torni al respiro |
| W2 | **Guarda i pensieri**: un minuto sul respiro, poi guardi i pensieri che arrivano, li lasci andare e torni |
| W3-W4 | **Respiro e corpo**: un minuto sul respiro, poi l'ascolto del corpo dai piedi alla testa (piedi, gambe, pancia, petto, spalle e braccia, collo e viso, poi tutto il corpo), solo notare |
| W5-W6 | **Lascia stare**: un minuto sul respiro, poi quello che arriva lo lasci com'è |
| W7 | **Torna, senza darti addosso**: un minuto sul respiro, poi torni con calma ogni volta che la testa va via |
| W8 | **Lascia andare**: un minuto sul respiro, poi a ogni espirazione lasci andare un po' di quello che ti porti dietro |
| W9-W11 | **Respira e basta**: solo il respiro, niente da fare |
| W12 | **La sceglie lui** tra quelle fatte (si ricorda la scelta) |

## Come si vede

- Un foglio come il Reset: «La pratica del mattino», il nome della pratica, una riga su cosa si fa, 3 o 5 minuti, «Inizia» e «Oggi no».
- Durante: il tempo che manca e la frase del momento. Le frasi cambiano piano (ogni 30-60 secondi; nell'ascolto del corpo a ogni zona).
- **La voce del telefono** dice le frasi, così si tengono gli occhi chiusi; un suono leggero quando cambiano e due alla fine. Si può spegnere («Senza voce»). La voce vera con ElevenLabs si può fare dopo, se la pratica piace.
- I suoni Natura e Focus come nel Reset.

## Cosa conta e dove va

- Evento `reset_completed` con `mattino: true` (la punta Presenza della Carta la conta già) e `last_meditation_completed` di oggi; in più `pratica_mattino` (settimana, pratica, secondi, durata) e `pratica_mattino_no` per «Oggi no», per vedere quanti la fanno.
- Il Coach sa solo quante mattine su 7 la fa (`mattinoPerCoach`), senza numeri.
- Niente migration.

## Ancora aperto

1. Chi ha solo il Corpo: per ora niente pratica del mattino.
2. Il minuto sul respiro prima della cosa della settimana anche in W2 e W5-W8 (oggi sì).
3. La pratica del giorno della partita: su Notion `Pratica Giorno Partita` è vuota in tutte le settimane.
