# App e sistemi esistenti che analizzano salti, atterraggi e arto inferiore da video (stato dicembre 2026)

Note di ricerca (14/12/2026). Numeri e citazioni in originale. Dove un'app della lista non ha fonti verificate in questa sessione, è nei "Gaps" e non nei risultati.

## 1. My Jump 2 / My Jump Lab (Balsalobre-Fernández): come misura volo e contatto, RSI del drop jump, funzioni AI, numeri di validazione

### Takeaway
My Jump Lab misura ancora il drop jump con la **selezione manuale dei fotogrammi** (primo fotogramma con entrambi i piedi in aria = stacco, primo fotogramma con almeno un piede a terra = contatto) su video a **240 fps**, ripreso dal davanti a filo del pavimento; contro la pedana ha ICC 0,99 su altezza e tempo di contatto. Gli studi del salto con "AI" esistono (2024) ma lo studio del drop jump del 2026 usa ancora la marcatura manuale. Sono numeri forti, ma vengono quasi tutti dal laboratorio dello sviluppatore o da campioni piccoli.

### Cited Findings
- **My Jump Lab, drop jump (Balsalobre-Fernández, Sensors 2026, 26(10):3068):** l'app "ispeziona manualmente i fotogrammi di stacco e di atterraggio"; stacco = "primo fotogramma in cui entrambi i piedi sono in aria", contatto = primo fotogramma con almeno un piede a terra. Ripresa a **240 fps, 1920×1080**, iPhone 17 Pro Max su treppiede, **piano frontale**, telefono **a 0,2 m dal pavimento e a 1,5 m dall'atleta**; app versione 5.0.6. — [MDPI Sensors 2026](https://www.mdpi.com/1424-8220/26/10/3068)
- Stesso studio: 17 soggetti attivi, 6 drop jump da 40 cm per sessione, 2 sessioni a 48 h, 204 salti appaiati. Validità contro la pedana: **altezza** bias −0,016 m, r 0,994, ICC 0,994, CCC 0,932, RMSE 0,005; **tempo di contatto** bias +0,014 s, r 0,987, ICC 0,987, CCC 0,948, RMSE 0,006; **DRI** bias −0,026, r 0,979, ICC 0,974. — [MDPI Sensors 2026](https://www.mdpi.com/1424-8220/26/10/3068)
- Affidabilità tra sessioni (ICC 3,k / CV): altezza pedana 0,925 / 8,0 % contro app 0,825 / 10,4 %; contatto pedana 0,889 / 5,8 % contro app 0,869 / 7,2 %; DRI pedana 0,901 / 12,8 % contro app 0,847 / 16,1 %. Entro la sessione il contatto ha ICC 0,705 su tutti e due gli strumenti. — [MDPI Sensors 2026](https://www.mdpi.com/1424-8220/26/10/3068)
- Il **Dynamic Rebound Index** (Brooks) combina altezza, tempo di contatto e altezza di caduta; l'app assume la caduta = altezza del box (0,40 m), mentre la caduta reale era in media **7,7 ± 2,0 cm più bassa** del box; DRI a caduta fissa e reale r = 0,991; DRI e RSI r = 0,96-0,97. Lo sviluppatore dell'app è l'autore (conflitto dichiarato). — [MDPI Sensors 2026](https://www.mdpi.com/1424-8220/26/10/3068)
- **My Jump 2, drop jump e RSI (Haynes, Bishop, Antrobus, Brazier, J Sports Med Phys Fitness 2019, doi 10.23736/S0022-4707.18.08195-1):** 14 studenti maschi, 3 drop jump da 20 e 40 cm (84 salti), pedana a 1200 Hz; RSI = tempo di volo / tempo di contatto sia sull'app sia sulla pedana. ICC: 20 cm RSI 0,95, contatto 0,99; 40 cm RSI 0,98, altezza 0,96, contatto 0,92. Pearson: RSI 0,94 (20 cm) e 0,97 (40 cm); altezza 0,80 e 0,96; contatto 0,96 e 0,98. — [Repository Hertfordshire](https://uhra.herts.ac.uk/id/eprint/7054/); [Open University](https://oro.open.ac.uk/102596)
- Esiste uno studio del 2024 su My Jump Lab "con intelligenza artificiale" per il salto verticale (Balsalobre-Fernández, Varela-Olalla et al.); il paper del 2026 cita anche Tan et al. 2024 e Şentürk et al. 2024 senza riportarne i numeri. Il testo completo del 2024 non era raggiungibile (403). — [ResearchGate](https://www.researchgate.net/publication/386742925_The_Validity_and_Reliability_of_the_My_Jump_Lab_App_for_the_Measurement_of_Vertical_Jump_Performance_Using_Artificial_Intelligence); [Semantic Scholar](https://www.semanticscholar.org/paper/The-Validity-and-Reliability-of-the-My-Jump-Lab-App-Balsalobre-Fern%C3%A1ndez-Varela-Olalla/78455024e20e57f637a4e4784bd2a4cd42468434)
- Una scoping review del 2026 classifica My Jump 2, My Jump Lab e Jumpo 2 tra le app commerciali del salto con **selezione manuale dei fotogrammi** (My Jump 2), un solo telefono. — [Gong et al., Sensors 2026, 26(22):7341](https://pmc.ncbi.nlm.nih.gov/articles/PMC13807752)

### Inferences
- Lo schema che regge da dieci anni è: alta frequenza (240 fps), telefono **basso, quasi a terra**, piedi grandi nell'inquadratura, e un umano che sceglie due fotogrammi. L'errore è dominato da ±1 fotogramma (a 240 fps ≈ 4 ms su un contatto di ~200 ms). A 30-60 fps un fotogramma vale 17-33 ms: è la ragione per cui le web app con `getUserMedia` (30-60 fps) partono svantaggiate sul tempo di contatto e sull'RSI.
- Da copiare: (1) dopo il rilevamento automatico, mostrare i fotogrammi candidati di stacco e contatto e lasciare correggere a mano di ±1 fotogramma (ibrido auto + conferma, come i fotogrammi "manuali" che danno a My Jump la sua validità); (2) la definizione operativa degli eventi (entrambi i piedi in aria / almeno un piede a terra); (3) ripresa frontale bassa a 1,5 m; (4) dichiarare la caduta reale più bassa del box (−7,7 cm) quando si usano indici che dipendono dall'altezza di caduta.
- My Jump non misura angoli né qualità dell'atterraggio: è solo un cronometro del volo e del contatto.

### Gaps
- Numeri dello studio "AI" del 2024 (ICC, bias, fps richiesti, se la rilevazione è sul piede o sul corpo): testo completo non raggiunto.
- Prezzo attuale di My Jump Lab, piattaforme (iOS/Android) e se esista un rilevamento automatico del drop jump nell'app: non verificati in questa sessione.

## 2. Software di video-analisi "manuali" (Kinovea, Dartfish, OnForm, Hudl Technique, Coach's Eye): strumenti di angolo, tracciamento di punti, uso per atterraggio e caviglia

### Takeaway
Kinovea (gratuito, open source, desktop) è lo standard di ricerca per il 2D: tracciamento semi-automatico di punti e marker rotondi, goniometro, ma storicamente gli angoli non "seguono" le traiettorie (si tracciano tre punti e si calcola l'angolo fuori). L'FPPA (angolo di proiezione sul piano frontale) misurato così è affidabile (ICC ~0,85-0,93) ma con MDC grande (5-10°) e validità dubbia contro il 3D. Coach's Eye è chiuso dal 2022; Hudl Technique e OnForm sono i sostituti più citati.

### Cited Findings
- **Kinovea, tracciamento:** il tracciamento di punti è **semi-automatico** ("la posizione candidata è calcolata in automatico ma si può correggere a mano in ogni momento"); si possono tracciare marker, linee, angoli, goniometro, griglie e il modello umano; non serve calibrazione né vista perfettamente frontale per tracciare, ma serve calibrazione per velocità e accelerazioni. — [Kinovea docs, tracking](https://kinovea.readthedocs.io/en/latest/tracking/tracking.html); [Tracking distances and angles](https://kinovea.readthedocs.io/en/latest/measurement/tracking.html)
- Kinovea consiglia **marker rotondi**; il tracciamento dipende da soggetto, sfondo, marker, luce e motion blur e "non va bene con le occlusioni". Lo strumento traiettoria dà grafici cinematici e finestre di ricerca regolabili. — [Kinovea docs, trajectory](https://kinovea.readthedocs.io/en/latest/measurement/trajectory.html)
- Sul forum lo sviluppatore ha scritto che un angolo che segue tre traiettorie "non è al momento possibile"; la soluzione indicata è tre traiettorie e l'angolo calcolato fuori. Non è confermato se la versione 2024 abbia aggiunto "attacca alle traiettorie". — [Kinovea forum](https://www.kinovea.org/en/forum/viewtopic.php?id=1965); [forum 2024](https://www.kinovea.org/en/forum/viewtopic.php?pid=3381)
- **FPPA con fisioterapisti, step-down laterale (dolore femoro-rotuleo):** ICC inter-valutatore 0,85 (0,72-0,93), SEM 3,33°, **MDC 9,20°**; gli autori dicono che SEM e MDC grandi possono limitarne l'uso clinico. — [PubMed 35561562](https://pubmed.ncbi.nlm.nih.gov/35561562/)
- **Drop jump:** gli angoli di proiezione frontale sono affidabili ma "la validità contro la stessa misura in 3D è discutibile". — [Open Access J Sports Med, Dove Press](https://www.tandfonline.com/doi/pdf/10.2147/OAJSM.S100242)
- **Kinovea nello squat (Sensors 2026, 26(12):3749):** per gli angoli della testa e del ginocchio sul piano frontale l'errore di misura è alto e si consiglia il 3D; MDC più alti sul piano frontale per il parallasse e i movimenti su più piani. — [MDPI Sensors 2026](https://www.mdpi.com/1424-8220/26/12/3749)
- Kinovea + smartphone per l'altezza del salto è stato validato (Validity, reliability and usefulness of smartphone and Kinovea…). — [ResearchGate 343743412](https://www.researchgate.net/publication/343743412_Validity_reliability_and_usefulness_of_smartphone_and_Kinovea_motion_analysis_software_for_direct_measurement_of_vertical_jump_height)
- **App beta di visione artificiale per il valgo (Ceballos-Laita et al., Healthcare 2023, 11(9):1258):** marker colorati rossi o blu di 1,5 mm (nel testo) su **SIAS, centro della rotula e tuberosità tibiale**; iPhone su treppiede **perpendicolare al piano frontale, a 2 m, altezza 1,05 m**; single-leg squat; contro Kinovea r = 0,931, SEM 1,44°; test-retest ICC 0,859 (SEM 2,63°, MDC 7,28°) e 0,933 (SEM 1,69°, MDC 4,68°); inter-valutatore ICC 0,658 (MDC 9,70°); 42 pallamanisti maschi. L'app trova i marker e calcola l'angolo; il riconoscimento automatico dei punti anatomici senza marker è "un obiettivo futuro". — [PMC10177945](https://pmc.ncbi.nlm.nih.gov/articles/PMC10177945/)
- **Coach's Eye** (TechSmith) è stato ritirato nel 2022 (fonti discordi: settembre 2022 o 31 marzo 2022). Sostituti citati: Hudl Technique (il più vicino, gratis, rallentatore e disegno), OnForm (annotazioni e "skeleton mapping"), Kinovea, CoachView, PhysMo, LongoMatch. Le liste sono di venditori o aggregatori. — [AlternativeTo](https://alternativeto.net/software/coach-s-eye); [Coachway](https://coachway.io/articles/coachs-eye-alternatives/); [V1 Sports](https://swing-analysis.v1sports.com/swing-analysis/coachs-eye-alternatives)
- La scoping review del 2026 mette Coach's Eye, Hudl Technique e OnForm tra le app commerciali di video-analisi/digitalizzazione a un telefono, senza numeri di validazione per app. — [Gong et al. 2026](https://pmc.ncbi.nlm.nih.gov/articles/PMC13807752)

### Inferences
- L'FPPA 2D vale per seguire la stessa persona con lo stesso protocollo, non per dire "valgo patologico": con un MDC di 5-10°, la web app dovrebbe mostrare un cambiamento solo oltre ~10° o parlare di "tendenza" su più salti.
- Da copiare da Kinovea: tracciamento semi-automatico con correzione manuale del punto; finestra di ricerca attorno al punto precedente; marker rotondi e contrastati. Gli angoli vanno calcolati dai tre punti tracciati, non tracciati come oggetto.
- I punti anatomici del valgo usati in letteratura (SIAS, centro rotula, tuberosità tibiale / centro caviglia) sono anche i candidati per adesivi colorati in una modalità "precisa".

### Gaps
- **Dartfish** (Pro/Express): funzioni attuali, prezzo, studi di validità: non cercati/trovati in questa sessione.
- OnForm e Hudl Technique: fps supportati, prezzo, presenza di pose estimation automatica e validazioni: nessuna fonte primaria trovata. Nessuno studio di validazione per OnForm.
- Uso specifico di questi strumenti per caviglia e retropiede nell'atterraggio: nessuna fonte trovata.

## 3. App e sistemi AI / pose estimation (e IMU per confronto): cosa misurano, come, validazione

### Takeaway
I sistemi markerless commerciali a uno o due telefoni misurano bene anca e ginocchio sul piano sagittale (errori 2-5°) e male la caviglia (MAE ~4,5° nel migliore studio, nessuna convergenza in Uplift). L'atterraggio è quasi assente dalla letteratura di validazione degli smartphone (0 studi su 128 come compito principale). L'unico LESS automatico validato (OpenLESS) usa OpenCap a due telefoni. Gli IMU (Output) sono affidabili ma non intercambiabili con la pedana.

### Cited Findings
- **Scoping review (Gong, Ma, Nishimura, Ijuin, Sensors 2026, 26(22):7341):** 128 studi; il **landing non è mai il compito principale** e compare come secondario solo in 3 (2 nel sottoinsieme di validità 3D) → "lacuna di validazione". Le variabili frontali sono riportate dal 64 % degli studi OpenCap, dal 19 % dei 2D e dal 22 % dei 3D monoculari. Riferimento clinico citato: errore < ~5° accettabile, > 10° compromette l'interpretazione (McGinley). Modelli più usati nelle pipeline di studio: MediaPipe/BlazePose (19 studi), OpenPose (20), HRNet, MMPose/RTMPose, MoveNet. — [PMC13807752](https://pmc.ncbi.nlm.nih.gov/articles/PMC13807752)
- Stessa review, esempi: OpenCap (due smartphone, elaborazione nel cloud) MAE 4,5° nel cammino (Uhlrich 2023), RMSE 4,34° nel CMJ (Turner), RMSE fino a 15,7° nello squat (Lima); Lambricht (3D monoculare, hop, Vicon) RMSE 2,8-3,9°, ICC 0,97-0,99; Barzyk (3D monoculare, CMJ) MAE 2,1-4,5°. Nessun dato di fps nella review. — [PMC13807752](https://pmc.ncbi.nlm.nih.gov/articles/PMC13807752)
- **Uplift Labs (Nicholson et al., Sensors 2026, 26(12):3934):** due iPhone uguali su treppiede, uno davanti e uno a destra perpendicolare, **~10 piedi (3 m)**, calibrazione con scacchiera (6 foto per telefono), atleta a 45° tra i telefoni, mani sui fianchi, niente slancio delle braccia; riferimento Qualisys 12 camere. Limiti di accordo (differenza sistematica): anca 11,8-13,3°, ginocchio 4,3-5,0°, **caviglia 20,2-21,6°** con convergenza β 0,04-0,06 (nulla), altezza del salto 0,08 m (sottostima: 0,37 m contro 0,44 m). Test-retest ICC anca 93-95, ginocchio 88, caviglia 84-85, altezza 74,5 (Qualisys 91,6). Conclusione: non sostituisce il marker-based; caviglia e altezza non supportate per uso clinico; utile per seguire lo stesso atleta nel tempo. Solo piano sagittale; fps non riportati. — [PMC13306311](https://pmc.ncbi.nlm.nih.gov/articles/PMC13306311/)
- **Sbsq-pose di Subsequent GmbH (Barzyk et al., Eur J Sport Sci 2024, 24(10):1452):** **un iPhone X, 60 fps, 4K, davanti (vista frontale)**, CMJ, n = 11, contro Vicon. Anca r 0,96, MAE 2,6°; ginocchio r 0,99, MAE 2,1°; **caviglia r 0,87, MAE 4,5°**, unica articolazione con differenze significative in SPM. Causa indicata: il segmento caviglia-avampiede è corto, quindi un piccolo errore del punto chiave sposta molto l'angolo. Solo sagittale. — [PMC11451555](https://pmc.ncbi.nlm.nih.gov/articles/PMC11451555/)
- Altri studi markerless sul salto: OpenPose a un telefono, altezza del salto ICC 0,84-0,99 contro pedana e motion capture; MMPose sovrastima leggermente altezza e velocità del centro di massa ma ICC > 0,91. — [PMC11677309](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11677309/); [PMC11511341](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11511341/); [arXiv 2302.10749](https://arxiv.org/pdf/2302.10749)
- **OpenLESS (LESS automatico, preprint medRxiv 2024):** su OpenCap; eventi del salto-atterraggio rilevati con ICC > 0,99; accordo con gli esperti ICC 0,79 (sani) e 0,88 (dopo ricostruzione LCA). OpenCap contro marker nel LESS: CMC medio 0,78 su tutti gli angoli. — [medRxiv](https://www.medrxiv.org/content/10.1101/2024.11.28.24318160v1.full); [SKKU](https://pure.skku.edu/en/publications/validation-of-a-markerless-motion-capture-system-opencap-for-jump/)
- Esiste una validazione di un sistema markerless commerciale per cinematica di tronco e arto inferiore nel jump-landing (testo non letto). — [ResearchGate 348724775](https://www.researchgate.net/publication/348724775_Validation_of_a_Commercially_Available_Markerless_Motion-Capture_System_for_Trunk_and_Lower_Extremity_Kinematics_During_a_Jump-Landing_Assessment)
- **VueMotion** (sprint): uno studio su 17 persone e 75 sprint lanciati di 20 m confronta VueMotion su smartphone **4K/60 fps** con OptoJump (risultati non letti). Le pagine del venditore dichiarano accuratezza > 95 % sulla velocità tra 4 e 10 m/s e RMSE degli angoli 2D 0,384-1,68° contro Vicon: dati del venditore, non indipendenti. — [ALTIS](https://altis.world/vuemotiontechvalidation/); [VueMotion validation page](https://sites.google.com/vuemotion.com/userguide/validation-page)
- **Ochy e OnForm:** nessuno studio di validazione trovato. — [ricerca, risultato negativo]
- **Output Sports (IMU, confronto):** 34 atleti, drop jump da 30 cm, tutte le variabili diverse dalla pedana; sovrastima il contatto e sottostima il resto; test-retest ICC contatto 0,825 (0,291-0,930), volo 0,928, altezza 0,921, **RSI 0,772 (0,151-0,907)**. — [Montoro-Bombú et al., Front Bioeng Biotechnol 2022, PMC9620392](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9620392/). In hurler d'élite RSI del drop jump e del 10-5 affidabile (CV ≤ 10 %, ICC ≥ 0,8) ma non rileva la variazione minima utile. — [Clancy et al., Sports 2026, 14(1):15](https://www.mdpi.com/2075-4663/14/1/15)

### Inferences
- Per una web app sul telefono (MediaPipe nel browser, 30-60 fps, un solo telefono) le misure difendibili sono: tempi del volo e contatto con correzione manuale, flessione di anca e ginocchio sul sagittale, e un FPPA frontale come indicatore di tendenza. La caviglia da pose estimation su un telefono non ha validità dimostrata nemmeno nei prodotti commerciali (Uplift: nessuna convergenza; Sbsq: l'articolazione peggiore).
- Da copiare: Uplift dice esplicitamente "utile per seguire lo stesso atleta nel tempo, non per confrontare con il laboratorio": è anche il messaggio giusto per l'atleta. Barzyk spiega perché la caviglia sbaglia (segmento corto): un modo per migliorare è usare un punto del piede più lontano (punta e tallone) o un marker sul piede.
- L'atterraggio (LESS, valgo all'atterraggio) da un solo smartphone non ha validazioni pubblicate: chi lo fa oggi lo fa senza prove.

### Gaps
- Nessuna fonte verificata in questa sessione per: **Kemtai, Sency, Exer, Kaia, Hinge Health, NotchUp, RunDNA, Physiotec, PhysiMax, Kinetisense, Theia3D, Plantiga, Movesense, VALD ForceDecks**, Ochy (oltre all'assenza di validazioni). Prezzi, piattaforme e numeri di questi prodotti restano da cercare. (Conoscenza pregressa non verificata, da non citare senza fonte: Theia3D è markerless multi-camera da laboratorio con validazioni di Kanko et al. sul cammino; Plantiga è una soletta IMU; VALD ForceDecks è la pedana doppia usata come riferimento; Kemtai, Exer, Kaia e Hinge sono app di esercizio/riabilitazione con pose estimation focalizzate su ripetizioni e range, non sul salto.)
- Il numero di fps che serve ai sistemi AI per il drop jump: nessuno degli studi letti lo testa.
- Risultati numerici dello studio VueMotion contro OptoJump e dello studio markerless commerciale sul jump-landing (ResearchGate): non letti.

## 4. Misure specifiche di caviglia e piede (retropiede da dietro, dorsiflessione knee-to-wall come "Dorsiflex", navicular drop)

### Takeaway
Nessuna app trovata misura l'angolo del retropiede o il navicular drop dal video in modo validato. La dorsiflessione in carico (knee-to-wall / lunge test) si misura bene con l'inclinometro del telefono appoggiato alla tibia, non con il video; per l'app "Dorsiflex" in sé non ci sono studi.

### Cited Findings
- Nessuno studio trovato sull'app **Dorsiflex**. — [ricerca, risultato negativo](https://pmc.ncbi.nlm.nih.gov/articles/PMC8464192)
- App inclinometro sul telefono per la dorsiflessione in carico: molto affidabile e fortemente correlata al goniometro negli atleti (2018); Spirit Level Plus nel lunge test, validità concorrente "eccellente" (PeerJ 2021); smartphone goniometro, studio di affidabilità sul ROM in carico (PMC8464192). — [USC research repository](https://research.usc.edu.au/esploro/outputs/journalArticle/The-reliability-and-validity-of-a/99521807902621); [PeerJ 11977](https://peerj.com/articles/11977); [PMC8464192](https://pmc.ncbi.nlm.nih.gov/articles/PMC8464192)
- Miyachi et al. 2022: con lo smartphone la dorsiflessione era meno affidabile e valida degli altri due item testati; servono condizioni di misura diverse per l'uso clinico. — [Nagoya J Med Sci](https://www.med.nagoya-u.ac.jp/medlib/nagoya_j_med_sci/841/02_Miyachi.pdf)
- Le pose estimation commerciali sbagliano soprattutto la caviglia (Uplift LoA ~21°, Sbsq MAE 4,5°). — [PMC13306311](https://pmc.ncbi.nlm.nih.gov/articles/PMC13306311/); [PMC11451555](https://pmc.ncbi.nlm.nih.gov/articles/PMC11451555/)
- La review del 2026 non riporta risultati specifici per la caviglia. — [PMC13807752](https://pmc.ncbi.nlm.nih.gov/articles/PMC13807752)

### Inferences
- Per la dorsiflessione la strada più solida in una web app è il sensore di orientamento (`DeviceOrientationEvent`) con il telefono appoggiato alla tibia durante il knee-to-wall, più il metro (distanza dal muro in cm), non la pose estimation.
- Per il retropiede da dietro servirebbero marker (linea su tallone e tendine d'Achille, come nei protocolli 2D classici) e un video posteriore a piedi nudi: oggi nessun prodotto lo offre con prove.

### Gaps
- Retropiede (rearfoot angle) da video e navicular drop: nessuna app né studio di app trovati in questa sessione.
- Tallone/punta (heel-toe) nell'atterraggio e scarpe contro piedi nudi: nessuna fonte trovata.

## 5. Adesivi/marker colorati e istruzioni di ripresa date agli utenti

### Takeaway
Le istruzioni che si ripetono: treppiede, telefono perpendicolare al piano, distanza 1,5-3 m, altezza bassa per i tempi di volo (0,2 m) e a metà corpo per il valgo (~1 m), alta frequenza per i tempi (240 fps), niente slancio delle braccia per i sistemi AI. I marker, quando usati, sono piccoli, colorati e rotondi sui punti del valgo (SIAS, centro rotula, tuberosità tibiale).

### Cited Findings
- My Jump Lab drop jump: frontale, 0,2 m dal pavimento, 1,5 m, 240 fps. — [MDPI Sensors 2026](https://www.mdpi.com/1424-8220/26/10/3068)
- Uplift: due iPhone a ~3 m, perpendicolari tra loro, inclinazione regolata perpendicolare al suolo, calibrazione con scacchiera, connessione internet, mani sui fianchi, niente slancio. Abbigliamento non riportato. — [PMC13306311](https://pmc.ncbi.nlm.nih.gov/articles/PMC13306311/)
- Sbsq-pose: un iPhone davanti, 60 fps, 4K. — [PMC11451555](https://pmc.ncbi.nlm.nih.gov/articles/PMC11451555/)
- Valgo con marker: rossi o blu su SIAS, centro rotula, tuberosità tibiale; telefono a 2 m, altezza 1,05 m, perpendicolare al piano frontale. — [PMC10177945](https://pmc.ncbi.nlm.nih.gov/articles/PMC10177945/)
- Kinovea: marker rotondi; il tracciamento peggiora con sfondo, luce scarsa, motion blur e occlusioni. — [Kinovea docs](https://kinovea.readthedocs.io/en/latest/measurement/trajectory.html)
- VueMotion: smartphone 4K/60 fps. — [ALTIS](https://altis.world/vuemotiontechvalidation/)

### Inferences
- Una "guida alla ripresa" nella web app dovrebbe essere a due modalità: (a) tempi del salto: telefono basso (~20 cm), frontale o laterale, 1,5 m, il massimo di fps possibile; (b) angoli/valgo: telefono a ~1 m d'altezza, 2-3 m, perpendicolare, corpo intero nell'inquadratura, pantaloncini, sfondo libero e luce buona, marker facoltativi sui tre punti del valgo.
- Niente slancio delle braccia (mani sui fianchi) rende il test più ripetibile per i sistemi AI, ma cambia il salto: va scelto e detto.

### Gaps
- Le pagine di aiuto ufficiali delle app (My Jump, OnForm, Hudl, VueMotion, Ochy) con distanza, luce, abbigliamento e piedi nudi non sono state lette in questa sessione: le istruzioni sopra vengono dai metodi degli studi, non dalle FAQ delle app.
