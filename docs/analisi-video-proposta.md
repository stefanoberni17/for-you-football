# Analisi video nell'app: dove la usiamo (proposta da decidere, 13/12/2026)

Prove fatte dall'11 al 13/12 sui video di Ste: swing, clean, rematore con rotazione, piegamenti, burpee e sprint,
esercizi di rapidità, sprint con cambi di direzione, drop jump (anche da 60 cm e i rallentatori del 2024), corsa di Powell.
Il modello che segue il corpo (MediaPipe Pose) gira sul telefono, gratis. Questo documento dice dove applicarlo
e cosa resta da decidere. I punti marcati **Ste** sono decisioni sue.

## Le regole già decise

- ~~Solo video a velocità normale (Ste, 11/12)~~ **Anche il Rallentatore del telefono** (Ste, 13/12: «riusciamo a farlo
  ad alto frame rate?»): dal browser la fotocamera dà 30-60 fotogrammi, i 120-240 solo dal Rallentatore scelto dalla
  galleria. Il ragazzo dice come l'ha girato, i tempi si rimettono al vero e la fisica del volo controlla la scelta.
  Per drop jump, pogo e salti su una gamba; per il salto da fermo e gli atterraggi bastano 60. Da provare sull'iPhone.
- **Registrare dentro l'app (dal browser) dà 30 al secondo nei momenti che contano** (13/12 sera, 4 drop jump di Ste
  sull'iPhone: fotocamera «al massimo 60», tanta luce, risoluzione alta e bassa; il video esce a frequenza variabile,
  30 con tratti a 60, e nel contatto è sempre 30). Contatto 0,23-0,24 s in tutti e quattro, altezza 32-41 cm. Quindi:
  in app per altezza e atterraggi; per i tempi a terra il Rallentatore scelto dalla galleria; un'app nativa solo se i
  test dal video diventano una parte importante (lì il Rallentatore a 240 si registra dall'app).
  L'anteprima della fotocamera è a 60 regolari (Ste): i fotogrammi li perde la registrazione del browser.
- **Il video normale a 120 dell'iPhone (IMG_1822, 13/12 notte) è la ripresa migliore per i tempi a terra**: niente
  rallentamenti da tagliare, i tempi sono quelli veri. Analizzato qui per intero: contatto 0,228 s, volo 0,576 s,
  41 cm, indice 1,79. Nel browser però Safari, riproducendolo, consegna 30-60 fotogrammi (30 con il Risparmio
  energetico, che in più non fa partire i video da soli), e leggere tutti i 120 a passi costa all'iPhone circa 2
  secondi a fotogramma (un quarto d'ora). Stato:
  - lettura veloce a 60 sull'iPhone: contatto 0,247 s, volo 0,571, 40 cm (contatto con 2 centesimi in più);
  - rilettura saltando da un fotogramma all'altro attorno ai salti: sull'iPhone 0,207 / 0,616 / 47 cm e poi, con il
    controllo dei tempi, 0,211 / 0,628 / 48 cm. Confrontando le curve (14/12): Safari mostra alcuni fotogrammi spostati
    di uno o due dicendo il tempo giusto, solo quando si salta; quelli letti riproducendo sono giusti. Tolta;
  - ora il tratto attorno a ogni salto si riproduce di nuovo alla velocità più bassa (0,07) e i fotogrammi nuovi si
    uniscono alla lettura veloce: nel browser simulato 0,236 / 0,572 / 40 cm, come la lettura completa (0,237 / 0,576 /
    41). Sull'iPhone però Safari, anche a un quattordicesimo della velocità, consegna un fotogramma su quattro
    («33 su 129»): resta come ripiego;
  - ora i tratti dei salti si leggono dal file con WebCodecs (mp4box + `VideoDecoder`, tutti i fotogrammi con il loro
    tempo, la rotazione del file applicata): nel browser simulato 125 su 125, uguale alla lettura completa. **Sull'iPhone
    funziona** (14/12, IMG_1822: 130 su 130, contatto 0,238, volo 0,573, 40 cm; Safari passa il video della galleria
    già convertito in H.264, sempre a 120). Il limite di un fotogramma a 60 sul contatto non c'è più.
  - Da non dimenticare: niente Risparmio energetico, pagina aperta durante l'analisi.
- **L'analisi gira sul telefono del ragazzo**: niente costi di AI, niente server. I video **non si conservano**:
  si salvano i numeri e 2-3 fotogrammi segnati.
- **Niente diagnosi.** Si dice «differenza tra destra e sinistra», «ginocchio che va verso l'interno»; mai
  «rischio di infortunio». Con una differenza marcata si consiglia un fisioterapista.
- **I controlli sono gli errori delle schede di Ste.** Ogni esercizio controllato usa le righe «Occhio a» della sua
  scheda, tradotte in una misura. Le soglie le fissa Ste.
- **Ripresa fissa, una persona sola, corpo intero.** Video montati, con sottotitoli o ripresi dalla TV non si analizzano.

## 1. Controllo dell'esecuzione, quando non sei sicuro

**Come funziona.** Su alcuni esercizi il player offre «Controlla con il video». Lo propone da solo quando:
- il ragazzo risponde «Faccio fatica» o «Non riesco» al «Com'è venuto?»;
- l'esercizio è nuovo per lui, o è il primo giorno su un gradino nuovo della scala.

Il risultato entra nel «Com'è venuto?»: un controllo pulito vale «Tutto ok», un errore trovato vale «Faccio fatica».
Quindi la dose, il passo indietro e la seduta dedicata funzionano come oggi, senza regole nuove.

**Esercizi candidati** (gli errori sono quelli delle schede):

| Esercizio | Ripresa | Cosa si controlla | Provato sui video |
|---|---|---|---|
| Kettlebell Swing | Di lato | Squat invece della cerniera d'anca (ginocchio e tibia), corpo disteso in cima | Sì (11/12) |
| Kettlebell Clean | Di lato | Prima le anche poi il braccio, gomito al fianco in rack | Sì (11/12) |
| Rematore con rotazione | Di lato o tre quarti | Rotazione dal busto e non dal bacino, slancio con il busto | Sì (11/12) |
| Squat a corpo libero | Di fronte | Ginocchio verso l'interno, talloni che si alzano | Da provare |
| Pistol e box pistol | Di fronte | Ginocchio verso l'interno, tallone che si alza, discesa controllata | Da provare |
| Bulgaro e affondi | Di fronte | Ginocchio verso l'interno, bacino | Da provare |
| Stacco rumeno su una gamba | Di fronte | Bacino che si apre di lato | Da provare |
| Piegamenti e arciere | Di lato, piedi dentro | Profondità, linea del corpo, braccio d'appoggio dritto | In parte (piedi fuori) |
| Trazioni | Di fronte | Braccia distese in basso, mento sopra, spalle che salgono | Da provare |
| Plank e plank laterale | Di lato o di fronte | Bacino che cade | Da provare |

Fuori: tecnica con il pallone, rolling e fascia, la schiena curva (il modello non vede la colonna).

**Ste:** quali esercizi tenere, e le soglie di ciascuno.

## 2. Sessione di controllo del corpo (squilibri)

Una seduta apposita di 15-20 minuti, tutta con il video, per vedere caviglia, ginocchio, anca e bacino, lato per lato.

**La batteria proposta:**

| Test | Ripresa | Cosa misura | Si aggancia a |
|---|---|---|---|
| Squat a due gambe | Di fronte e di lato | Ginocchia, bacino che si sposta, talloni, profondità | — |
| Squat su una gamba, destro e sinistro | Di fronte | Angolo del ginocchio visto di fronte, bacino che cade, busto che si inclina | Nuova coppia per lato |
| Atterraggio del drop jump | Di fronte | Angolo del ginocchio destro e sinistro nel punto più basso | Nuova coppia per lato |
| Salto su una gamba, destro e sinistro | Di fronte | Altezza dal tempo di volo, differenza in % | Nuova coppia per lato |
| Atterraggio su una gamba (salta e fermati) | Di fronte | Ginocchio verso l'interno, quanto ci mette a stabilizzarsi | Nuova coppia per lato |
| Caviglia al muro (knee to wall) | Di lato | Inclinazione della tibia per lato | Nuova coppia per lato |
| Equilibrio su una gamba a occhi chiusi | Di fronte | Oscillazione misurata, non solo i secondi | `test-fascia-eq-dx/sx` |

**Cosa succede dopo.** Ogni test per lato entra in `COPPIE_LATO` (`lib/trainingSquilibri.ts`): sotto il 10 % di
differenza è normale, 10-15 % lieve, oltre il 15 % marcata. Il planner sa già usarle (fascia, esercizi su una gamba,
serie in più sul lato debole). Da aggiungere: un esercizio di lavoro per ogni cosa trovata.

**La filosofia di Ste (13/12): si parte dal piede.** Un ginocchio che rientra o un'anca che cede spesso non viene dal
gluteo ma dalla fascia, e la fascia si lavora partendo dal piede. Quindi le correzioni partono dal piede: rieducarlo a
lavorare bene. Il gluteo resta un'ipotesi da controllare, non la prima risposta.

**Test per capire se viene dal piede** (proposte da provare):
- **Lo stesso test con e senza «piede attivo».** Squat su una gamba e atterraggio due volte: normale, poi con il piede
  attivo (alluce a terra, arco su). Se l'angolo del ginocchio migliora quando il piede lavora, la causa è lì. Si misura
  con l'analisi video già provata.
- **Caduta dell'arco (navicular drop).** Un puntino di penna sull'osso dell'arco, telefono a terra di lato: altezza del
  puntino seduto e in piedi, una moneta come riferimento per i millimetri. È il test classico dei fisioterapisti.
- **Controllo delle dita:** alluce su con le altre dita giù e viceversa, già nei test fascia (`test-fascia-*`).

**Le correzioni partono dal piede**, con gli esercizi che sono già nel catalogo (pallina sotto il piede, towel curls,
toes up/down, equilibrio con la pallina, percorso fascia). **Ste:** l'elenco esatto per ogni risultato.

**Correzioni durante l'allenamento.** Per chi ha uno squilibrio, sugli esercizi in cui si vede (squat, affondi,
atterraggi) il player mostra la correzione di Ste nella riga sotto il nome, per esempio «piede attivo, alluce a terra».
**Ste:** le frasi.

**Quando si fa.** All'inizio del Corpo, poi ogni 8 settimane insieme al ri-test. Facoltativa al rientro da un dolore
(sempre dopo il via libera del ragazzo, come oggi).

**Quanto è affidabile.** L'angolo del ginocchio negli atterraggi da davanti è la misura usata negli studi (angolo di
proiezione sul piano frontale). Sui video di Ste ha dato lo stesso risultato in tre video diversi: le ginocchia vanno in
fuori e la sinistra si apre di 10-17° più della destra. Il confronto vale tra destra e sinistra dello stesso ragazzo e
nel tempo, più che contro una tabella.

## 3. Corsa: tempi, e poi fluidità

**Tempi (subito).** I test di corsa oggi si cronometrano a mano (errore 0,2-0,3 s). Con il telefono fermo:
- navetta 10 m (`t2-navetta-30`): passaggi contati da soli e tempo di ogni tratto;
- T-sprint (`t2-t-sprint`): tempo totale e parziali tra i cambi di direzione;
- sprint 10 m e 50 m (`vel-sprint-10-m`, `t2-50m`): partenza dal primo movimento, arrivo quando il bacino passa la linea.
  Il ragazzo tocca sul primo fotogramma la linea di partenza e quella di arrivo.

Precisione: circa 0,03 s a 30 fotogrammi, circa 0,017 s a 60. Provato sullo sprint con cambi di direzione (12/12):
i parziali si trovano da soli, servono partenza e arrivo dentro l'inquadratura.

**Fluidità (dopo).** Le regole di Ste:
1. la testa oscilla sopra il piede d'appoggio (misurata su Powell: la testa segue il piede, legame 0,57);
2. il corpo si muove a spirale (spalle e bacino in versi opposti: si misura di lato, non di fronte);
3. meno rigidità e robotica possibile (picchi di velocità per passo, spalle alzate, braccia bloccate, busto fermo);
4. dalle schede: avampiede, ginocchio all'altezza dell'anca, piede flesso sotto il ginocchio, piede a terra sotto il
   corpo, busto inclinato nei primi passi e poi dritto, braccia che spingono.

Prima di metterla nell'app si tara sull'occhio di Ste: 8-10 video di corsa etichettati «fluido» o «rigido», e si tengono
solo le misure che li separano.

## 4. Salto e pliometria

| Test | Misure | Note |
|---|---|---|
| Salto in alto da fermo | Altezza dal tempo di volo, potenza stimata dal peso (formula di Sayers) | Il peso c'è già nel setup |
| Drop jump | Contatto a terra, volo, altezza, **indice di forza reattiva** (altezza / contatto) | Altezza del box scritta dal ragazzo; l'indice solo a 60 fps |
| Salto su una gamba | Altezza per lato e differenza in % | Va anche nella sessione degli squilibri |
| Pogo jump (`t2-ankle-jump`) | Rimbalzi contati da soli, contatto medio, regolarità | La rapidità di caviglia diventa misurata |

L'indice di forza reattiva (RSI in inglese: «Reactive Strength Index») non è la forza relativa (il massimale diviso il
peso, che l'app calcola già nei test di palestra).

Valori misurati su Ste: drop jump da 60 cm, contatto 0,30 s, salto circa 44 cm, indice circa 1,5 (12/12). Il drop jump
del 2024 (rallentatore, rimesso al tempo vero): contatto 0,31 s, salto circa 53 cm, indice circa 1,7.

**Prove del 13/12 sera** (Ste, telefono a terra, 30 fps, `lib/analisiSalti.ts`, un tentativo per video):

| Test | Destra | Sinistra | Differenza |
|---|---|---|---|
| Salto su una gamba (di lato: 1811 dx, 1813 sx; di fronte 1812 sx 27 cm) | 33 cm | 28 cm | 15 % |
| Drop jump su una gamba (1818 dx, 1819 sx) | contatto 0,29 s · 32 cm · indice 1,11 | contatto 0,29 s · 32 cm · indice 1,11 | 0 % |
| Atterraggio su una gamba (1815 dx, 1814 sx) | bacino che oscilla 3,9 % della gamba, fermo dopo 0,29 s | 0,2 %, fermo dopo 0,13 s | destra meno stabile |

Box dei drop jump: 35 cm. Drop jump a due piedi: 1816 contatto 0,20 s, 35 cm, indice 1,79; 1817 contatto 0,19 s, 44 cm, indice 2,35 (controllato a
occhio fotogramma per fotogramma: contatto circa 0,2 s). Salto da fermo a due piedi di fronte (1806): 48 cm.
Con un tentativo per lato un fotogramma (0,033 s) sposta il salto di 3-4 cm: per dire «un lato è più debole» servono 3
salti per lato. L'atterraggio della prova del 12/12 (1793) dava il contrario (sinistra meno stabile): stesso motivo.
Ste (13/12): torna con quello che sente: la destra è più instabile (caviglia, fascia laterale, gluteo) ma è la gamba
con cui salta di solito, quindi da fermo salta di più, forse per coordinazione. Il video dice quanto e da che parte, il
perché lo dice il ragazzo: nella sessione degli squilibri le due cose vanno lette insieme.
Decisione di Ste (13/12): spinta e controllo **si guardano insieme, mai un test da solo**; i controlli si definiscono
bene dopo. Prima versione nella pagina di prova (`letturaLati`): spinge meno → forza e salti su quella gamba; spinge
ma tiene peggio → stabilità di caviglia e anca, atterraggi; tutti e due → prima la stabilità, poi la forza.
I saltelli bassi (pogo, 1808-1809) con il telefono a terra di fronte non si leggono ancora.

**Il movimento nei salti (14/12, Ste: «analizzare il movimento del ginocchio, oscillazione delle braccia per spingere
su, ecc. per dare consigli e utilizzare poi i dati per il coach»).** `lib/movimentoSalti.ts` misura sui salti già trovati
quello che il telefono vede. Per ora solo numeri, nella pagina di prova (card «Il movimento» e «Copia i numeri»):
- **Di lato:** quanto piega il ginocchio all'arrivo, al massimo e allo stacco; l'anca; il busto in avanti; le braccia
  (quanto vanno dietro la spalla, quanto in alto allo stacco, quando passano le spalle salendo: di lato conta solo il
  polso davanti al corpo, perché un braccio teso indietro è alto ma non spinge su); il ginocchio all'atterraggio.
- **Di fronte:** il ginocchio verso l'interno (+) o l'esterno (−) visto di fronte, nel punto più basso del contatto e
  dell'atterraggio, destra e sinistra dalla posizione nell'immagine (MediaPipe a volte scambia le etichette); nei salti
  su una gamba solo la gamba d'appoggio, riconosciuta da sola (il piede alto per tutto il contatto). Le braccia e la
  discesa del bacino si misurano anche di fronte.
- Di tre quarti (spalle/busto tra 0,3 e 0,5) niente angoli: l'avviso dice di mettere il telefono di lato o di fronte.

Sui video di Ste (quasi tutti di fronte; di lato solo 1811 e 1813), controllati sullo scheletro disegnato:

| Video | Cosa esce |
|---|---|
| Drop jump 1822 (120 fps), 1816, 1817 | bacino che scende 0,08-0,09 gambe nel contatto (rimbalzo rigido), polsi sopra le spalle 0,05-0,10" prima dello stacco, ginocchia leggermente verso l'esterno (−2 / −11° nel contatto, −12 / −21° all'atterraggio) |
| Drop jump su una gamba 1818, 1819 | gamba d'appoggio riconosciuta (destra, sinistra); ginocchio −5 / −6° nel contatto |
| Salto da fermo 1806 | il bacino scende 0,23 gambe nel piegamento, braccia sopra le spalle 0,09" prima dello stacco |
| Salto su una gamba di lato 1811 dx, 1813 sx | ginocchio piegato 76° e 91°, busto avanti 52-54°, braccia dietro la spalla 0,62 e 0,51 gambe, davanti sopra le spalle 0,07-0,09" prima dello stacco; all'atterraggio piega 67° e 87° |
| Atterraggio su una gamba 1815 dx, 1814 sx | destra +6° (verso l'interno), sinistra −10°: torna con la destra meno stabile |

Dopo la ricerca del 14/12 (`docs/ricerca-atterraggio-caviglia-2026-12.md`): la rilettura dei salti usa il modello grande
a risoluzione piena, i punti passano dal filtro della biomeccanica (`lib/filtroPose.ts`) e di fronte escono anche il
rapporto ginocchia/caviglie e la variazione dal tocco. Sui video di Ste il rapporto è 1,00-1,18 nel contatto dei drop
jump e 1,26-1,55 all'atterraggio: le ginocchia stanno sopra o fuori dalle caviglie, mai dentro. La caviglia vista di
lato resta la misura più debole: si prova con i bollini (veri o «virtuali», messi sul primo fotogramma e seguiti
dall'app) sui video di Ste girati apposta.

Il salto da fermo 1807 (lontano, poca luce, cammina prima di saltare) dà −38° a destra: con il telefono lontano e
poca luce gli angoli non valgono. I consigli («pieghi troppo», «usa le braccia», «il ginocchio va dentro») aspettano le
soglie: dagli studi e decise da **Ste**. I dati andrebbero al preparatore del Corpo, non al Coach della testa.

**Sicurezza.** La scheda del drop jump dice box da 30 a 50 cm: l'app chiede l'altezza e la tiene dentro un limite per
livello (**Ste**: quale).

## 5. Pacchetti (proposta da decidere)

| | Base | Medio | Pro | Completo |
|---|---|---|---|---|
| Salto, drop jump, pogo, tempi dei test di corsa | Sì | Sì | Sì | Sì |
| Controllo dell'esecuzione quando non sei sicuro | Sì | Sì | Sì | Sì |
| Sessione di controllo del corpo (squilibri) | — | Sì | Sì | Sì |
| Fluidità della corsa | — | — | Sì | Sì |
| Correzione di Ste sui video | — | — | 1 al mese? | 2 al mese? |

Il controllo dell'esecuzione sta in tutti perché serve a fare bene il piano, non è un extra. **Ste** decide.

## 6. Ordine di costruzione e lavoro stimato

1. **Il motore comune** (5-7 giorni): bottone «Registra o carica», schermata con il disegno di dove mettere il
   telefono, controllo dell'inquadratura dopo il video, modello sul telefono, frequenza letta dal file, rallentatore
   riconosciuto. Prima un prototipo di 2-3 ore da aprire sull'iPhone di Ste.
2. **Salto, drop jump, salto su una gamba, pogo** (3-4 giorni).
3. **Tempi dei test di corsa** (5-8 giorni).
4. **Sessione di controllo del corpo** (5-8 giorni, più gli esercizi di lavoro decisi da Ste).
5. **Controllo dell'esecuzione** (circa 2 giorni per esercizio, più le soglie).
6. **Fluidità della corsa**, dopo la taratura con i video etichettati.

## Decisioni di Ste del 13/12

- Si parte dagli **esercizi**: controllo dell'esecuzione e sessione di controllo del corpo, senza esagerare.
- Gli squilibri si leggono con la **filosofia del piede** (sezione 2).
- Tra gli altri strumenti il primo è **battito e variabilità del battito col dito sulla fotocamera, al mattino con il
  check-in**, da provare il prima possibile. Primo passo: una pagina di prova nascosta, aperta sul telefono di Ste dal
  Preview, senza scritture nel database, confrontata con un orologio o una fascia cardio.

## 7. Altri strumenti del telefono (ricerca del 13/12)

Ricerca su studi e documentazione dei browser. Niente è stato ancora provato su un telefono. **[da verificare]** =
da fonti secondarie. Tutti girano sul telefono, costo circa zero.

| # | Strumento | Cosa dà all'app | Prove | Funziona nella web app? | Lavoro |
|---|---|---|---|---|---|
| 1 | **Telefono come goniometro** (appoggiato sulla tibia) | Caviglia al muro in gradi, per lato: entra nella sessione di controllo del corpo | Caviglia: affidabile (ICC 0,84-0,95). Anca: debole nei calciatori (ICC 0,54-0,75), solo come tendenza | Sì. iPhone: un tocco per dare il permesso ai sensori | Piccolo |
| 2 | **Tempi di sprint dal video** | I test di corsa senza fotocellule (vedi sezione 3) | MySprint: r 0,99 contro le fotocellule (con video veloce); a 30 fps errore circa 0,09 s | Sì, di solito a 30 fps | Medio |
| 3 | **Battito e variabilità del battito (HRV) col dito sulla fotocamera** | Un numero di recupero al mattino accanto al check-in, e nella condizione dell'atleta (tetto di carico) | App native validate (HRV4Training: errore circa 4 % contro l'ECG). **In una web app a 30 fps nessuna validazione**: il battito sì, l'HRV va verificato con una fascia cardio | Android sì con la torcia; iPhone torcia arrivata da poco, con bug noti | Medio |
| 4 | **Voce durante la seduta** («3, 2, 1, via», esercizio dopo, recupero) | Il player parla, il ragazzo non guarda lo schermo | Tecnica solida da anni | Sì. Comandi vocali («avanti») no su iPhone. Si può usare la voce di Stef già fatta con ElevenLabs | Piccolo |
| 5 | **Equilibrio con il telefono sul petto** | L'equilibrio a occhi chiusi misurato come oscillazione | Moderato contro la pedana; meno ripetibile, servono più prove | Sì, come il 1 | Piccolo-medio |
| 6 | **Tempo di reazione sullo schermo** | Un gioco di reazione e scelta, da confrontare solo con se stessi sullo stesso telefono | Lo schermo ha 35-140 ms di ritardo: il valore assoluto non vale | Sì | Piccolo |
| 7 | **Contapalleggi dal video** | I test di palleggi contati da soli, condivisibili | Progetti amatoriali, **nessuna precisione pubblicata**: va provato contro il conteggio a mano | Sì (riconoscimento della palla sul telefono) | Medio-grande |
| 8 | **Commento scritto dai numeri** | Il preparatore o il Coach commenta salto, squilibri e HRV nella voce di Ste | Solo numeri, mai video | Sì (Claude, pochi centesimi a commento) | Piccolo |

**Da scartare:** velocità della palla dal video (nessuna validazione, difficile a 30 fps), velocità di sprint dal GPS del
telefono (troppo impreciso), fasce cardio Bluetooth (non funzionano su iPhone nel browser), battito dal viso (troppo
sensibile a luce e movimento), salto dall'accelerometro (il video fa meglio).

**Privacy.** Battito, HRV, gradi di movimento ed equilibrio sono dati sulla salute: li copre il consenso `health_data`
che l'app chiede già. Si salvano solo i numeri.

Fonti principali: Plews 2017 (IJSPP, HRV dalla fotocamera), Romero-Franco 2017 (Eur J Sport Sci, MySprint),
Balsalobre-Fernández 2015 e la meta-analisi PMC10656545 (salto dal tempo di volo), J Foot Ankle Res 2019 (caviglia col
telefono), PMC8623895 (anca nei calciatori), Behav Res Methods 2022 (ritardo degli schermi), WebKit bug 262131 (torcia
su iPhone).

## Cosa serve da Ste

- I video di prova a velocità normale (meglio 60 fps), una persona sola: corsa di fronte (15 m verso il telefono),
  corsa di lato (8-10 m davanti al telefono), squat su una gamba destro e sinistro, salto su una gamba, caviglia al muro.
- 8-10 corse etichettate «fluida» o «rigida» per tarare la fluidità.
- Le scelte marcate **Ste** sopra.
