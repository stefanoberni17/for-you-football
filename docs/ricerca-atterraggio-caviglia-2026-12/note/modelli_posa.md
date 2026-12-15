# Modelli di posa per ginocchio, caviglia e piede da video di smartphone (nel browser, fine 2026)

Contesto del compito: oggi l'app usa MediaPipe Pose Landmarker (full) con `@mediapipe/tasks-vision` nel browser. Sui nostri video l'angolo della caviglia (ginocchio-caviglia-punta) salta di 10-20° da un fotogramma all'altro e tallone e punta non sono usabili a 540×960, con il piede lungo circa 30 px. Ricerca fatta il 14/12/2026 con 15 chiamate di ricerca e lettura: alcuni numeri sono incompleti (vedi le sezioni Gaps).

## 1. Quanto è preciso MediaPipe/BlazePose su anca, ginocchio e caviglia rispetto alla motion capture con i marker (salti e atterraggi compresi), e dove sbaglia sui piedi

### Takeaway
Con BlazePose e una sola camera l'escursione del ginocchio (quanto cambia l'angolo a partire dal contatto) segue la motion capture abbastanza bene. L'angolo assoluto invece no: in un single-leg drop landing il valgo era sbagliato di circa 19° costanti. La caviglia è l'articolazione più debole in tutti gli studi 2D. Per tallone e punta di MediaPipe non ho trovato nessuna validazione dell'angolo, solo segnalazioni di punti fuori posto.

### Cited Findings
- Single-leg drop landing, MediaPipe Pose (complessità del modello non riportata) contro Vicon, un video frontale a 100 Hz da 5 m. Il valgo assoluto di MediaPipe era più alto di 18,83-19,68° (bias Bland-Altman −19,28°) e la correlazione con Vicon nella maggior parte degli istanti non era significativa (r = 0,59 solo a 100 ms dal contatto). L'escursione dal contatto iniziale aveva un bias di 0,18°, r ≈ 0,55-0,76 e ICC tra metodi ≈ 0,50-0,83. Gli autori consigliano di usare la variazione da un istante, non il valore assoluto. Gli angoli di MediaPipe erano filtrati passa-basso a 2 Hz, Vicon con un Butterworth di 4° ordine a 6 Hz. Il paper non riporta l'RMSE e ha un'incoerenza: il bias 0,181° cade fuori dai limiti di accordo dichiarati (3,165-3,526°) — [Heliyon 2024, PMC11399566](https://pmc.ncbi.nlm.nih.gov/articles/PMC11399566/)
- Uno studio del 2026 su BlazePose Heavy per la flessione del ginocchio (contro goniometro statico e Kinovea 2D) trova un accordo che dipende dal compito, dall'angolo di flessione e dalla qualità della rilevazione. La parte test-retest aveva solo 4 partecipanti — [PMC13730411](https://pmc.ncbi.nlm.nih.gov/articles/PMC13730411) / [PubMed](https://pubmed.ncbi.nlm.nih.gov/42976294)
- Camminata, OpenPose 2D da una camera sagittale e una frontale (1920×1080) contro Qualisys. Caviglia sagittale lato camera: bias −8,4°, limiti di accordo da −18,6° a +1,9°, r² 0,82. Ginocchio sagittale lato camera: bias 1,5°, limiti da −6,5° a 9,6°, r² 0,98. Caviglia frontale: limiti da −23,4° a +23,8°, r² 0,26 (praticamente inutile). Ginocchio frontale: limiti da −6,7° a 9,9°, r² 0,73. Sul lato nascosto la deviazione standard del bias sale del 40 % alla caviglia, del 69 % al ginocchio e del 108 % all'anca. Gli autori consigliano di scartare le articolazioni nascoste e di usare la caviglia sagittale solo in appoggio iniziale e medio — [PLOS ONE 2023, PMC10635560](https://pmc.ncbi.nlm.nih.gov/articles/PMC10635560/)
- Camminata con OpenPose 2D: errori medi assoluti sagittali contro la motion capture di circa 4,0° all'anca, 5,6° al ginocchio e 7,4° alla caviglia — [Stenum et al., PLOS Comp Biol 2021](https://journals.plos.org/ploscompbiol/article?id=10.1371%2Fjournal.pcbi.1008935)
- Il tallone di MediaPipe è risultato abbastanza preciso in appoggio per stimare lunghezza e larghezza del passo, con un passa-basso a 25 Hz contro il tremolio dei punti — [PLOS ONE 2025](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0346606)
- Appoggio e stacco del piede da MediaPipe Pose contro Vicon: errore medio assoluto di 20-30 ms, eventi rilevati nel 95,2-99,0 % dei casi, con qualche falsa rilevazione — [PMC10384445](https://pmc.ncbi.nlm.nih.gov/articles/PMC10384445/)
- Segnalazione sul repository di MediaPipe: tallone e punta della gamba dietro sono a volte fuori posto nella corsa sul tapis roulant — [GitHub issue #3496](https://github.com/google/mediapipe/issues/3496)
- Sui punti del tallone da video in generale, «l'accuratezza non è ancora sufficiente per un'analisi del movimento dettagliata» per molti usi clinici. Il lavoro riguarda altri modelli, non MediaPipe — [PMC11695559](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11695559/)
- Un lavoro sulla camminata con BlazePose nota errori consistenti sugli angoli rispetto alla motion capture, «in particolare alla caviglia». Il loro modello modificato arrivava a circa 5-7,5° di errore medio assoluto alla caviglia, ma non è BlazePose grezzo — [BlazePose-Seq2Seq, IEEE TNSRE 2024](https://doi.org/10.1109/tnsre.2024.3391908)

### Inferences
- I 10-20° di salto della caviglia da un fotogramma all'altro sono coerenti con la letteratura: anche nella camminata, con camere a 1080p, i limiti di accordo della caviglia sagittale sono larghi circa ±10° e quelli frontali circa ±23°. Da un salto, con la caviglia che si muove più in fretta, c'è da aspettarsi di peggio.
- Il ginocchio sagittale (flessione) è il numero più affidabile da una sola camera, sul lato rivolto alla camera. Il valgo frontale vale come escursione dal contatto, non come valore assoluto.
- Dalla mia conoscenza del model card di MediaPipe, non verificata in questa sessione: BlazePose lavora su un ritaglio di tutto il corpo portato a 256×256. In quel ritaglio il piede occupa circa una decina di pixel, qualunque sia la risoluzione del video, il che spiegherebbe perché tallone e punta sono inutilizzabili. Va verificato nel model card.

### Gaps
- Non ho trovato nessuno studio che misuri contro i marker l'angolo della caviglia o del piede da BlazePose (con heel e foot_index) durante un drop jump o un atterraggio.
- Il numero di MediaPipe «full» contro «heavy» sui piedi non è quantificato da nessuna fonte trovata.

## 2. Modelli con i punti del piede: precisione, velocità, dimensioni, se girano nel browser su iPhone

### Takeaway
Sul benchmark COCO-WholeBody (tallone, alluce e mignolo per ogni piede) le famiglie RTMW / RTMPose-wholebody di MMPose hanno la Foot AP pubblica migliore tra i modelli leggeri: RTMW-l 384×288 arriva a 0,793, contro 0,615 di RTMPose-m 256×192. Sono modelli top-down, quindi lavorano su un ritaglio della persona. Esistono versioni ONNX che girano con ONNX Runtime Web e WebGPU. Su iPhone in Safari WebGPU c'è da iOS 26, ma non ho trovato misure di fps.

### Cited Findings
- Foot AP su COCO-WholeBody v1.0 val (dal model zoo di MMPose, detector con 56,4 AP):
  - rtmpose-m 256×192: Body 0,673, Foot 0,615, Whole 0,582
  - rtmpose-l 256×192: Foot 0,658
  - rtmpose-l 384×288: Body 0,712, Foot 0,693
  - rtmw-m 256×192: Foot 0,671
  - rtmw-l 256×192: Body 0,743, Foot 0,763
  - rtmw-l 384×288: Body 0,761, Foot 0,793, Whole 0,701
  - rtmw-x 384×288: Foot 0,796
  - HRNet-w32 256×192: Foot 0,543; HRNet-w48-dark+ 384×288: Foot 0,707

  — [MMPose model zoo, Wholebody 2D](https://mmpose.readthedocs.io/en/latest/model_zoo/wholebody_2d_keypoint.html)
- La salita della Foot AP da 256×192 a 384×288 (per esempio rtmpose-l da 0,658 a 0,693, rtmw-l da 0,763 a 0,793) mostra che la risoluzione dell'ingresso conta per i piedi. Il paper di RTMW scrive che «la risoluzione delle feature è cruciale per l'accuratezza della posa di viso, mani e piedi» — [RTMW, arXiv 2407.08634](https://arxiv.org/html/2407.08634v1)
- DWPose (distillazione di RTMPose) porta RTMPose-l da 64,8 a 66,5 % di AP whole-body. Il formato a 133 punti comprende 17 punti del corpo e 6 dei piedi — [DWPose](https://astro.paperswithcode.com/paper/effective-whole-body-pose-estimation-with-two); [webai.show DWPose](https://webai.show/models/dwpose-wholebody/)
- Sapiens-2B (Meta): 74,4 AP whole-body e Foot AP 84,1 su COCO-WholeBody, con più di 2 miliardi di parametri: improponibile in un browser — [SDPose, arXiv 2509.24980](https://arxiv.org/pdf/2509.24980)
- DWPose a 133 punti gira nel browser con ONNX Runtime Web anche con il solo WASM, senza WebGPU (progetto di dimostrazione) — [webai.show](https://webai.show/models/dwpose-wholebody/)
- RTMW3D in ONNX per WebGPU (progetto della comunità, Apache-2.0): ingresso 384×288 (ritaglio della persona), 133 punti, i punti 17-22 sono i piedi con alluce e tallone. Pesa da 58,6 MB (int8) a 369,3 MB (fp32), 115,1 MB rtmw3d-l in fp16. Gira con ONNX Runtime Web 1.27 su WebGPU. Le varianti int8 non passano in automatico il controllo «corpo e piedi». Latenze riportate solo su CPU (110-370 ms), nessuna misura su telefono, e fp16 / int8 «possono essere più lenti o non supportati» su alcuni WebGPU — [Hugging Face rtmw3d-webgpu-onnx](https://huggingface.co/RabbitDaisuke/rtmw3d-webgpu-onnx)
- Un'altra conversione di RTMW-m in fp16 dichiara di girare su WebGPU con ONNX Runtime Web 1.30 — [simonswiss/shot-doctor-models](https://huggingface.co/simonswiss/shot-doctor-models)
- `rtmlib`: RTMPose / DWPose / RTMW senza mmcv, solo ONNX, con una pipeline whole-body detector + posa; c'è anche un port CoreML — [rtmlib](https://github.com/Tau-J/rtmlib/blob/main/rtmlib/tools/solution/wholebody.py); [rtmlib-coreml](https://github.com/Kinetix-ML/rtmlib-coreml)
- WebGPU è attivo di default in Safari 26 su iOS 26 / iPadOS 26 / macOS Tahoe — [gpuweb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status); [web.dev](https://web.dev/blog/webgpu-supported-major-browsers?hl=en). C'è un bug WebKit (tela che sfarfalla) ancora presente in Safari 26.2, che doveva essere corretto in iOS 26.4; non ho trovato la conferma che lo sia — [WebKit bug 299237](https://bugs.webkit.org/show_bug.cgi?id=299237)
- Apple Vision 3D (`VNDetectHumanBodyPose3DRequest`): punti in metri rispetto al centro dell'anca, può usare la profondità quando c'è. È un'API nativa (non va nel browser) e non ho trovato nessuno studio di validazione degli angoli — [Apple docs](https://developer.apple.com/documentation/vision/vndetecthumanbodypose3drequest.md); [WWDC23](https://developer.apple.com/videos/play/wwdc2023/111241/)

### Inferences
- Per i piedi nel browser il candidato più forte è RTMW-l (o RTMPose-l wholebody) a 384×288 in ONNX su WebGPU, preceduto da un detector della persona o dal box che MediaPipe dà già. Rispetto a BlazePose ha punti del piede addestrati e validati su un benchmark e una Foot AP pubblicata.
- A 120 fps l'analisi non può essere in tempo reale con modelli da 60-115 MB: va fatta sul video registrato, fotogramma per fotogramma (come la pagina di prova già fa con WebCodecs), e probabilmente solo nei tratti attorno al salto.
- Il download (60-115 MB) va messo in cache (Cache API / service worker) e scaricato una volta sola.
- Apple Vision 2D, per quanto ricordo, non ha punti del piede oltre alla caviglia; non l'ho verificato in questa sessione.

### Gaps
- Nessuna misura pubblicata di fps / latenza di RTMPose, RTMW, DWPose o MoveNet in Safari su iPhone (WebGPU o WebGL). Va misurato da noi.
- Non ho controllato MoveNet (solo 17 punti COCO, quindi niente tallone e punta), le varianti YOLO-pose (17 punti COCO di default) e Halpe-26/136 (AlphaPose, che ha tallone, alluce e mignolo): mancano i numeri sui piedi.
- Le prestazioni in fp16 su WebGPU di iPhone (supporto `shader-f16`) non sono documentate nelle fonti trovate.

## 3. Ritaglio ad alta risoluzione sulle gambe e sui piedi, e filtri nel tempo

### Takeaway
Nessuno studio trovato misura direttamente il guadagno di un secondo ritaglio sulle gambe, ma la tabella di MMPose mostra che più pixel nel ritaglio danno più Foot AP. Per il filtro, nella biomeccanica lo standard è il Butterworth di 4° ordine a fase zero, con il taglio scelto con l'analisi dei residui. Per i salti OpenCap usa un taglio alto (30 Hz) per non perdere l'impatto.

### Cited Findings
- I modelli top-down stimano una persona già ritagliata, quindi serve prima un detector — [EZ-MMLA RTMPose](https://mmla.gse.harvard.edu/tools/rtmpose/); [rtmlib](https://github.com/Tau-J/rtmlib/blob/main/rtmlib/tools/solution/wholebody.py)
- Più risoluzione nell'ingresso = più Foot AP (vedi la tabella sopra: +3-4 punti passando da 256×192 a 384×288) — [MMPose model zoo](https://mmpose.readthedocs.io/en/latest/model_zoo/wholebody_2d_keypoint.html)
- OpenCap filtra gli angoli con un Butterworth a fase zero, 12 Hz di default per la camminata e 30 Hz per gli altri compiti; nella validazione i marker del drop jump erano filtrati a 30 Hz, la camminata a 6 Hz e gli squat a 4 Hz — [OpenCap, PLOS Comp Biol 2023](https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1011462)
- Il tallone di MediaPipe filtrato a 25 Hz in un sistema per la camminata — [PLOS ONE 2025](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0346606)
- Pose2Sim usa di default un Butterworth di 4° ordine e offre anche One Euro, Kalman, Gaussiano, LOESS e mediana — [Pose2Sim](https://github.com/perfanalytics/pose2sim)
- Il taglio con l'analisi dei residui di Winter (3 Hz per le dita a 30 fps) — [PMC9632818](https://pmc.ncbi.nlm.nih.gov/articles/PMC9632818/)
- One Euro: il taglio si adatta alla velocità (minimo per i punti fermi, beta per il ritardo nel movimento). I filtri passa-basso hanno sempre un compromesso tra tremolio e ritardo — [arXiv 2611.02929](https://arxiv.org/pdf/2611.02929); [SmoothNet](https://arxiv.org/pdf/2112.13715)
- Nello studio sul single-leg drop landing MediaPipe era filtrato a 2 Hz: un taglio così basso spiana l'impatto — [PMC11399566](https://pmc.ncbi.nlm.nih.gov/articles/PMC11399566/)

### Inferences
- Il ritaglio sulle gambe e i piedi è la mossa più economica: con il video a 1080p il piede ha circa 60 px nel fotogramma intero, ma solo una decina dentro il ritaglio di tutto il corpo a 256 px. Un secondo passaggio su un ritaglio della sola parte bassa (dalle anche ai piedi), portato a 384×288, darebbe al modello 4-6 volte più pixel sul piede. Va provato sui nostri video, perché il modello è addestrato su persone intere e un ritaglio parziale è fuori dalla sua distribuzione: si può ritagliare dal bacino in giù, oppure tenere la persona intera ma prendere il video a piena risoluzione (1080×1920) invece di 540×960.
- Per i dati a 120 fps: filtro Butterworth di 4° ordine a fase zero (avanti e indietro, `filtfilt`) sui punti PRIMA di calcolare gli angoli. Taglio di partenza 10-15 Hz per gli angoli e i tempi del salto; più alto (circa 30 Hz, come OpenCap) se servono i picchi all'impatto; taglio scelto con l'analisi dei residui di Winter sui nostri video. Sul tracciamento offline il Butterworth avanti-indietro è meglio del One Euro, che serve al tempo reale.
- Prima del filtro vanno tolti i punti con confidenza bassa e i salti impossibili (mediana su 3-5 fotogrammi), poi interpolati: il Butterworth su un punto sbagliato lo spalma sui vicini.

### Gaps
- Nessuno studio trovato quantifica il guadagno del ritaglio dedicato ai piedi o di un secondo passaggio ad alta risoluzione con questi modelli.
- Nessuna fonte con un taglio validato per la cinematica 2D di un atterraggio a 120 fps.

## 4. OpenCap, Theia3D, Uplift, KinaTrax: precisione su valgo e caviglia in drop jump e atterraggi; un telefono solo basta? Ricostruzione 3D da una camera

### Takeaway
Anche con due iPhone (OpenCap) il valgo del ginocchio nel drop jump ha un RMSE sopra 6° con errori massimi oltre 12°, e gli autori di uno studio del 2026 lo giudicano non abbastanza preciso per lo screening del rischio di LCA. Il sagittale va meglio (circa 4-10°). Da un telefono solo le misure frontali (valgo, retropiede) non sono affidabili come valori assoluti.

### Cited Findings
- OpenCap (due iPhone a ±45°, 720×1280 a 60 Hz, HRNet): errore medio assoluto di 4,5° sui 18 gradi di libertà in camminata, squat, alzate dalla sedia e drop jump (da 1,7° a 10,3°); 4,2° di RMSE sulla flessione del ginocchio. Servono almeno due dispositivi — [OpenCap, PLOS Comp Biol 2023](https://journals.plos.org/ploscompbiol/article?id=10.1371/journal.pcbi.1011462)
- Drop jump con OpenCap: RMSE sopra 6° sul piano frontale del ginocchio con forme d'onda molto correlate (r > 0,90) ed errori massimi medi oltre 12°; per gli autori «non sufficientemente preciso» per la valutazione del rischio di re-infortunio del legamento crociato — [Sci Rep 2026](https://www.nature.com/articles/s41598-026-44758-0) (articolo letto solo dall'estratto della ricerca: la pagina chiedeva l'accesso)
- Un'altra validazione di OpenCap riporta 4,83-10,43° di errore nel drop jump e un accordo moderato (4-10°) sulla cinematica sagittale del ginocchio — [J Biomech 2025](https://www.sciencedirect.com/science/article/abs/pii/S0021929025001137) / [NSF PAR](https://par.nsf.gov/servlets/purl/10587710)
- Compiti di ritorno allo sport: accordo migliore sul sagittale per ginocchio e anca (CMC > 0,94), poi la caviglia (CMC 0,84-0,93) — [J Biomech 2024](https://www.sciencedirect.com/science/article/abs/pii/S0021929024002781)
- Atterraggio del LESS con OpenCap: RMSE medio di 6,62° su tutti gli angoli e le condizioni — [SKKU, LESS](https://pure.skku.edu/en/publications/validation-of-a-markerless-motion-capture-system-opencap-for-jump/)
- Un preprint su OpenCap e i movimenti a rischio di LCA dice che il valgo è più preciso (RMSE 2-4°) usando le posizioni dei marker virtuali invece dell'uscita del modello muscolo-scheletrico. Lo stato di pubblicazione non è verificato — [ResearchGate](https://www.researchgate.net/publication/416404774_Validating_OpenCap_Kinematics_for_ACL_Injury-Related_Movements_In_and_Out_of_the_Lab)
- Valgo da un solo video frontale con MediaPipe: bias di circa 19° sull'assoluto, accettabile solo come escursione — [PMC11399566](https://pmc.ncbi.nlm.nih.gov/articles/PMC11399566/)
- Ginocchio frontale da una camera (camminata, OpenPose): limiti da −6,7° a 9,9°, r² 0,73; caviglia frontale r² 0,26 — [PMC10635560](https://pmc.ncbi.nlm.nih.gov/articles/PMC10635560/)

### Inferences
- Un telefono solo può dare in modo ragionevole: flessione di ginocchio e anca sul lato rivolto alla camera, i tempi (contatto, volo) e l'escursione del valgo rispetto al contatto. Non può dare in modo affidabile: il valgo assoluto in gradi, l'angolo del retropiede, la caviglia frontale.
- Per un ragazzo che si filma da solo, un indice relativo (per esempio quanto il ginocchio va verso l'interno rispetto alla caviglia, normalizzato sulla larghezza del bacino, dal contatto al massimo) è più onesto di un angolo in gradi.

### Gaps
- Theia3D, Uplift e KinaTrax: non ho trovato in questa sessione numeri su valgo e caviglia nei drop jump (sono sistemi a più camere o commerciali).
- MotionBERT, WHAM e 4DHumans (ricostruzione 3D da una camera): nessun numero trovato sulla caviglia. Sono modelli pesanti, poco adatti al browser.

## 5. Errori dalla prospettiva 2D: camera non allineata e altezza della camera

### Takeaway
Nessuna fonte trovata dà una tabella «gradi di errore per grado di disallineamento». Gli studi concordano che la rotazione del segmento fuori dal piano della camera accorcia la proiezione e sbaglia l'angolo, fino a circa 11° di RMSE al ginocchio in uno squat profondo, e che la posizione della camera va regolata rispetto alle articolazioni su tutti e due gli assi.

### Cited Findings
- Squat profondo: quando la coscia ruota fuori dal piano sagittale la proiezione si accorcia e la flessione del ginocchio viene sottostimata sempre di più con la profondità; RMSE medio di circa 11° al ginocchio, attribuito soprattutto alla distorsione prospettica del 2D — [Frontiers 2026](https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2026.1831625/full)
- L'errore dipende da quanto le articolazioni si spostano nel piano della camera; la camera va sistemata rispetto alla posizione delle articolazioni in x e in y — [Frontiers 2024](https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2024.1335272/full)
- Le cadute di anziani: errori medi assoluti di circa 12° sagittale e frontale con lo strumento migliore; la vista frontale dipende dalla stima della profondità — [PLOS ONE 2025](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0335108)
- Lato rivolto alla camera contro lato nascosto: la variabilità raddoppia circa su ginocchio e anca nascosti — [PMC10635560](https://pmc.ncbi.nlm.nih.gov/articles/PMC10635560/)

### Inferences
- Da geometria (non da una fonte): un angolo proiettato è sbagliato in modo che cresce con il coseno della rotazione; pochi gradi di disallineamento danno errori piccoli su un ginocchio quasi dritto, e crescenti con la flessione e con la rotazione del segmento.
- Indicazioni pratiche da proporre (da verificare con le nostre prove): camera ferma su un appoggio, all'altezza del ginocchio o della metà della tibia per la caviglia (sopra, il piede si vede di scorcio), perpendicolare al piano del movimento, abbastanza lontana da ridurre la prospettiva (con lo zoom 2× invece di avvicinarsi), il lato misurato rivolto alla camera.

### Gaps
- Nessuna tabella dell'errore sull'angolo in funzione del disallineamento o dell'altezza della camera trovata in questa sessione.
- Nessuna indicazione validata sulla distanza e l'altezza della camera per i salti da un solo telefono.
