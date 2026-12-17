# La prova del Fisico con 4-5 ragazzi (dicembre 2026)

Ste, 17/12: «per il fisico appena finite le ultime cose inizio a farlo provare a breve a 4-5 ragazzi». Quattro settimane, sull'app web aggiunta alla schermata Home. Gli store vengono dopo, se la prova va bene.

## Prima di partire (Ste)

1. **Età.** La registrazione oggi accetta solo dai 18 anni (`MIN_AGE`). Se tra i ragazzi c'è un minorenne, la soglia si abbassa su Vercel con `NEXT_PUBLIC_MIN_AGE` (mai sotto 14) e serve un nuovo deploy. Per un minorenne c'è anche il consenso dei genitori (`/genitori`).
2. **Come si registrano.** Con il link beta `https://for-you-football.vercel.app/register?beta=<CODICE>`: entrano gratis (`is_beta_free`), senza carta. Il codice deve stare in `BETA_INVITE_CODES` su Vercel.
3. **Il Corpo acceso.** Dopo la registrazione si accende a mano con `profiles.training_access = true` (vale come Pro, senza tetti). Lo faccio io sul database quando Ste mi dà le email.
4. **Il Mente.** Con il link beta hanno anche il Mente. Se Ste vuole far provare solo il Corpo, non cambia niente: il Mente resta lì, non obbliga a niente.

## Il primo giorno (il ragazzo)

1. Apre il link sul telefono, si registra, aggiunge l'app alla schermata Home (Safari: Condividi → Aggiungi alla schermata Home; Android: menu → Installa app). Così arrivano le notifiche.
2. Corpo → Setup: peso, attrezzatura, i pesi più pesanti che ha, la fase della stagione, i giorni con la squadra e la partita, gli obiettivi, eventuali infortuni.
3. I test: una delle tre strade (li so già, li faccio adesso, negli allenamenti).
4. La settimana con la squadra quando la chiede, poi la prima seduta.

## Ogni settimana

- Le sedute con il player, con il voto alla fine.
- Il resoconto dopo squadra e partita quando l'app lo chiede.
- Il check-in del mattino e, se vuole, il battito.
- Almeno un test dal video nelle quattro settimane, per vedere se funziona sul suo telefono.

## Cosa chiedere ai ragazzi (alla fine della settimana 1 e della 4)

- Le sedute erano giuste per tempo e fatica? Cosa ha saltato e perché?
- Cosa non ha capito (un esercizio, una schermata, un numero)?
- Il battito e i test dal video hanno funzionato? Che telefono ha?
- Le notifiche arrivano?
- Cosa toglierebbe, cosa aggiungerebbe.

## Cosa guardo io dai dati (settimana 1, 2 e 4)

Solo letture sul database, nessuna scrittura:
- sedute pianificate, fatte, saltate, spostate per ragazzo;
- voti delle sedute e giudizi per blocco: se sale, scende o resta dove deve;
- log per serie: ripetizioni fatte contro previste, «Com'è venuto?»;
- piani rifiutati, riparati o costruiti dalle regole (i motivi in `plan.violazioni` e `plan.rinunce`);
- resoconti dopo squadra e partita, check-in e battito;
- test fatti e da dove (scheda, sedute, video).

Alla fine scrivo un riassunto con quello che non ha funzionato e le soglie da tarare. Serve anche per scongelare il Campo: la regola è tre atleti con quattro settimane di log.
