# Le soglie dei test dal video: ricerca del 17/12/2026

Ste, 17/12: «prova a fare ricerche su questi test e poi decidiamo le soglie». Due ricerche in parallelo, una sulla corsa e una su salti e caviglia, sugli studi veri (niente siti commerciali di «norme»). Qui le soglie proposte, convertite al modo in cui l'app misura, e le fonti. **Decise da Ste il 17/12** («ok perfette, mettiamolo che le valutazioni possono variare da dispositivo, luce, inquadratura, l'importante è l'andamento nel tempo»): nel codice in `SOGLIE_VIDEO` (`lib/testProgressi.ts`), con la frase sull'andamento nel riquadro di ogni test dal video.

Base = tutto quello che sta sotto Intermedio. M = ragazzi, F = ragazze.

## Le soglie proposte

| Test (come lo misura l'app) | Intermedio | Avanzato | PRO | Quanto sono solide |
|---|---|---|---|---|
| Drop jump, RSI = altezza / contatto (m/s) | M 1,50 · F 1,20 | M 1,75 · F 1,40 | M 2,00 · F 1,60 | M media, F bassa |
| Pogo, RSI medio = altezza / contatto (m/s) | M 1,00 · F 0,80 | M 1,25 · F 1,00 | M 1,50 · F 1,20 | medio-bassa |
| Salto su una gamba, il migliore di 3 (cm) | M 17 · F 12 | M 21 · F 15 | M 25 · F 18 | bassa |
| Caviglia al muro, angolo della tibia (°) | 35 | 40 | niente PRO | medio-bassa |
| Atterraggio su una gamba (oscillazione) | niente livelli | | | |
| Accelerazione sui 10 m, dal primo movimento (s) | M 2,28 · F 2,50 | M 2,15 · F 2,36 | M 2,05 · F 2,24 | PRO M media, il resto medio-bassa |
| Velocità lanciata sui 10 m (km/h) | M 28,5 · F 24,0 | M 30,5 · F 26,0 | M 32,0 · F 27,5 | media (F medio-bassa) |

Equilibrio a occhi chiusi e tenute (plank, wall sit, affondo isometrico) si salvano nei test di sempre e hanno già le loro soglie.

## Perché

### Drop jump
Il 1,5 / 2,0 / 2,5 messo il 17/12 era alto: con la formula dell'app (altezza / contatto) i professionisti tedeschi stanno a 2,0-2,1, gli U17 a 1,7-1,8, i dilettanti a 1,6-1,7 ([Keiner 2015](https://www.redalyc.org/pdf/3010/301043403003.pdf), già in `docs/ricerca-test-salto-2026-12.md`). PRO = la media dei professionisti, Avanzato = academy, Intermedio = sotto i dilettanti. Per le ragazze non ci sono valori assoluti nel calcio: × 0,8, come nel pogo.

### Pogo
Il «2,7» dei professionisti (Southey 2023) è tempo di volo / contatto, non altezza / contatto: convertito alla formula dell'app è **1,48-1,55** ([Southey 2023](https://journal.iusca.org/index.php/Journal/article/download/181/252/5036)). Atleti universitari di sport di squadra, pedana: migliori 5 salti 1,29-1,32, media dei salti 2-10 1,17 ([Stratford 2021](https://www.mdpi.com/2673-7078/1/1/1)); la media su tutti i salti è circa il 10 % sotto i migliori 5. Hurling d'élite maschi 1,48-1,59, Gaelic football femminile universitario 1,20-1,22, circa 0,78 dei maschi ([Comyns 2019](https://ray.yorksj.ac.uk/id/eprint/3770/1/IJSPP%20TC%20Accepted%20Version.pdf)). Se un giorno l'app tiene la media dei migliori 5: M 1,10 / 1,35 / 1,65, F 0,90 / 1,10 / 1,30.

### Salto su una gamba
Calciatori di terza divisione spagnola 22-23 ± 3 cm, il 58 % del salto a due gambe ([PMC4885630](https://pmc.ncbi.nlm.nih.gov/articles/PMC4885630)); professionisti del Qatar 18,8 ± 2,3 cm, misurati con un metodo che legge 1-3 cm più basso del tempo di volo ([Read 2023](https://eprints.glos.ac.uk/12786/1/12786-Read-%282023%29-Comparison-of-strength-and-power-characteristics-before-ACL-rupture.pdf)); calciatrici adulte 13,5-14,1 cm dal tempo di volo ([Bishop 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6359266)). **Attenzione:** i 28 e 33 cm dei video di Ste stanno sopra tutti i valori degli studi. O l'app legge alto (atterraggio con il ginocchio piegato, gamba libera che spinge), o Ste salta molto: va controllato prima di fidarsi delle fasce.

### Caviglia
Lo stesso test dà gradi molto diversi a seconda di dove si misura: 44,9° con l'inclinometro 15 cm sotto la tuberosità, 39,0° alla tuberosità, 27,0° con la motion capture 2D, sulle stesse prove ([Hall & Docherty 2017](https://europepmc.org/article/MED/28108266)). La linea dell'app (caviglia-ginocchio) è vicina alla tuberosità e al telefono sulla tibia: adulti sani 38,8 ± 5,2° ([Konor 2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3362988), «normale» 30-50°, 1 cm ≈ 3,6-4,1°, differenza minima reale ~3,7°), academy U19 maschi 36,1 ± 4,8° ([PMC10019731](https://pmc.ncbi.nlm.nih.gov/articles/PMC10019731/)), calciatrici 33,6-35,0° ([PMC12140249](https://pmc.ncbi.nlm.nih.gov/articles/PMC12140249/)). Maschi e femmine quasi uguali (899 adulti, [PubMed 41723909](https://pubmed.ncbi.nlm.nih.gov/41723909/)): una scala sola. 35° è il bordo basso del normale; oltre 40-45° nessuno studio trova un vantaggio, quindi niente PRO. Da confrontare con il telefono sulla tibia su 3-5 ragazzi.

### Atterraggio su una gamba
Nessun livello: i tempi di stabilizzazione si misurano con la pedana, cambiano molto con il metodo di calcolo e reggono poco tra destra e sinistra ([Wikstrom 2005](https://pmc.ncbi.nlm.nih.gov/articles/PMC1323292)); nessuno studio valida l'oscillazione del bacino dal video. Restano il confronto con sé stessi e destra contro sinistra.

### Accelerazione sui 10 m
L'app parte dal primo movimento: le fotocellule danno tempi più bassi di 0,25 s (piede sulla linea), 0,40 s (50 cm dietro), 0,5 s (1 m dietro) ([Weakley 2023](https://eprints.leedsbeckett.ac.uk/id/eprint/9733/); [Haugen 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6655540); [Vescovi & Jovanović 2021](https://www.frontiersin.org/articles/10.3389/fspor.2021.629694/full)). Convertiti al primo movimento: élite norvegese M 2,01 ± 0,05 s, F 2,17 ± 0,06 s (Haugen 2019); club tedesco di vertice M 2,11, F 2,30 ([Baumgart 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6316512/)); 110 dilettanti croati di terza divisione con MySprint (video, dal primo movimento all'anca, il metodo più vicino al nostro) 2,06 ± 0,08 s ([Mitrečić 2025](https://mjssm.me/clanci/MJSSM_March_2025_Mitrecic.pdf)). Nelle soglie ci sono già +0,03-0,05 s perché il bacino parte dietro il primo cinesino. Le fasce sono vicine (0,1 s): a 30 fotogrammi al secondo un fotogramma vale 0,033 s, meglio il migliore di 2-3 prove.

### Velocità lanciata
Professionisti 8,9-9,25 m/s (32-33 km/h), U19 8,8, U17 8,5, dilettanti 8,55-8,67 m/s (30,8-31,2 km/h) (Baumgart 2018; Mitrečić 2025; [Haugen & Seiler](https://statistics.sportsci.org/2015/TH.pdf)); calciatrici 7,4-7,85 m/s (26,6-28,3 km/h) ([Vescovi 2012](https://www.sciencedirect.com/science/article/abs/pii/S1440244012000333)). I 10 m lanciati dopo 20 m di rincorsa stanno l'1-3 % sotto la velocità massima vera. A 30 fps l'errore di un fotogramma vale circa ±1 km/h.

## Dove i dati sono pochi
- Pogo, salto su una gamba e tutte le fasce femminili sotto l'élite sono stime da pochi studi o scalate dai maschi.
- Le misure dal video a 30 fps hanno un errore che può spostare di una fascia (pogo e drop jump soprattutto): le fasce ordinano alla grossa, conta l'andamento di ognuno.
- Prima di fidarsi: salto su una gamba (i numeri di Ste sono alti) e caviglia (confronto con il telefono sulla tibia).
