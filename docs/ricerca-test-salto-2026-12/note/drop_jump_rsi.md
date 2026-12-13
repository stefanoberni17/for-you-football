# Drop jump, reactive strength index (RSI) and ground contact time in football (soccer): measurement, reference values, and use in programming

Research date: 13/12/2026. Scope: what DJ/RSI measures, values in footballers, reliability of smartphone/video methods, drop height, using RSI to prescribe plyometrics and to monitor fatigue, links to sprint/COD/injury.
Note for the writer: several primary PDFs (Springer, BJSM/Kotsifaki 2023, Output Sports tables) could not be opened from this session (network restrictions or image-only tables). Where numbers come only from search snippets this is said explicitly.

## 1. What the drop jump / RSI measures, and the fast vs slow SSC

### Takeaway
RSI = jump height ÷ ground contact time (GCT). It indexes the ability to switch quickly from eccentric to concentric action (fast stretch-shortening cycle, SSC). A DJ counts as a "fast SSC" test only if GCT stays below about 250 ms. Units differ between papers (m/s, mm/ms, or flight time ÷ contact time), so values must be converted before they are compared.

### Cited Findings
- Reactive strength = "the ability to change from an eccentric to a concentric contraction". RSI in practice = jump height ÷ ground contact time. Origin of the metric in applied S&C literature: Flanagan & Comyns 2008, *Strength Cond J* 30:32-38 (cited by Comyns et al.) — [Comyns et al. BASES 2017 abstract](https://ray.yorksj.ac.uk/id/eprint/2669/3/Comyns%20et%20al.%20BASES%202017_0129.pdf); [Comyns et al. 2019, IJSPP 14(9):1200, doi:10.1123/ijspp.2018-0829 (record)](https://pure.ul.ie/en/publications/interday-reliability-and-usefulness-of-a-reactive-strength-index-/)
- Some groups calculate RSI as flight time ÷ contact time instead of jump height ÷ contact time. A high RSI requires enough eccentric strength to control body mass on contact *and* enough propulsive force. Stronger cohorts have higher RSI, with moderate strength-RSI relationships — [Southey et al. 2024, Kinesiology 56(2):198-204, doi:10.26582/k.56.2.2](https://hrcak.srce.hr/file/465730)
- Fast SSC is defined as GCT < 250 ms and slow SSC as > 250 ms. One source recommends a maximum GCT of 250 ms for a drop jump to count as valid — [Southey et al. 2024](https://hrcak.srce.hr/file/465730); search summary of [Keiner 2015 / related youth-soccer papers](https://www.redalyc.org/pdf/3010/301043403003.pdf) and [search result set incl. PMC8488207](https://pmc.ncbi.nlm.nih.gov/articles/PMC8488207) (250 ms cut-off quoted in snippet; original attribution is usually Schmidtbleicher 1992, which I did not open)
- RSI testing is very heterogeneous: "large discrepancies exist concerning testing strategies for RSI", with variation in jump type, box drop height, equation and units — [Jarvis, Turner, Read & Bishop 2022, Sports Med 52:301-330, doi:10.1007/s40279-021-01566-y](https://eprints.glos.ac.uk/10249/1/10249-Read-(2021)-Reactive-strength-index-and-its-associations-with-measures.pdf)
- RSImod (from a CMJ: jump height ÷ time to take-off) is a separate measure, introduced to evaluate any vertical plyometric exercise without a drop. Its reference scales (e.g. NCAA D-I) must not be mixed with DJ-RSI thresholds — [Ebben & Petushek 2010, JSCR (PubMed)](https://pubmed.ncbi.nlm.nih.gov/20634740/); [Sole et al., NCAA D-I RSImod reference scale (PMC6315647)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6315647/)
- Drop jump vs 10/5 repeated jump: in 24 professional Australian (rules) footballers the RSI was similar (DJ 2.46 ± 0.38 vs RJ 2.52 ± 0.43). The DJ, done from 45 cm, had longer GCT (209 ± 30 vs 180 ± 25 ms), longer flight time (500 vs 444 ms), greater impulse and landing RFD, and lower active stiffness. The DJ is therefore the more eccentrically intense task — [Southey et al. 2024](https://hrcak.srce.hr/file/465730)

### Inferences
- In the app, store RSI in m/s (jump height in m ÷ GCT in s; numerically the same as mm/ms). Always store GCT and jump height as well. Two athletes with the same RSI can get there differently: one with short contacts and a modest jump, the other with a big jump and longer contacts.
- If GCT is above ~250 ms, the trial is a slow-SSC drop jump and should not be classed as "reactive". Flag it, or cue "spend as little time on the ground as possible" and repeat.

### Gaps
- I did not open Flanagan & Comyns 2008 or Schmidtbleicher 1992 directly. Their content is cited only through later papers.

## 2. Reference values and classification bands in footballers

### Takeaway
Soccer-specific peer-reviewed DJ-RSI norms are scarce.

| Group | DJ height | RSI (m/s) | Source |
|---|---|---|---|
| German professionals (contact mat) | 24-40 cm | ≈2.0-2.1 | Keiner 2015 |
| U19 | 24-40 cm | ≈1.9-2.0 | Keiner 2015 |
| U17 | 24-40 cm | ≈1.7-1.8 | Keiner 2015 |
| Amateurs | 24-40 cm | ≈1.6-1.7 | Keiner 2015 |
| Turkish youth (11-16 y) post-PHV | 20 cm | ≈1.15 | Cinemre 2020 |
| Turkish youth (11-16 y) post-PHV | 40 cm | ≈1.30 | Cinemre 2020 |
| Professional Australian footballers | 45 cm | ≈2.5 | Southey 2024 |

The commonly quoted bands (<1.5 poor, >2.5 excellent) are practitioner heuristics, not validated norms. I found no sourced "2.0-2.5" band.

### Cited Findings
- **Keiner, Sander, Wirth & Hartmann 2015** — [J Hum Sport Exerc 10(2):563-570, doi:10.14198/jhse.2015.102.03](https://www.redalyc.org/pdf/3010/301043403003.pdf)
  - Sample: 163 German male players, tested on a contact mat at the end of the season. Groups: PRO n=50, 26.1 y; SEMI n=20; AMAT n=21; U19 n=39; U17 n=33. None did periodised strength training.
  - DJ from 24/32/40 cm. Index "LI" = jump height (mm) ÷ contact time (ms) × 100, so RSI (m/s) = LI/100.
  - Values (LI):

    | Group | DJ24 | DJ32 | DJ40 |
    |---|---|---|---|
    | PRO | 203 ± 32 | 213 ± 33 | 210 ± 34 |
    | U19 | 189 ± 34 | 198 ± 47 | 196 ± 45 |
    | SEMI | 187 ± 23 | 186 ± 32 | 191 ± 30 |
    | U17 | 172 ± 26 | 177 ± 25 | 169 ± 28 |
    | AMAT | 157 ± 48 | 168 ± 57 | 162 ± 60 |

  - PRO > U17 and AMAT (d = 0.7-0.9); U19 > AMAT (d = 0.4-0.5); no PRO vs SEMI/U19 difference in the DJ.
  - Test-retest r = 0.85-0.88.
  - Peak index was at 32 cm in most groups, but values were almost flat across 24-40 cm.
- **Cinemre et al. 2020** — [Turk J Sports Med 55(2):148-155, doi:10.5152/tjsm.2020.171](https://journalofsportsmedicine.org/full-text/533/eng)
  - Sample: 108 male youth players aged 11-16 (mean 13-14 y; the paper is inconsistent), grouped by maturity offset. Device: Smart Jump mat (Fusion Sport).
  - Post-PHV values: RSI at 20 cm 1.15 ± 0.34 and at 40 cm 1.30 ± 0.38 (mm/ms). DJ height at 20 cm 29.5 ± 5.0 cm and at 40 cm 30.8 ± 5.1 cm.
  - Pre-PHV DJ height: 22.1 ± 2.9 cm (20 cm drop) and 22.8 ± 3.8 cm (40 cm drop).
  - DJ height rises linearly with maturation. RSI at 40 cm was higher than at 20 cm in mid- and post-PHV players (per search snippet).
  - Contact times and the other groups' values are only in image tables I could not read.
- Elite youth male players (15.7 ± 0.5 y, n=20, 30 cm box) were reported with RSI 0.40 ± 0.07 before and 0.43 ± 0.06 after a soccer-specific fatigue protocol (SAFT90) — [Lehnert et al. 2018, J Hum Kinet 62:33-42, doi:10.1515/hukin-2017-0157](https://pmc.ncbi.nlm.nih.gov/articles/PMC6006546). CAVEAT: 0.40 is implausibly low for m/s. The units (e.g. jump height in m ÷ contact time in ms × something) are not stated on the page I read. This shows why unit checks are needed before comparing with other studies.
- **Professional Australian footballers** (field sport, not soccer), DJ from 45 cm, force plate: RSI 2.46 ± 0.38, GCT 209 ± 30 ms, flight time 500 ± 39 ms (≈ 31 cm jump height by gT²/8) — [Southey et al. 2024](https://hrcak.srce.hr/file/465730)
- **Female footballers:** Doyle, Browne & Horan 2021 (Irish international players: U17 n=24, U19 n=21, Senior n=10) found seniors had higher RSI than U17 (ES 0.97) and U19 (ES 0.85), with trivial U17-U19 differences (ES 0.17). The absolute values were not in the snippets — [Int J Strength Cond 1(1), doi:10.47206/ijsc.v1i1.44 (DOAJ record)](https://doaj.org/article/c10276ffda7d46fda9b5810a9b087c6d); [record](https://lida.sport-iat.de/ta/Record/4069566?lng=de)
- In elite youth female players aged 9-19, DJ RSI was higher in each older group (P < 0.001). Age differences were attributed partly to shorter contact times in reactive jumps — [Jeras, Bovend'Eerdt, McCrum (Maastricht), book chapter, doi:10.4324/9781003375968-15](https://www.taylorfrancis.com/chapters/oa-edit/10.4324/9781003375968-15/open-access-biomechanical-mechanisms-jumping-performance-youth-elite-female-soccer-players-nathalie-jeras-thamar-bovend-eerdt-christopher-mccrum)
- **Normative tables:**
  - The 2024 systematic review of strength/power tests in elite male soccer lists DJ outcomes (height, contact time, RSI) in its test inventory but gives no pooled DJ normative tables. Its normative tables cover isokinetics, Nordic, CMJ and SJ only — [Asimakidis, Mukandi, Beato, Bishop & Turner 2024, Sports Med 54(10):2607-2644, doi:10.1007/s40279-024-02071-8](https://pmc.ncbi.nlm.nih.gov/articles/11467003)
  - A BJSM 2023 paper by Kotsifaki et al. reports normative vertical-jump data (including DJ RSI and contact time) for a large cohort of professional footballers. I could not open it (host blocked) — [Kotsifaki et al. 2023 BJSM (repository)](https://nih.brage.unit.no/nih-xmlui/bitstream/handle/11250/3098559/Kotsifaki%2BBJSM%2B2023%2BPerformance.pdf?sequence=1)
- **Bands:**
  - A practitioner blog gives DJ RSI > 2.5 = "excellent" and < 1.5 = "needs better reactive strength". It derives a DJ estimate as about 3 × CMJ RSImod. This is a heuristic, not a validated norm — [Plantiga blog](https://medium.com/plantiga-blog/the-reactive-strength-index-rsi-cd7a29edca65)
  - Output Sports publishes DJ norms by sex, age band (<18, 18+) and five levels (Developing → Elite), updated 12/12/2025. The numbers are only in images, and drop height and sample are not stated — [Output Sports](https://intercom.help/output-sports/en/articles/13130304-output-normative-data-drop-jump)

### Inferences
- A defensible provisional scale for male footballers on a ~30-40 cm box, using RSI in m/s and derived from Keiner 2015 plus the practitioner heuristics:

  | RSI (m/s) | Reading |
  |---|---|
  | < 1.5 | Low: amateur level or early-maturing youth |
  | 1.5-2.0 | Typical sub-elite / youth academy |
  | 2.0-2.5 | Professional level |
  | > 2.5 | Very high |

  This scale is assembled by me, not published as such. It should be labelled "provisional, to calibrate with our own data".
- Youth values depend strongly on maturation: pre-PHV players sit well below adult ranges (Cinemre post-PHV ≈ 1.15-1.30). Age- or maturation-relative comparisons, and above all comparisons with the player's own history, are more meaningful than adult bands.
- For girls, no absolute DJ-RSI values in footballers were found. The 0.8 ratio used elsewhere in the app for strength is not supported by any DJ-RSI source here.

### Gaps
- No pooled DJ-RSI/GCT norm table for footballers by level, sex and age was found. Kotsifaki 2023 (BJSM) and the Output Sports images are the most likely sources but could not be read.
- No absolute female-footballer DJ-RSI values (only effect sizes).
- No validated source for a "2.0-2.5" band.

## 3. Reliability and validity, including smartphone / video (My Jump) and frame rate

### Takeaway
- Smartphone slow-motion video (My Jump 2) agrees well with force plates for DJ RSI (ICC 0.95-0.98) and jump height, provided the recording is at ≥ 120 fps (studies use 120-240 fps).
- Contact time is the weak component. The error from one frame is ±33 ms at 30 fps, ±17 ms at 60 fps, ±8 ms at 120 fps and ±4 ms at 240 fps. On a ~200 ms contact, 30 fps is not adequate for RSI.
- The flight-time method overestimates jump height when the athlete lands with more flexed knees or ankles than at take-off.

### Cited Findings
- **My Jump 2 vs force plate**, DJ at 20 and 40 cm: near-perfect agreement for RSI (ICC 0.95 at 20 cm, 0.98 at 40 cm). The app significantly underestimated jump height vs the force plate — [Haynes et al. 2019, J Sports Med Phys Fitness, doi:10.23736/S0022-4707.18.08195-1 (accepted manuscript)](https://uhra.herts.ac.uk/id/eprint/7054/1/Haynes_et_al_my_jump_2_app_Accepted_Manuscript.pdf). The frame rate was not visible in the snippet.
- **Young female basketball players** (n=9, 15 y), My Jump 2 at 120 fps (with a 240 fps phone for the inter-device check) vs force plate at 500 Hz, DJ from ~30 cm — [Stojiljković et al. 2024, Front Sports Act Living 6:1362646, doi:10.3389/fspor.2024.1362646](https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2024.1362646/epub)
  - Contact time showed the largest app-force plate difference: 367 vs 385 ms.
  - Test-retest ICC was 0.88 for jump height but only 0.46 (poor-moderate) for contact time.
  - 120 vs 240 fps settings agreed excellently (jump height ICC 0.99, contact time ICC 0.93).
  - Authors: "only the frame rate of a video, which can be either 120 or 240 fps" matters, not the device quality.
- Validation in basketball players: DJ height r = 0.99 and DJ contact time r = 0.98 vs force plate — [search summary, PMC9884043](https://pmc.ncbi.nlm.nih.gov/articles/PMC9884043)
- A South African study found the app overestimated contact time vs the force plate, but still called it a promising low-cost alternative — [SAJSM 37(1)](https://www.scielo.org.za/pdf/sajsm/v37n1/07.pdf) (search snippet only)
- JumpEye video app (search snippet):
  - 77.2-94.1% of take-off/landing events were picked on the same frame across raters, and every disagreement was within one frame.
  - Vs the force plate it overestimated DJ contact time by 5.4 ms and underestimated flight time by 4.4 ms.
  - Source: [Frontiers in Sports and Active Living 2024, fspor.2024.1405118](https://frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2024.1405118/pdf)
- For CMJ jump height with My Jump (video transcoded from 1000 Hz), frame rates above 240 Hz do not substantially improve accuracy — [Biology of Sport 2023, doi:10.5114/biolsport.2023.118023](https://www.termedia.pl/doi/10.5114/biolsport.2023.118023)
- Flight-time method assumptions:
  - The method assumes the centre of mass is at the same height at take-off and landing. Landing with flexed knees or ankles lengthens flight time and inflates height.
  - Contact mats and other flight-time devices overestimate CMJ height by 2-11% vs the force-plate take-off velocity method.
  - A simulation showed that landing in dorsiflexion can overestimate a 30 cm jump by about 18%, and that ~10° ankle differences are hard to see by eye.
  - Take-off and landing detection needs sampling above 100 Hz.
  - Source: [PeerJ 2024, 17704 (PMC11368081)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11368081/); [MDPI Appl Sci 2020, 10(3):776](https://mdpi.com/2076-3417/10/3/776)
- Force-plate reliability references:
  - DJ RSI ICC 0.81 (95% CI 0.61-0.91), CV 4.0%; 10/5 RJ RSI ICC 0.86, CV 3.3% (professional Australian footballers). The SEM did not allow a smallest worthwhile change (SWC) to be detected ("marginal" usefulness) — [Southey et al. 2024](https://hrcak.srce.hr/file/465730)
  - Intraday DJ-RSI reliability in professional basketball — [Markwick et al. 2015, IJSPP 10(4):482-488 (PubMed)](https://pubmed.ncbi.nlm.nih.gov/25394213/)
  - Rebound jump tests in field-sport athletes: ICC ≥ 0.80 — [Comyns et al. 2019 IJSPP](https://pure.ul.ie/en/publications/interday-reliability-and-usefulness-of-a-reactive-strength-index-/)

### Inferences
- Frame-rate arithmetic (my calculation, not a published study): one frame lasts 33.3 ms at 30 fps, 16.7 ms at 60 fps, 8.3 ms at 120 fps and 4.2 ms at 240 fps.
  - Contact time is bounded by two frame-picks (landing and take-off), so the worst-case error is about ±1 frame, up to 2 frames.
  - At 30 fps on a 200 ms contact this is ±17-33% in GCT, so RSI can move by ~0.3-0.7 on an RSI of 2.0. That is larger than the differences between professionals and amateurs.
  - At 60 fps the error is ~±8-17%. At 120 fps it is ~±4-8%. At 240 fps it is ~±2-4%, which is close to force-plate CV (~4%).
- Flight time (~450-550 ms) is less affected in relative terms (±3-7% at 30 fps). Jump height ∝ T², so a 3-7% error in T becomes a ~6-15% error in height.
- Conclusion for a video-based app: drop-jump RSI from 30 fps should be shown as indicative only, with a wide uncertainty band. At least 60 fps (preferably 120-240 fps slow motion) is needed for decisions.
- Sub-frame interpolation of contact events (e.g. from pose estimation) could reduce the error, but no validation of this for DJ was found.
- Strict instructions limit the landing-posture bias: land with straight legs and plantar-flexed ankles, hands on hips, "bounce off the ground". Trials with visibly flexed landings should be discarded.

### Gaps
- No study was found that directly compares DJ contact time / RSI at 30 vs 60 vs 120 vs 240 fps against a force plate. Only CMJ height (120-480 Hz) and a 120 vs 240 fps comparison exist.
- No validation of markerless pose-estimation (e.g. MediaPipe) RSI against force plates was found in this search.

## 4. Choosing drop height (fixed 20-40 cm vs individualized "optimal" height; DJ-RSI vs RSImod)

### Takeaway
- Testing heights are mostly 20, 30 and 40 cm. For youth footballers, 40 cm tracked sprint better than 20 cm.
- In adult players RSI is fairly flat across 24-40 cm.
- For training, an individualized height (the box that maximises RSI, typically somewhere in 10-40 cm) beat a fixed 30 cm box in youth soccer.
- Very young or untrained players gain little from higher boxes, and vertical forces rise.

### Cited Findings
- In adult players, RSI was almost flat across 24/32/40 cm (e.g. PRO 2.03 / 2.13 / 2.10 m/s) — [Keiner et al. 2015](https://www.redalyc.org/pdf/3010/301043403003.pdf)
- In 108 youth soccer players, RSI from 40 cm correlated mainly with 20 m sprint. RSI was higher at 40 cm than at 20 cm in mid- and post-PHV groups. The authors concluded: "40 cm drop height and 20 m sprint distance are more optimal to monitor SSC performance of youth soccer players during maturation" — [Cinemre et al. 2020](https://journalofsportsmedicine.org/full-text/533/eng)
- RCT in youth soccer players: an individualized "optimal" drop height (10-40 cm, chosen to maximise RSI) vs a fixed 30 cm box. The authors recommend the optimal approach "to maximize the effects of plyometric training". Fixed 30 cm is also noted as effective in previous youth-soccer interventions — [Ramírez-Campillo et al., Essex repository 25074](https://repository.essex.ac.uk/25074/) (search snippet; full text not opened)
- Prepubertal boys vs men (untrained, individualized heights at 75-150% of squat-jump height, force plate 1 kHz) — [Bassa et al. 2022, Sports 11(1):1, doi:10.3390/sports11010001](https://pmc.ncbi.nlm.nih.gov/articles/PMC9864797)
  - Contact times were long in this untrained sample: boys ~483-537 ms, men ~406-455 ms. This is a slow SSC.
  - Boys' RSI did not change with height. Men's RSI dropped at 150% of SJ height.
  - Proposed suitable height for children: 75-125% of their squat-jump height, with 125% as a safety limit because vertical ground reaction force rises above it.
  - Children showed no DJ gain over SJ from 20 and 40 cm.
- In general, RSI and jump height may rise with initial increases in box height and then fall. Some studies find no difference between heights — [search summary of PMC9692642 / related](https://pmc.ncbi.nlm.nih.gov/articles/PMC9692642/table/sports-10-00175-t001)
- An elite U15 study measured RSI at 20 cm and at 40 cm as a standard pair — [search summary, PMC9109897](https://pmc.ncbi.nlm.nih.gov/articles/PMC9109897)
- An "optimal RSI" approach (the height that maximises RSI) has been questioned as a variable for choosing drop height — [Universidad del Rosario record, "Optimal reactive strength index: is it an accurate variable to optimize plyometric training?"](https://pure.urosario.edu.co/en/publications/optimal-reactive-strength-index-is-it-an-accurate-variable-to-opt/) (title only)
- The integral RSI (IRSI) normalizes RSI for fall height. A small crossover RCT in national-level jumpers and sprinters (n = 8-10 per group) found IRSI-based plyometrics superior to a traditional program — preliminary evidence — [Biology of Sport 2025 (PMC12884893)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12884893/)
- A DJ from 45 cm imposes more eccentric stress than a 10/5 RJ (higher impulse, landing RFD). Some individuals may not reach their best RSI at a fixed 45 cm — [Southey et al. 2024](https://hrcak.srce.hr/file/465730)

### Inferences
- Practical default for a football app:
  - Test from a 30 cm box (a common household or gym step). Use 40 cm for post-PHV and adult players if available, so that results can be compared with Keiner 2015 and Cinemre 2020.
  - Always record box height, and compare a player only with himself at the same height.
  - Optionally run an "RSI profile" at 20/30/40 cm. Pick the training box at the height with the highest RSI, provided GCT stays < 250 ms. If RSI drops or GCT goes above 250 ms at the higher box, stay lower.
- For prepubertal or untrained players, use low boxes (≤ 20 cm or ~SJ height). Prefer pogo / 10/5 hops over high drops.
- RSImod from a CMJ is a slow-SSC, different measure. It is not interchangeable with DJ-RSI, apart from the rough ×3 heuristic in section 2.

### Gaps
- No football-specific study defining a single best test height for adults was found. Young 1995's "optimal drop height" work was not opened.
- Full text of the youth-soccer "optimal vs fixed height" RCT was not read (effect sizes unknown).

## 5. Using RSI to choose and progress plyometrics, and to monitor fatigue/readiness

### Takeaway
- Plyometric jump training reliably raises RSI.
- Programming by RSI is mostly practitioner logic with thin direct evidence: low RSI → extensive, low-amplitude plyometrics plus strength; high RSI → intensive DJs from higher boxes.
- For fatigue, jump performance after a match usually recovers within ~48 h. RSI may lag behind the CMJ in some data, but findings are inconsistent (one youth study even showed RSI rising after a fatigue protocol). RSI should therefore be one input among several, not a stand-alone readiness gate.

### Cited Findings
- Plyometric jump training improves RSI across the lifespan, more than active / specific-active controls — [Sports Med 2023, doi:10.1007/s40279-023-01825-0](https://link.springer.com/article/10.1007/s40279-023-01825-0) (search summary)
- In adult male athletes, resistance training alone has a very low effect on RSI, so power-type training is needed — [Meta-analysis, PMC9031107](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9031107/)
- A recognised gap is "the lack of individualized volume and intensity prescription based on reactive strength capabilities" — [Biology of Sport 2025 (PMC12884893)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12884893/)
- Practitioner framework (SimpliFaster, coaching guidance, not controlled research):
  - Athletes with low RSI need to work on SSC ability.
  - Athletes with high RSI but low concentric strength need concentric strength work.
  - Loads on overloaded or resisted jumps should stay light.
  - Source: [SimpliFaster, "Practical Methods for Designing Plyometric Progressions Based on RSI"](https://simplifaster.com/articles/designing-plyometric-progressions-rsi/)
- The reactive quality ratio (DJ-RSI ÷ 10/5-RJ-RSI, ICC 0.76, CV 2.96%) has been proposed to pick each athlete's emphasis. Athletes relatively weaker in the DJ may benefit from more low-amplitude extensive plyometrics before intensive drops — [Southey et al. 2024](https://hrcak.srce.hr/file/465730)
- Extensive → intensive progression: hops and skips before drop jumps. The DJ from 45 cm is more eccentrically intense than repeated hops — [Southey et al. 2024](https://hrcak.srce.hr/file/465730) (citing Ebben 2007, 2008, 2011)
- Fatigue and recovery after matches or soccer-specific exercise (search summaries; the primary texts were not all opened):
  - Semi-professional players: jump performance recovered in ~48 h, while perceived fatigue persisted to 72 h — [PMC9610486](https://pmc.ncbi.nlm.nih.gov/articles/PMC9610486)
  - Youth Serie A players: CMJ and fatigue back to baseline at 48 h — [Frontiers in Physiology 2022, 13:911009](https://repository.essex.ac.uk/32939/1/fphys-13-911009.pdf)
  - Elite youth players after training (not a match): CMJ declined at 24 h, while RSI decrements persisted to 48 h — [search summary, PMC12010046](https://pmc.ncbi.nlm.nih.gov/articles/PMC12010046)
  - Squat jump and repeated sprint were back to baseline at 72 h despite elevated biochemical markers. MVC force was −14% post-match and −4% at 48 h, recovered by 72 h — [Frontiers in Physiology 2017, 8:831](https://www.frontiersin.org/articles/10.3389/fphys.2017.00831/pdf)
  - Elite youth players (15.7 y) after SAFT90: RSI increased by 7.5% (0.40 → 0.43, p = 0.001), while leg stiffness was the more sensitive fatigue marker. The authors warn the DJ was not practised during familiarization — [Lehnert et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6006546)
- RSI variability: the DJ-RSI CV was ~4%, and SWC could not be detected reliably in professionals — [Southey et al. 2024](https://hrcak.srce.hr/file/465730)

### Inferences
- A rule set for an app, explicitly provisional, logic-based rather than trial-validated:
  1. **Gate:** only prescribe intensive DJs (from ≥ 30 cm) when DJ-RSI is already "decent" (e.g. ≥ ~1.5 m/s at 30 cm) and GCT is < 250 ms. Otherwise build with pogos, ankle-stiffness hops, skips, low boxes (≤ 20 cm) and strength.
  2. **Progress the box** only if RSI is maintained or rises at the higher box and GCT stays < 250 ms. If RSI falls or GCT exceeds 250 ms, the box is too high.
  3. **High RSI with a low CMJ / strength:** shift the emphasis to strength and slower, concentric-dominant power.
  4. **Low RSI with good strength:** shift to fast-SSC exposure.
- **Readiness:** take a 7-14-day personal baseline. Only treat a drop larger than the measurement noise as meaningful: about 2 × CV, i.e. a drop of more than ~8-10% on force-plate-quality data, and larger with phone video at low fps. Combine it with check-in and RPE.
- **Timing:** avoid intensive DJs in the ~48 h after a full match. This fits the recovery data and existing "after the match" rules.
- RSI rose after fatigue in one study, so a stable or rising RSI does not prove readiness.

### Gaps
- No RCT was found that assigns footballers to plyometric types by baseline RSI.
- No match-specific study of DJ-RSI at 24/48/72 h in adult footballers was opened.
- Thresholds such as "RSI ≥ 1.5 before depth jumps" are coaching convention, not evidence. They are flagged here as inferences.

## 6. Relationship of RSI with sprint, change of direction and injury risk in football

### Takeaway
- Across sports, RSI correlates moderately with acceleration and top speed, and most strongly (large) with change-of-direction speed.
- In youth footballers the RSI-sprint link is present but weakens with maturation.
- No robust football-specific evidence was found that DJ-RSI predicts injury; most injury-related use is in return-to-sport testing.

### Cited Findings
- Meta-analysis of 32 studies — [Jarvis et al. 2022, Sports Med 52:301-330](https://eprints.glos.ac.uk/10249/1/10249-Read-(2021)-Reactive-strength-index-and-its-associations-with-measures.pdf); [manuscript](https://repository.mdx.ac.uk/download/ad67d84d976077369274e2f43607b777037d3e8ebdb97d9964fc7ee18ee31918/577044/RSI%20Meta-Analysis%20-%20Manuscript.pdf)
  - RSI vs acceleration r ≈ −0.43; vs top speed r ≈ −0.33; vs COD speed r ≈ −0.57 (large).
  - Associations with strength and endurance are moderate.
  - Heterogeneity I² = 0-66%, with small-study bias for acceleration and COD.
  - Correlational only.
- Youth soccer (Cinemre 2020):
  - Pre-PHV: RSI at 40 cm correlated moderately with 10/20/30 m sprint.
  - Mid-PHV: RSI at 20 and 40 cm correlated with 20 m sprint.
  - Post-PHV: only RSI at 40 cm correlated with 20 m sprint.
  - The RSI-sprint relationship weakens with maturation.
  - Source: [Cinemre et al. 2020](https://journalofsportsmedicine.org/full-text/533/eng)
- Injury / return to sport:
  - Professional soccer players tested before return to sport after ACL reconstruction were split by isokinetic strength and single-leg DJ RSI — [search summary, Kotsifaki et al. 2023 BJSM](https://nih.brage.unit.no/nih-xmlui/bitstream/handle/11250/3098559/Kotsifaki%2BBJSM%2B2023%2BPerformance.pdf?sequence=1)
  - Single-leg DJ performance depends on testing conditions — [Paul et al. 2023, Glos repository](https://eprints.glos.ac.uk/12862/1/12862%20READ%20Paul%20%282023%29%20Single%20leg%20drop%20jump%20is%20affected%20article.pdf)
- After soccer-specific fatigue, leg stiffness (not RSI) was the most sensitive injury-risk mechanism variable — [Lehnert et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC6006546)

### Inferences
- RSI is a reasonable proxy for "fast-SSC / reactive ability". Improving it plausibly supports COD and acceleration, but the evidence is correlational.
- Single-leg DJ RSI (left vs right) is mainly useful for asymmetry and return-to-play. Present it as information, not as an injury-risk score.

### Gaps
- No prospective study was found linking bilateral DJ-RSI to non-contact injury incidence in footballers.
- No football-specific data on single-leg DJ asymmetry thresholds were extracted.
