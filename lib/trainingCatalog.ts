/**
 * FYF Training — catalogo v0 (catene, test, soglie, bounds, AMRAP).
 *
 * Fonte: docs/training-recap-progressioni.md (metodologia formalizzata con Ste,
 * 26-27 ago 2026). Il catalogo vive in TS per la v0 (come actionsCatalog /
 * palestraCatalog); migra a tabelle Supabase quando il modulo apre agli utenti.
 *
 * GUARDRAIL: il planner LLM può usare SOLO esercizi di questo catalogo, dentro
 * i BOUNDS qui definiti. Il validatore (trainingEngine.validatePlan) applica
 * entrambi — qualunque cosa dica il prompt o chieda l'utente.
 */

export type FasciaLivello = 'B' | 'A' | 'PRO';
export type TestLivello = 'base' | 'intermedio' | 'avanzato' | 'pro';

/**
 * Punteggio 0-100 ANCORATO AI LIVELLI, uguale per tutti i test (v1, v2 campo, palestra):
 * Base 0-40 (da 0 alla soglia intermedio) · Intermedio 40-60 · Avanzato 60-80 · PRO 80-100
 * (100 a un gradino oltre la soglia PRO, cioè PRO + (PRO − avanzato)). Lineare dentro ogni fascia.
 * Così "intermedio" vale ~40-60 su ogni punta del rombo, qualunque sia la scala del test
 * (con la vecchia formula "valore/PRO × 80" un intermedio valeva 13 sul pull e 67 sulla resistenza).
 * `verso: 'min'` = più basso è meglio (tempi): le fasce sono specchiate; sotto il livello base
 * il punteggio scende a 0 a 2× la soglia intermedio.
 */
export function punteggioLivelli(soglie: { intermedio: number; avanzato: number; pro: number }, verso: 'max' | 'min', valore: number): number {
  const { intermedio: i, avanzato: a, pro: p } = soglie;
  const lin = (v: number, lo: number, hi: number, from: number, to: number) => hi === lo ? to : from + (to - from) * Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  let score: number;
  if (verso === 'max') {
    if (valore >= p) score = lin(valore, p, p + Math.max(p - a, 1e-9), 80, 100);
    else if (valore >= a) score = lin(valore, a, p, 60, 80);
    else if (valore >= i) score = lin(valore, i, a, 40, 60);
    else score = lin(valore, 0, i, 0, 40);
  } else {
    if (valore <= p) score = lin(p - valore, 0, Math.max(a - p, 1e-9), 80, 100);
    else if (valore <= a) score = lin(a - valore, 0, a - p, 60, 80);
    else if (valore <= i) score = lin(i - valore, 0, i - a, 40, 60);
    else score = lin(2 * i - valore, 0, i, 0, 40);
  }
  return Math.round(Math.min(100, Math.max(0, score)) * 10) / 10;
}
export type AreaForza = 'spinta' | 'tirata' | 'core' | 'lombari' | AreaGambe;
/** Scala gambe a corpo libero (docs/training-parte-bassa.md, Ste 29/9): quattro catene dal bipodalico al monopodalico. */
export type AreaGambe = 'squat' | 'affondi' | 'rdl' | 'bridge';
export const AREE_GAMBE: AreaGambe[] = ['squat', 'affondi', 'rdl', 'bridge'];
export type AreaTecnica = 'palleggi' | 'muro' | 'conduzione';
export type Area = AreaForza | AreaTecnica | 'laterale' | 'fascia' | 'mobilita';

export interface TrainingExercise {
  id: string;
  nome: string;
  area: Area;
  gradino: number; // posizione nella catena (1 = più facile); per fascia = difficoltà 1-3
  unita: 'reps' | 'secondi' | 'minuti';
  videoUrl?: string;
  note?: string;
  descrizione?: string; // come si esegue: posizione, movimento, errori comuni
  perLato?: boolean; // esecuzione sdoppiata dx/sx (un piede/braccio/occhio per volta)
}

// ─── Catene FISICA ───────────────────────────────────────────────────────────

export const ESERCIZI: TrainingExercise[] = [
  // Spinta (push)
  { id: 'push-1', nome: 'Knee Push-Up', area: 'spinta', gradino: 1, unita: 'reps' , descrizione: "In quadrupedia con le ginocchia a terra e mani poco più larghe delle spalle. Scendi col petto verso il pavimento tenendo il corpo in linea dalla testa alle ginocchia, poi spingi. Errore comune: sedere indietro — il bacino resta in linea." },
  { id: 'push-2', nome: 'Push-Up', area: 'spinta', gradino: 2, unita: 'reps', videoUrl: 'https://youtube.com/shorts/0SlsazXrDyI' , descrizione: "Mani poco più larghe delle spalle, corpo in linea dai talloni alla testa, addome attivo. Petto a terra e braccia distese in cima, gomiti a ~45° dal busto. Errore comune: bacino che cade o si alza." },
  // Ordine della scala (Ste, 15/9): l'arciere INCLINATO viene prima dell'arciere a terra (il rialzo riduce il carico).
  // Gli id restano quelli di sempre: i risultati salvati sono legati all'id, non al gradino.
  { id: 'push-4', nome: 'Incline Archer Push-Up', area: 'spinta', gradino: 3, unita: 'reps' , descrizione: "Mani molto larghe su un rialzo (panca/gradino): scendi spostando il peso su un braccio mentre l'altro si distende di lato. Alterna i lati. L'inclinazione riduce il carico: è il primo passo verso l'arciere a terra." },
  { id: 'push-3', nome: 'Archer Push-Up', area: 'spinta', gradino: 4, unita: 'reps' , descrizione: "Mani molto larghe a terra: scendi spostando il peso su un braccio mentre l'altro si distende di lato. Alterna i lati. Il braccio di lavoro fa quasi tutto, l'altro guida. Prepara il lavoro a un braccio." },
  { id: 'push-5', nome: 'One-Arm Push-Up Negative', area: 'spinta', gradino: 5, unita: 'reps', perLato: true , descrizione: "Un braccio dietro la schiena, piedi larghi: SOLO la discesa, lenta (4-5 secondi), poi rimettiti in posizione con due braccia. Costruisce la forza eccentrica per il piegamento a un braccio. Alterna sempre: una a destra, una a sinistra." },
  { id: 'push-6', nome: 'One-Arm Incline Push-Up', area: 'spinta', gradino: 6, unita: 'reps', perLato: true , descrizione: "Piegamento a un braccio con le mani su un rialzo. Piedi molto larghi, corpo rigido, spalla lontana dall'orecchio. Scendi controllato, spingi senza ruotare il busto. Alterna sempre: una a destra, una a sinistra." },
  { id: 'push-7', nome: 'One-Arm Push-Up', area: 'spinta', gradino: 7, unita: 'reps', perLato: true , descrizione: "Il piegamento a un braccio completo a terra. Piedi larghi, core durissimo, il busto resta parallelo al pavimento: se ruoti vistosamente, torna al gradino prima. Alterna sempre: una a destra, una a sinistra." },
  { id: 'push-8', nome: 'One-Arm Decline Push-Up', area: 'spinta', gradino: 8, unita: 'reps', perLato: true , descrizione: "Piegamento a un braccio con i piedi su un rialzo: più carico sulla spalla. Solo con il gradino precedente pulito. Alterna sempre: una a destra, una a sinistra." },
  // Tirata (pull) — richiede sbarra
  { id: 'pull-1', nome: 'Australian Pull-Up, Knees Bent', area: 'tirata', gradino: 1, unita: 'reps' , descrizione: "Sotto una sbarra bassa (o un tavolo robusto), ginocchia piegate e piedi a terra: tira il petto alla sbarra tenendo il corpo in linea, scendi controllato." },
  { id: 'pull-2', nome: 'Australian Pull-Up, Straight Legs', area: 'tirata', gradino: 2, unita: 'reps' , descrizione: "Come sopra ma con le gambe tese e i talloni a terra: più corpo da tirare. Scapole attive, bacino in linea." },
  { id: 'pull-3', nome: 'Slow Negative Pull-Up (5")', area: 'tirata', gradino: 3, unita: 'reps' , descrizione: "Salta o aiutati per portare il mento sopra la sbarra, poi SOLO la discesa: 5 secondi controllati fino a braccia distese. È l'esercizio che costruisce il primo pull-up." },
  { id: 'pull-4', nome: 'Assisted Pull-Up (Band or Support)', area: 'tirata', gradino: 4, unita: 'reps' , descrizione: "Pull-up con un elastico sotto i piedi/ginocchia o un piede su un appoggio. L'aiuto va scelto per riuscire a fare le reps con forma pulita, non facile." },
  { id: 'pull-5', nome: 'Pull-Up', area: 'tirata', gradino: 5, unita: 'reps', videoUrl: 'https://youtube.com/shorts/SupJzuKhp54' , descrizione: "Dalla sospensione completa, tira finché il mento supera la sbarra e scendi fino a braccia distese. Niente slancio (kipping): sale il petto, non le ginocchia." },
  { id: 'pull-6', nome: 'Wide-Grip Pull-Up', area: 'tirata', gradino: 6, unita: 'reps' , descrizione: "Presa ben oltre le spalle: più lavoro di dorsali, meno di braccia. Range completo, discesa controllata." },
  { id: 'pull-7', nome: 'Archer Pull-Up', area: 'tirata', gradino: 7, unita: 'reps' , descrizione: "Un braccio tira, l'altro resta teso di lato sulla sbarra a guidare. Sali verso il braccio di lavoro. Alterna i lati." },
  { id: 'pull-8', nome: 'Typewriter / Full Moon Pull-Up', area: 'tirata', gradino: 8, unita: 'reps' , descrizione: "Sali da un lato (archer), trasla il mento lungo la sbarra fino all'altro braccio e scendi da lì. Fluido, senza cadere nel mezzo." },
  { id: 'pull-9', nome: 'Assisted One-Arm Pull-Up', area: 'tirata', gradino: 9, unita: 'reps', perLato: true , descrizione: "Un braccio sulla sbarra, l'altro afferra il polso o un asciugamano appeso: riduce gradualmente l'aiuto verso il one-arm." },
  { id: 'pull-10', nome: 'One-Arm Pull-Up', area: 'tirata', gradino: 10, unita: 'reps', perLato: true , descrizione: "La trazione a un braccio completa. Solo con i gradini precedenti consolidati: spalla attiva, niente strattoni." },
  // Core
  { id: 'core-1', nome: 'Knee Plank', area: 'core', gradino: 1, unita: 'secondi' , descrizione: "Gomiti sotto le spalle, ginocchia a terra, corpo in linea dalle ginocchia alla testa. Addome e glutei attivi, niente affossamento lombare." },
  { id: 'core-2', nome: 'Plank', area: 'core', gradino: 2, unita: 'secondi' , descrizione: "Gomiti sotto le spalle, piedi a terra, corpo in linea dai talloni alla testa. Spingi i gomiti nel pavimento, addome duro. Se il bacino cade, la serie è finita." },
  { id: 'core-3', nome: 'Long-Lever Plank (Hands Forward)', area: 'core', gradino: 3, unita: 'secondi' , descrizione: "Plank a braccia tese, poi cammina con le mani sempre più avanti rispetto alle spalle: più la leva si allunga, più il core lavora. Fermati dove tieni la forma." },
  { id: 'core-4', nome: 'Plank with Opposite Arm and Leg Raised', area: 'core', gradino: 4, unita: 'secondi', perLato: true , descrizione: "Dal plank, solleva un braccio e la gamba opposta e TIENI la posizione senza ruotare il bacino. Metà tenuta per lato." },
  { id: 'core-5', nome: 'Hollow Hold, Knees Bent', area: 'core', gradino: 5, unita: 'secondi' , descrizione: "Sdraiato a pancia in su: lombari INCOLLATE a terra, spalle e gambe sollevate, ginocchia piegate. Se le lombari si staccano, piega di più le ginocchia." },
  { id: 'core-6', nome: 'Hollow Hold', area: 'core', gradino: 6, unita: 'secondi', videoUrl: 'https://youtube.com/shorts/zTiwvx20mYc' , descrizione: "Come sopra ma con gambe tese e braccia dietro la testa: corpo a banana, lombari sempre a terra. La posizione chiave della ginnastica." },
  { id: 'core-7', nome: 'Hollow Rocks', area: 'core', gradino: 7, unita: 'reps' , descrizione: "Dalla hollow, dondola avanti e indietro TENENDO la forma rigida: il movimento nasce dal dondolio, non da spinte. 1 dondolio = 1 rep." },
  { id: 'core-8', nome: 'Dragon Flag Negative', area: 'core', gradino: 8, unita: 'reps' , descrizione: "Sdraiato, mani aggrappate dietro la testa: gambe e bacino sollevati in verticale, poi SOLO la discesa lenta del corpo teso. Avanzato: serve la hollow consolidata." },
  // Lombari / catena posteriore
  { id: 'lomb-1', nome: 'Superman Hold', area: 'lombari', gradino: 1, unita: 'secondi' , descrizione: "A pancia in giù, braccia avanti: solleva insieme braccia, petto e gambe e TIENI. Guarda il pavimento (collo neutro), non strafare con l'altezza." },
  { id: 'lomb-2', nome: 'Alternating Superman', area: 'lombari', gradino: 2, unita: 'reps' , descrizione: "Come il superman ma alternando: braccio destro + gamba sinistra su, poi cambio. Movimento controllato, senza rimbalzare. 1 cambio = 1 rep." },
  { id: 'lomb-3', nome: 'Swimmers', area: 'lombari', gradino: 3, unita: 'secondi' , descrizione: "Dal superman, piccoli battiti alternati di braccia e gambe come nuotando. Il busto resta sollevato per tutta la durata." },
  { id: 'lomb-4', nome: 'Arch Hold', area: 'lombari', gradino: 4, unita: 'secondi' , descrizione: "A pancia in giù, braccia lungo i fianchi o avanti: massima estensione tenuta, corpo ad arco. Più intensa del superman." },
  { id: 'lomb-5', nome: 'Arch Rocks', area: 'lombari', gradino: 5, unita: 'reps' , descrizione: "Dall'arch hold, dondola avanti e indietro tenendo il corpo rigido in estensione. 1 dondolio = 1 rep." },
  // lomb-6 (ponte glutei a una gamba) dal 30/9 è il gradino 3 della catena bridge (scala gambe): l'id resta, i risultati salvati seguono l'id.
  // ─── Scala gambe a corpo libero (docs/training-parte-bassa.md, Ste 29/9: "squat, affondi, rdl, bridge e tutte le progressioni") ───
  // Le quantità sono PER LATO dove l'esercizio è per lato. Gli esercizi senza video sono da registrare (docs/training-video-da-registrare.md).
  // Squat (ginocchio): bipodalico → pistol
  { id: 'squat-1', nome: 'Bodyweight Squat', area: 'squat', gradino: 1, unita: 'reps', descrizione: "Piedi larghi come le spalle, talloni a terra: scendi sotto il parallelo (anca più bassa del ginocchio) con la schiena neutra, poi spingi. Ritmo 2\" giù, 1\" su. Errore comune: talloni che si alzano o ginocchia che cedono in dentro." },
  { id: 'squat-2', nome: 'Paused Squat (3" at the Bottom)', area: 'squat', gradino: 2, unita: 'reps', descrizione: "Come lo squat, ma in basso ti fermi 3 secondi senza rimbalzare e senza perdere la schiena, poi risali. La pausa toglie l'aiuto dell'elastico dei muscoli: conta solo la forza." },
  { id: 'squat-3', nome: 'Box Pistol Squat', area: 'squat', gradino: 3, unita: 'reps', perLato: true, descrizione: "Dietro di te una panca o una sedia. Su una gamba, l'altra distesa avanti: siedi controllato, tocca e riparti senza slancio. Il ginocchio resta in linea con il piede. Reps per lato." },
  { id: 'squat-4', nome: 'Assisted Pistol Squat', area: 'squat', gradino: 4, unita: 'reps', perLato: true, descrizione: "Una mano a un palo, alla porta o a un elastico SOLO per l'equilibrio, non per tirarti su. Scendi fino in fondo su una gamba con l'altra distesa avanti, risali spingendo. Reps per lato." },
  { id: 'squat-5', nome: 'Pistol Squat', area: 'squat', gradino: 5, unita: 'reps', perLato: true, videoUrl: 'https://www.youtube.com/watch?v=sCTHnqLXepk', descrizione: "Squat completo su una gamba, l'altra distesa avanti, braccia avanti per bilanciare. Tallone a terra, discesa controllata, risalita senza appoggi. Reps per lato." },
  { id: 'squat-6', nome: 'Elevated or Weighted Pistol Squat', area: 'squat', gradino: 6, unita: 'reps', perLato: true, descrizione: "Pistol con il tallone su un gradino (la gamba libera scende più in basso del piede d'appoggio) oppure con una zavorra di 8-12 kg tenuta al petto. Solo con il pistol pulito. Reps per lato." },
  // Affondi (split stance: anca e ginocchio)
  { id: 'aff-1', nome: 'Lunge in Place', area: 'affondi', gradino: 1, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/watch?v=ruFaw3pDMGQ', descrizione: "Un passo avanti, scendi finché il ginocchio dietro sfiora terra, busto dritto, poi spingi col tallone davanti e torna in piedi. Reps per lato." },
  { id: 'aff-2', nome: 'Walking Lunge', area: 'affondi', gradino: 2, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/watch?v=kAnLd3sRhmA', descrizione: "Come gli affondi, ma avanzi a ogni passo invece di tornare indietro: più equilibrio e più lavoro sull'anca. Reps per lato." },
  { id: 'aff-3', nome: 'Controlled Reverse Lunge (2")', area: 'affondi', gradino: 3, unita: 'reps', perLato: true, descrizione: "Passo INDIETRO, scendi in 2 secondi finché il ginocchio sfiora terra, senza appoggiarlo, e risali dalla gamba davanti. Il controllo nella discesa è l'esercizio." },
  { id: 'aff-4', nome: 'Bodyweight Bulgarian Split Squat', area: 'affondi', gradino: 4, unita: 'reps', perLato: true, videoUrl: 'https://www.youtube.com/watch?v=YtzdcxjEb8s', descrizione: "Piede dietro su una panca o un rialzo, l'altro avanti: scendi dritto finché la coscia davanti è parallela, poi spingi. Il busto resta verticale. Reps per lato." },
  { id: 'aff-5', nome: 'ATG Split Squat', area: 'affondi', gradino: 5, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/watch?v=a0iGmxKW4_0', descrizione: "Affondo profondo: il ginocchio davanti va oltre la punta del piede e il polpaccio tocca la coscia, il tallone resta a terra. Lento, ampiezza completa. Reps per lato." },
  { id: 'aff-6', nome: 'ATG Lunge', area: 'affondi', gradino: 6, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/watch?v=WGePf1hZ7_I', descrizione: "Lo split squat profondo con il passo: a ogni rep parti in piedi, fai il passo, scendi fino in fondo e torni. Reps per lato." },
  { id: 'aff-7', nome: 'Shrimp Squat', area: 'affondi', gradino: 7, unita: 'reps', perLato: true, descrizione: "Su una gamba, l'altra piegata dietro e tenuta con la mano: scendi finché il ginocchio dietro sfiora terra, risali senza appoggi. Il pistol della catena posteriore. Reps per lato." },
  // RDL (catena posteriore ALTA: anca, glutei, femorali vicino al gluteo) — solo hinge (Ste: il Nordic va con i bridge)
  { id: 'rdl-1', nome: 'Bodyweight Romanian Deadlift', area: 'rdl', gradino: 1, unita: 'reps', descrizione: "In piedi, ginocchia appena piegate: inclina il busto in avanti spingendo il sedere indietro, le mani scendono lungo le cosce, schiena neutra, finché senti tirare dietro le cosce, poi risali spingendo l'anca avanti. Ritmo 2\" giù, 1\" su." },
  { id: 'rdl-2', nome: 'Kickstand RDL', area: 'rdl', gradino: 2, unita: 'reps', perLato: true, descrizione: "Un piede avanti che lavora, la punta dell'altro appoggiata dietro solo per l'equilibrio: fai il hinge caricando la gamba davanti. Reps per lato." },
  { id: 'rdl-3', nome: 'Single-Leg RDL', area: 'rdl', gradino: 3, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/watch?v=Do1KR00uAqc', descrizione: "Su una gamba: inclina il busto avanti mentre l'altra gamba sale dietro in linea con la schiena, bacino dritto (non si apre), torna su controllando. Reps per lato." },
  { id: 'rdl-4', nome: 'Single-Leg RDL with Towel', area: 'rdl', gradino: 4, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/shorts/_0TsEKkUqGw', descrizione: "Single leg RDL con l'avampiede che stringe un asciugamano: il piede lavora per stabilizzare mentre l'anca fa il movimento. Reps per lato." },
  { id: 'rdl-5', nome: 'Single-Leg RDL, Knee Bent', area: 'rdl', gradino: 5, unita: 'reps', perLato: true, descrizione: "Single leg RDL con il ginocchio d'appoggio più piegato: il gluteo lavora di più e l'equilibrio è più difficile. Reps per lato." },
  { id: 'rdl-6', nome: 'Deficit Single-Leg RDL', area: 'rdl', gradino: 6, unita: 'reps', perLato: true, descrizione: "Piede d'appoggio su un rialzo: la mano scende sotto il livello del piede, ampiezza completa, schiena sempre neutra. Solo con il single leg RDL pulito. Reps per lato." },
  // Bridge (catena posteriore BASSA: glutei e femorali vicino al ginocchio, fino al Nordic)
  { id: 'bridge-1', nome: 'Glute Bridge', area: 'bridge', gradino: 1, unita: 'reps', descrizione: "A pancia in su, ginocchia piegate e piedi a terra: spingi il bacino in alto con i talloni fino a fare una linea spalle-anca-ginocchia, stringi i glutei in cima, scendi controllato. Ritmo 2\" giù, 1\" su." },
  { id: 'bridge-2', nome: 'Glute Bridge with 3" Hold at the Top', area: 'bridge', gradino: 2, unita: 'reps', descrizione: "Come il glute bridge, ma in cima tieni 3 secondi con i glutei strettissimi prima di scendere. Niente iperestensione della schiena." },
  { id: 'lomb-6', nome: 'Single-Leg Glute Bridge', area: 'bridge', gradino: 3, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/shorts/FQPEqDy8IBI' , descrizione: "A pancia in su, un piede a terra e l'altra gamba tesa: spingi il bacino in alto col tallone, stringi il gluteo in cima, scendi controllato. Reps per lato." },
  { id: 'bridge-4', nome: 'Single-Leg Hip Thrust, Shoulders Elevated', area: 'bridge', gradino: 4, unita: 'reps', perLato: true, descrizione: "Spalle appoggiate a una panca o al divano, un piede a terra e l'altra gamba sollevata: spingi il bacino in alto fino alla linea spalle-ginocchio, mento basso, scendi controllato. Reps per lato." },
  { id: 'bridge-5', nome: 'Single-Leg Hamstring Bridge, Heel Elevated', area: 'bridge', gradino: 5, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/shorts/1Mb78dXSxso', descrizione: "A pancia in su, un tallone su un rialzo (panca, gradino) e la gamba quasi tesa: spingi il bacino in alto col tallone. Il ginocchio lavora: senti il femorale, non la schiena. Reps per lato." },
  { id: 'bridge-6', nome: 'Eccentric Single-Leg Hamstring Bridge', area: 'bridge', gradino: 6, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/shorts/pvz1imwG2hM', note: 'Mai a meno di 3 giorni dalla partita.', descrizione: "Dal hamstring bridge sul rialzo: sali con due gambe, poi SOLO la discesa su una gamba, lenta (4-5 secondi). Costruisce il Nordic. Reps per lato." },
  { id: 'bridge-7', nome: 'Nordic Hamstring (Eccentric)', area: 'bridge', gradino: 7, unita: 'reps', videoUrl: 'https://youtube.com/shorts/Wx_d0y8iGxM', note: 'Mai a meno di 3 giorni dalla partita.', descrizione: "In ginocchio, caviglie bloccate (un compagno o sotto un mobile): scendi in avanti frenando con i femorali il più a lungo possibile, corpo in linea, poi ti fermi con le mani e torni su aiutandoti. Solo la discesa conta." },
  { id: 'bridge-8', nome: 'Nordic Hamstring Curl', area: 'bridge', gradino: 8, unita: 'reps', videoUrl: 'https://youtube.com/watch?v=Wx_d0y8iGxM', note: 'Mai a meno di 3 giorni dalla partita.', descrizione: "Il Nordic con la risalita: scendi frenando fino a terra e risali con i soli femorali, senza spinta delle mani. Il vertice della catena posteriore." },
  // Laterale / obliqui — nei circuiti, 1-2 per volta, non in tutte le sedute
  { id: 'lat-1', nome: 'Knee Side Plank', area: 'laterale', gradino: 1, unita: 'secondi', perLato: true , descrizione: "Su un gomito e le ginocchia, corpo in linea: solleva il bacino e tieni. Il fianco lavora. Metà tenuta per lato." },
  { id: 'lat-2', nome: 'Side Plank', area: 'laterale', gradino: 2, unita: 'secondi', perLato: true, videoUrl: 'https://youtube.com/shorts/MdrinUXALJQ' , descrizione: "Su un gomito e il bordo esterno del piede, corpo in linea dalla testa ai piedi: bacino alto, spalla lontana dall'orecchio. Metà tenuta per lato." },
  { id: 'lat-3', nome: 'Side Plank with Leg Abduction', area: 'laterale', gradino: 3, unita: 'secondi', perLato: true , descrizione: "Dal plank laterale, solleva anche la gamba libera verso l'alto e tieni: fianco e anca lavorano insieme." },
  { id: 'lat-4', nome: 'Copenhagen Plank, Knee Bent', area: 'laterale', gradino: 4, unita: 'secondi', perLato: true, videoUrl: 'https://youtube.com/shorts/9pLQwT8RuUc', note: 'Impegnativo sugli adduttori: mai il giorno prima della partita.' , descrizione: "Fianco a una panca/sedia: il GINOCCHIO della gamba sopra appoggia sul rialzo, corpo in linea sospeso. Adduttori sotto carico: entra graduale, mai a freddo." },
  { id: 'lat-5', nome: 'Copenhagen Plank, Straight Leg', area: 'laterale', gradino: 5, unita: 'secondi', perLato: true, note: 'Mai il giorno prima della partita.' , descrizione: "Come sopra ma con il PIEDE (gamba tesa) sul rialzo: molto più carico sugli adduttori. Solo con il gradino precedente pulito." },
  { id: 'lat-6', nome: 'Russian Twist / Controlled Rotations', area: 'laterale', gradino: 6, unita: 'reps' , descrizione: "Seduto, busto inclinato indietro, piedi a terra (o sollevati per aumentare): ruota il busto controllando il movimento da un lato all'altro. 1 rotazione completa = 1 rep. Niente strappi." },
  // Skip di chiusura della scala gambe (Ste, 29/9: "i B-skip come esercizi finali a completamento"): tecnica di corsa, non pliometria
  { id: 'skip-b', nome: 'B-Skip', area: 'fascia', gradino: 2, unita: 'secondi', descrizione: "Come l'A-skip (ginocchio alto, avampiede), ma in cima la gamba si distende avanti e poi \"graffia\" il terreno tornando sotto il bacino. Ritmo controllato, contatti leggeri, braccia che accompagnano. Sul posto o in avanzamento lento." },
  { id: 'skip-b-corsa', nome: 'B-Skip into Run', area: 'fascia', gradino: 3, unita: 'secondi', descrizione: "B-skip in avanzamento per il tempo indicato, poi 20 metri di corsa sciolta che nasce dallo skip: il piede continua a graffiare sotto il bacino. Mai il giorno dopo la partita." },
  // Fascia — piede/caviglia (binario parallelo, prevenzione)
  { id: 'fascia-towel-curls', nome: 'Towel Curls', area: 'fascia', gradino: 1, unita: 'secondi', videoUrl: 'https://youtube.com/shorts/qW8YXLmdke0' , descrizione: "In piedi, avampiede su un asciugamano: 'arriccia' le dita come per accorciare la pianta del piede, trascinando l'asciugamano. Lento e completo." },
  { id: 'fascia-toes-updown', nome: 'Toes Up/Down', area: 'fascia', gradino: 1, unita: 'secondi', videoUrl: 'https://youtube.com/shorts/1_TtKlvDeqk' , descrizione: "In piedi: solleva solo le dita tenendo l'avampiede a terra, poi solo l'avampiede tenendo le dita. Controllo, non velocità." },
  { id: 'fascia-toes-updown-2', nome: 'Toes Up/Down 2', area: 'fascia', gradino: 1, unita: 'secondi', videoUrl: 'https://youtube.com/shorts/JctaRd1xxng' },
  { id: 'fascia-toe-bounces', nome: 'Toe Bounces', area: 'fascia', gradino: 2, unita: 'secondi', videoUrl: 'https://youtube.com/shorts/rleHrcL6teA' , descrizione: "Saltelli piccoli e rapidi sull'avampiede, tallone che NON tocca terra, caviglia rigida come una molla. Rimbalzo, non salto." },
  { id: 'fascia-towel-slrdl', nome: 'Single-Leg RDL on Towel (FY)', area: 'fascia', gradino: 2, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/shorts/_0TsEKkUqGw' , descrizione: "In equilibrio su una gamba con l'avampiede che tiene un asciugamano: inclinati avanti col busto (schiena dritta) e torna su. Il piede lavora per stabilizzare." },
  { id: 'fascia-towel-8', nome: 'Figure-8 on Towel (FY)', area: 'fascia', gradino: 2, unita: 'reps', perLato: true, videoUrl: 'https://youtube.com/shorts/V805vZi3rLs' , descrizione: "Sul posto, su una gamba: disegna un 8 col piede libero mentre il piede a terra (su asciugamano) stabilizza." },
  { id: 'fascia-sl-toe-bounces', nome: 'Single-Leg Toe Bounces', area: 'fascia', gradino: 3, unita: 'secondi', perLato: true, videoUrl: 'https://youtube.com/shorts/V5SVWUH1_50' , descrizione: "Toe bounces su una gamba sola: stessa molla, doppio lavoro di caviglia e piede. Metà durata per lato." },
  { id: 'fascia-iso-runner', nome: 'Isometric Runner Hold', area: 'fascia', gradino: 3, unita: 'secondi', perLato: true, videoUrl: 'https://youtube.com/shorts/nvENLHoWSR4' , descrizione: "Posizione di affondo/corsa tenuta isometrica: piede avanti carico, caviglia e piede stabilizzano. Metà tenuta per lato." },
  { id: 'fascia-sl-runner', nome: 'Single-Leg Runner on Towel', area: 'fascia', gradino: 3, unita: 'secondi', perLato: true, videoUrl: 'https://youtube.com/shorts/_0TsEKkUqGw' , descrizione: "Su una gamba (avampiede su asciugamano), l'altra si muove avanti-dietro come nella corsa: il piede a terra lavora per non perdere l'equilibrio." },
  // Tecnica — Palleggi
  { id: 'pall-1', nome: 'Laces Juggling, Alternating Feet', area: 'palleggi', gradino: 1, unita: 'minuti' , descrizione: "Palleggia alternando i due collo-piede. Caviglia bloccata, punta leggermente verso l'alto, palla sotto l'altezza del petto. Se cade, riparti e continua il conteggio cumulativo." },
  { id: 'pall-2', nome: 'Laces Juggling, Left Only / Right Only', area: 'palleggi', gradino: 2, unita: 'minuti', perLato: true , descrizione: "Solo un piede per volta: prima tutte le reps col sinistro, poi col destro. Il piede debole avrà bisogno di più pazienza — è il punto." },
  { id: 'pall-3', nome: 'Inside Juggling (Also One Foot Only)', area: 'palleggi', gradino: 3, unita: 'minuti' , descrizione: "Palleggi con l'interno del piede: tocchi corti e palla bassa. Alterna e poi isola sx/dx." },
  { id: 'pall-4', nome: 'Juggling Pyramid / Combos', area: 'palleggi', gradino: 4, unita: 'minuti', note: 'Collo sx, coscia sx, testa, coscia dx, collo dx = 1 ripetizione.' , descrizione: "La sequenza: collo sx → coscia sx → testa → coscia dx → collo dx = 1 ripetizione. Fluida, senza fretta tra i tocchi." },
  { id: 'pall-5', nome: 'Juggling Below the Knee / Above the Hips', area: 'palleggi', gradino: 5, unita: 'minuti' , descrizione: "Controllo dell'altezza: una serie con OGNI tocco sotto il ginocchio (tocchi rapidi), una con ogni tocco sopra il bacino (tocchi dosati)." },
  { id: 'pall-6', nome: 'One-Foot Juggling / Raised Leg', area: 'palleggi', gradino: 6, unita: 'minuti', perLato: true , descrizione: "Palleggia con un solo piede senza mai appoggiare a terra la gamba che palleggia (gamba sospesa). Equilibrio e dosaggio." },
  { id: 'pall-7', nome: 'Head-Only Juggling', area: 'palleggi', gradino: 7, unita: 'minuti' , descrizione: "Solo di testa: fronte, ginocchia morbide, occhi sulla palla. Piccoli aggiustamenti coi passi." },
  { id: 'pall-8', nome: 'Juggling with One Eye Closed (Left/Right)', area: 'palleggi', gradino: 8, unita: 'minuti', perLato: true , descrizione: "Palleggia con un occhio chiuso (poi cambia): la percezione di profondità cambia, i tocchi devono adattarsi. 1 minuto per occhio." },
  { id: 'pall-9', nome: 'Juggling Ball and Tennis Ball', area: 'palleggi', gradino: 9, unita: 'minuti' , descrizione: "Alterna palla normale e pallina da tennis: la pallina non perdona tocchi sporchi. Torna alla palla e sembrerà enorme." },
  { id: 'pall-10', nome: 'Advanced Juggling (Cone) / Freestyle Three Cones', area: 'palleggi', gradino: 10, unita: 'minuti' , descrizione: "Palleggi avanzati: lancia la palla in alto, raccogli/riposiziona un cinesino e riprendi il palleggio (1 rep). Oppure freestyle attorno a 3 conetti senza far cadere la palla." },
  // Tecnica — Muro
  { id: 'muro-1', nome: 'Wall Volleys: Two Touches (Left/Right/Free)', area: 'muro', gradino: 1, unita: 'minuti' , descrizione: "Fronte al muro a 2-3 metri: passaggio, controllo (1 tocco), passaggio. Alterna i piedi e i tipi di controllo. Tocco pulito prima della velocità." },
  { id: 'muro-2', nome: 'Wall Volleys: One Touch (Inside, Free)', area: 'muro', gradino: 2, unita: 'minuti' , descrizione: "Di prima, un tocco solo: la palla torna al muro senza controllo. Interno piede, corpo dietro la palla." },
  { id: 'muro-3', nome: 'Wall Volleys: Two Touches, First Touch with Laces', area: 'muro', gradino: 3, unita: 'minuti' , descrizione: "Due tocchi dove il PRIMO è di collo (stop al volo o damped), il secondo è il passaggio. Ammorbidisci il primo tocco." },
  { id: 'muro-4', nome: 'Wall Passes: Stop (Opening or Sole) and Pass', area: 'muro', gradino: 4, unita: 'minuti' , descrizione: "Stop orientato: controlla ad aprire (interno, corpo che si gira) o di suola, poi passa. Il primo tocco ti deve già mettere in posizione per il secondo." },
  { id: 'muro-5', nome: 'One-Touch Wall Passes (Count in 2 Minutes)', area: 'muro', gradino: 5, unita: 'minuti', note: 'A ~5 metri dal muro, conta i passaggi.' , descrizione: "A 5 metri, passaggi di prima alternando i piedi: conta quanti in 2 minuti. È anche il tuo test — stessa distanza ogni volta." },
  { id: 'muro-6', nome: 'Wall Volleys in the Air (Two Touches / One Touch)', area: 'muro', gradino: 6, unita: 'minuti' , descrizione: "Tutto al volo: la palla non tocca mai terra. Due tocchi (controllo al volo + passaggio) o un tocco secco." },
  { id: 'muro-7', nome: 'Wall Passes 5-10 m: High and Low', area: 'muro', gradino: 7, unita: 'minuti' , descrizione: "Varia la distanza dal muro (5-10 mt) e l'altezza dei passaggi (rasoterra e alti): dosaggio della forza e primo controllo su traiettorie diverse." },
  { id: 'muro-8', nome: 'Wall Passes with One Eye Closed (Game Vision)', area: 'muro', gradino: 8, unita: 'minuti' , descrizione: "Passaggi con un occhio chiuso, o con l'esercizio dei colori (telefono che mostra un colore → risposta di gioco): il controllo diventa automatico mentre la testa guarda altrove." },
  { id: 'muro-9', nome: 'Wall Passes Under Pressure', area: 'muro', gradino: 9, unita: 'minuti' , descrizione: "Tira la palla forte o su superfici irregolari: controlli 'sporchi' da domare. Il gioco vero è così." },
  // Tecnica — Conduzione / Ball mastery (servono cinesini)
  { id: 'cond-1', nome: 'Slalom: Inside Only', area: 'conduzione', gradino: 1, unita: 'reps' , descrizione: "7-8 cinesini vicini (due piedi tra ognuno): slalom solo con l'interno dei piedi. Tocco pulito, testa che si alza man mano. 1 andata+ritorno + allungo di 10m = 1 rep." },
  { id: 'cond-2', nome: 'Slalom: Outside Only', area: 'conduzione', gradino: 2, unita: 'reps' , descrizione: "Stesso slalom ma solo con l'esterno: più velocità del gesto, palla vicina." },
  { id: 'cond-3', nome: 'Slalom: Right Only / Left Only', area: 'conduzione', gradino: 3, unita: 'reps', perLato: true , descrizione: "Slalom con un piede solo (tutto dx, poi tutto sx): visione periferica, sguardo 2-3 metri avanti, non sulla palla." },
  { id: 'cond-4', nome: 'Slalom: Inside and Sole', area: 'conduzione', gradino: 4, unita: 'reps' , descrizione: "Slalom alternando interno e suola: la suola frena e cambia linea, l'interno spinge." },
  { id: 'cond-5', nome: '10 m Dribble and Change of Direction (Sole/Outside/Cruyff)', area: 'conduzione', gradino: 5, unita: 'reps', perLato: true , descrizione: "Conduci palla 10 metri al 60-80% e cambia direzione a 180°: prima con la suola, poi con l'esterno, poi col Cruyff turn. 5 reps per piede e per tipo di cambio." },
  { id: 'cond-6', nome: 'Box Dribbling, Low Intensity', area: 'conduzione', gradino: 6, unita: 'minuti' , descrizione: "In un quadrato di 4 cinesini (2-3 metri di lato): conduci, girati, dribbla a bassa intensità, prova finte di corpo. La palla non esce mai dal box." },
  { id: 'cond-7', nome: 'Box Dribbling, Alternating Intensity', area: 'conduzione', gradino: 7, unita: 'minuti' , descrizione: "Stesso box ma alternando: 2 minuti a bassa intensità, 1 a media/alta. Il ritmo cambia, il controllo resta." },
  { id: 'cond-8', nome: 'Box Dribbling with Vision (Colors)', area: 'conduzione', gradino: 8, unita: 'minuti' , descrizione: "Box dribbling con l'esercizio dei colori (telefono su un supporto): guardi lo schermo, la palla resta incollata al piede. Conduzione a testa alta." },
  // Mobilità post-partita (video guidato di Ste — URL da inserire)
  { id: 'mobilita-yoga', nome: 'Guided Mobility and Yoga Session (Video)', area: 'mobilita', gradino: 1, unita: 'minuti', videoUrl: 'https://youtu.be/iXgtmz6QnzA', note: 'Video "Sequenza Yoga - Recupero e Mobilità" (40 minuti, canale For You). Da fare quando sei molto affaticato o nei giorni dopo la partita, almeno 20 minuti. Mai il giorno prima o il giorno della partita.' , descrizione: "Segui il video guidato dall'inizio alla fine: respira, non forzare le posizioni, l'obiettivo è sciogliere ciò che la partita ha irrigidito." },
];

export const esercizioById = (id: string) => ESERCIZI.find((e) => e.id === id);
export const catenaByArea = (area: Area) =>
  ESERCIZI.filter((e) => e.area === area).sort((a, b) => a.gradino - b.gradino);

// ─── Test e soglie (dal File_DB di Ste) ──────────────────────────────────────

export interface TrainingTest {
  id: string;
  nome: string;
  area?: Area; // catena a cui il test dà il placement
  unita: string;
  protocollo: string;    // cosa misura, una riga
  serve?: string;        // cosa ti serve (attrezzi, spazio, cronometro)
  passi?: string[];      // come si fa, numerati
  inserisci?: string;    // cosa scrivere nell'app e in che formato
  // soglie: valore MINIMO per raggiungere il livello (higher is better)
  soglie: { intermedio: number; avanzato: number; pro: number };
  // gradino d'ingresso in catena per livello del test
  entryMap?: Record<TestLivello, number>;
  // esercizio della catena su cui si misura il test (punto di partenza della scala skill)
  esercizioId?: string;
  // test a scelte (qualitativi): l'utente sceglie un'opzione, il valore è il suo peso
  scelte?: { label: string; valore: number }[];
}

export const TESTS: TrainingTest[] = [
  { id: 'test-push', nome: 'Max Push-Ups', area: 'spinta', unita: 'reps', esercizioId: 'push-2',
    protocollo: 'Quanti piegamenti completi fai di fila. È il punto di partenza della scala Push.',
    serve: 'Solo il pavimento. Fallo da fresco, dopo un riscaldamento leggero.',
    passi: [
      'Mani poco più larghe delle spalle, corpo in linea dai talloni alla testa.',
      'Scendi finché il petto tocca terra, poi spingi fino a braccia completamente distese: questa è 1 ripetizione.',
      'Vai avanti senza fermarti finché la forma resta pulita: se il bacino cade o resti fermo più di 2 secondi, la serie è finita.',
    ],
    inserisci: 'Il numero di ripetizioni complete (es. 23).',
    soglie: { intermedio: 15, avanzato: 30, pro: 40 },
    entryMap: { base: 1, intermedio: 2, avanzato: 3, pro: 4 } }, // entry conservativa v0.2
  { id: 'test-pull', nome: 'Max Pull-Ups', area: 'tirata', unita: 'reps', esercizioId: 'pull-5',
    protocollo: 'Quante trazioni complete fai di fila. È il punto di partenza della scala Pull.',
    serve: 'Una sbarra a cui restare appesi con i piedi staccati da terra.',
    passi: [
      'Parti appeso a braccia completamente distese, presa poco più larga delle spalle.',
      'Tira finché il mento supera la sbarra, poi scendi fino a braccia distese: questa è 1 ripetizione.',
      'Niente slancio con le gambe. Fermati quando non arrivi più col mento sopra la sbarra.',
    ],
    inserisci: 'Il numero di trazioni complete. Se non ne fai nemmeno una, scrivi 0: partirai dalle australian pull-up.',
    soglie: { intermedio: 2, avanzato: 8, pro: 12 },
    entryMap: { base: 1, intermedio: 4, avanzato: 5, pro: 6 } }, // entry conservativa v0.2
  { id: 'test-core', nome: 'Max Plank', area: 'core', unita: 'secondi', esercizioId: 'core-2',
    protocollo: 'Quanti secondi tieni il plank con la forma pulita.',
    serve: 'Pavimento e un cronometro (puoi usare quello dell\'app).',
    passi: [
      'Gomiti sotto le spalle, avambracci a terra, piedi uniti o poco distanti.',
      'Corpo in linea dai talloni alla testa, addome e glutei attivi. Avvia il cronometro.',
      'La prova finisce quando il bacino cade o si alza e non riesci più a correggerlo.',
    ],
    inserisci: 'I secondi tenuti (es. 75).',
    soglie: { intermedio: 30, avanzato: 60, pro: 120 },
    entryMap: { base: 1, intermedio: 2, avanzato: 4, pro: 6 } }, // entry conservativa v0.2
  { id: 'test-lombari', nome: 'Max Superman Hold', area: 'lombari', unita: 'secondi', esercizioId: 'lomb-1',
    protocollo: 'Quanti secondi tieni braccia, petto e gambe sollevati da terra.',
    serve: 'Pavimento (meglio un tappetino) e un cronometro.',
    passi: [
      'A pancia in giù, braccia distese avanti, sguardo verso il pavimento.',
      'Solleva insieme braccia, petto e gambe da terra: da qui parte il cronometro.',
      'Fermati quando le mani o i piedi tornano a toccare terra.',
    ],
    inserisci: 'I secondi tenuti.',
    // soglie confermate da Ste (set 2026)
    soglie: { intermedio: 30, avanzato: 60, pro: 90 },
    entryMap: { base: 1, intermedio: 2, avanzato: 3, pro: 4 } }, // entry conservativa v0.2
  // ─── Scala gambe (Ste, 29/9): massimo di ripetizioni pulite sul gradino 1 di ogni catena, ritmo fisso ───
  // Soglie [proposta, da tarare sui primi test]: intermedio = soglia del gradino 1 (docs/training-parte-bassa.md).
  { id: 'test-squat', nome: 'Max Bodyweight Squats', area: 'squat', unita: 'reps', esercizioId: 'squat-1',
    protocollo: 'Quanti squat completi fai di fila con un ritmo fisso. È il punto di partenza della scala Squat.',
    serve: 'Solo il pavimento. Fallo da fresco, dopo un riscaldamento leggero.',
    passi: [
      'Piedi larghi come le spalle, talloni a terra, schiena neutra.',
      'Scendi in 2 secondi sotto il parallelo (anca più bassa del ginocchio), risali in 1 secondo: questa è 1 ripetizione.',
      'Vai avanti senza fermarti: se i talloni si alzano, la schiena si piega o resti fermo più di 2 secondi, la serie è finita.',
    ],
    inserisci: 'Il numero di ripetizioni complete (es. 32).',
    soglie: { intermedio: 25, avanzato: 40, pro: 60 },
    entryMap: { base: 1, intermedio: 2, avanzato: 3, pro: 4 } },
  { id: 'test-affondi', nome: 'Max Lunges in Place', area: 'affondi', unita: 'reps', esercizioId: 'aff-1',
    protocollo: 'Quanti affondi completi fai di fila per lato. È il punto di partenza della scala Affondi.',
    serve: 'Solo il pavimento. Fallo da fresco.',
    passi: [
      'Un passo avanti, busto dritto: scendi finché il ginocchio dietro sfiora terra, poi spingi col tallone davanti e torna in piedi.',
      'Alterna le gambe: destra, sinistra. Conta le ripetizioni PER LATO.',
      'Fermati quando il ginocchio non sfiora più terra o il busto si piega.',
    ],
    inserisci: 'Le ripetizioni per lato: se un lato ne fa meno, scrivi quello (es. 18).',
    soglie: { intermedio: 15, avanzato: 25, pro: 35 },
    entryMap: { base: 1, intermedio: 2, avanzato: 3, pro: 4 } },
  { id: 'test-rdl', nome: 'Max Bodyweight RDL', area: 'rdl', unita: 'reps', esercizioId: 'rdl-1',
    protocollo: 'Quanti hinge (stacchi rumeni a corpo libero) completi fai di fila con un ritmo fisso. È il punto di partenza della scala RDL.',
    serve: 'Solo il pavimento. Fallo da fresco.',
    passi: [
      'In piedi, ginocchia appena piegate, mani lungo le cosce.',
      'Spingi il sedere indietro e inclina il busto in 2 secondi, schiena neutra, finché senti tirare dietro le cosce; risali in 1 secondo spingendo l\'anca avanti: 1 ripetizione.',
      'Fermati quando la schiena si arrotonda o non senti più i femorali lavorare.',
    ],
    inserisci: 'Il numero di ripetizioni complete (es. 24).',
    soglie: { intermedio: 20, avanzato: 30, pro: 45 },
    entryMap: { base: 1, intermedio: 2, avanzato: 3, pro: 4 } },
  { id: 'test-bridge', nome: 'Max Glute Bridges', area: 'bridge', unita: 'reps', esercizioId: 'bridge-1',
    protocollo: 'Quanti ponti glutei completi fai di fila con un ritmo fisso. È il punto di partenza della scala Bridge.',
    serve: 'Pavimento, meglio un tappetino. Fallo da fresco.',
    passi: [
      'A pancia in su, ginocchia piegate, piedi a terra larghi come le anche.',
      'Spingi il bacino in alto con i talloni fino alla linea spalle-anca-ginocchia, stringi i glutei 1 secondo, scendi in 2 secondi: 1 ripetizione.',
      'Fermati quando non arrivi più alla linea o senti la schiena al posto dei glutei.',
    ],
    inserisci: 'Il numero di ripetizioni complete (es. 35).',
    soglie: { intermedio: 25, avanzato: 40, pro: 60 },
    entryMap: { base: 1, intermedio: 2, avanzato: 3, pro: 4 } },
  { id: 'test-pall-forte', nome: 'Juggling (piede forte)', area: 'palleggi', unita: 'reps',
    protocollo: 'Palleggi consecutivi col piede forte senza far cadere la palla.',
    serve: 'Una palla e uno spazio piano.',
    passi: [
      'Alza la palla da terra con il piede e palleggia solo col piede forte (collo o interno, come preferisci).',
      'Conta ogni tocco. Se la palla tocca terra, la serie è finita.',
      'Hai 3 tentativi: vale il migliore.',
    ],
    inserisci: 'Il numero di tocchi del tentativo migliore.',
    soglie: { intermedio: 50, avanzato: 100, pro: 150 },
    entryMap: { base: 1, intermedio: 3, avanzato: 5, pro: 8 } },
  { id: 'test-pall-debole', nome: 'Juggling (piede debole)', unita: 'reps',
    protocollo: 'Palleggi consecutivi col piede debole senza far cadere la palla.',
    serve: 'Una palla e uno spazio piano.',
    passi: [
      'Alza la palla da terra con il piede e palleggia solo col piede debole: l\'altro non tocca mai la palla.',
      'Conta ogni tocco. Se la palla tocca terra, la serie è finita.',
      'Hai 3 tentativi: vale il migliore.',
    ],
    inserisci: 'Il numero di tocchi del tentativo migliore.',
    soglie: { intermedio: 30, avanzato: 80, pro: 120 } },
  { id: 'test-pall-testa', nome: 'Head Juggling', unita: 'reps',
    protocollo: 'Palleggi di testa consecutivi senza far cadere la palla.',
    serve: 'Una palla e uno spazio piano.',
    passi: [
      'Lancia la palla in alto e palleggia solo di testa (fronte), ginocchia morbide, occhi sulla palla.',
      'Conta ogni tocco. Se la palla tocca terra o un\'altra parte del corpo, la serie è finita.',
      'Hai 3 tentativi: vale il migliore.',
    ],
    inserisci: 'Il numero di tocchi del tentativo migliore.',
    soglie: { intermedio: 25, avanzato: 50, pro: 100 } },
  { id: 'test-piramide', nome: 'Juggling Pyramid', unita: 'reps',
    protocollo: 'Quante sequenze complete collo sx → coscia sx → testa → coscia dx → collo dx fai di fila.',
    serve: 'Una palla e uno spazio piano.',
    passi: [
      'La sequenza è: collo sinistro, coscia sinistra, testa, coscia destra, collo destro. Fatta tutta = 1 ripetizione.',
      'Riparti subito con la sequenza successiva, senza tocchi in mezzo. Se la palla cade o sbagli l\'ordine, la serie finisce.',
      'Hai 3 tentativi: vale il migliore.',
    ],
    inserisci: 'Il numero di sequenze complete.',
    soglie: { intermedio: 3, avanzato: 5, pro: 10 } },
  { id: 'test-muro', nome: 'One-Touch Wall Passes in 2 Minutes', area: 'muro', unita: 'reps',
    protocollo: 'Quanti passaggi di prima contro il muro fai in 2 minuti.',
    serve: 'Un muro, una palla, 5 metri di spazio piano e un timer.',
    passi: [
      'Segna una linea a 5 metri dal muro e mettiti dietro.',
      'Avvia 2 minuti: passa la palla al muro di prima (un tocco solo) alternando piede destro e sinistro.',
      'Conta solo i passaggi fatti da dietro la linea. Se la palla scappa, recuperala e continua: il tempo non si ferma.',
    ],
    inserisci: 'Il numero di passaggi in 2 minuti.',
    // soglie confermate da Ste (set 2026)
    soglie: { intermedio: 60, avanzato: 90, pro: 120 },
    entryMap: { base: 1, intermedio: 3, avanzato: 5, pro: 7 } },
  // 22/12 (Ste: «passaggi al muro a 2 tocchi senza caduta… quanti di fila e non con piedi alternati»): uno dei test principali.
  // Soglie mie, da confermare con Ste
  { id: 'test-muro-2tocchi', nome: 'Two-Touch Wall Passes in a Row', area: 'muro', unita: 'reps',
    protocollo: 'Quanti passaggi al muro di fila, a due tocchi (stop e passaggio), senza che la palla scappi.',
    serve: 'Un muro, una palla e 5 metri di spazio piano.',
    passi: [
      'Segna una linea a 5 metri dal muro e mettiti dietro.',
      'Passa al muro, stoppa la palla che torna e ripassala: due tocchi, con il piede che vuoi.',
      'Conta i passaggi di fila. La serie finisce quando la palla scappa, tocchi una terza volta o passi la linea.',
      'Hai 3 tentativi: vale il migliore.',
    ],
    inserisci: 'Il numero di passaggi di fila del tentativo migliore.',
    soglie: { intermedio: 20, avanzato: 40, pro: 80 } },
  // ─── Fascia (piede/caviglia) — batteria definita da Ste, set 2026 ─────────
  // Misurabile (equilibrio per lato) + qualitativi (dove si sente la fatica:
  // più in alto nella catena, meglio è) + autovalutazione dolori/fastidi.
  { id: 'test-fascia-eq-dx', nome: 'Single-Leg Balance, Eyes Closed (destro)', unita: 'secondi',
    protocollo: 'Quanti secondi stai in equilibrio sulla gamba destra a occhi chiusi.',
    serve: 'Pavimento piano, scalzo, un cronometro.',
    passi: [
      'In piedi sulla gamba destra, l\'altro piede sollevato, mani libere lungo i fianchi.',
      'Chiudi gli occhi e avvia il cronometro.',
      'La prova finisce quando il piede libero tocca terra o ti aggrappi a qualcosa. 2 tentativi: vale il migliore.',
    ],
    inserisci: 'I secondi del tentativo migliore.',
    // soglie confermate da Ste (set 2026)
    soglie: { intermedio: 10, avanzato: 20, pro: 30 } },
  { id: 'test-fascia-eq-sx', nome: 'Single-Leg Balance, Eyes Closed (sinistro)', unita: 'secondi',
    protocollo: 'Quanti secondi stai in equilibrio sulla gamba sinistra a occhi chiusi.',
    serve: 'Pavimento piano, scalzo, un cronometro.',
    passi: [
      'In piedi sulla gamba sinistra, l\'altro piede sollevato, mani libere lungo i fianchi.',
      'Chiudi gli occhi e avvia il cronometro.',
      'La prova finisce quando il piede libero tocca terra o ti aggrappi a qualcosa. 2 tentativi: vale il migliore.',
    ],
    inserisci: 'I secondi del tentativo migliore.',
    soglie: { intermedio: 10, avanzato: 20, pro: 30 } },
  { id: 'test-fascia-eq-fatica', nome: 'Fascia: dove senti la fatica (equilibrio)', unita: 'punti',
    protocollo: 'Subito dopo i due test di equilibrio: dove hai sentito lavorare o affaticare di più?',
    inserisci: 'Scegli la zona. Più in alto nella gamba la senti, meglio lavora tutta la catena.',
    soglie: { intermedio: 2, avanzato: 3, pro: 4 },
    scelte: [
      { label: 'Piede', valore: 1 }, { label: 'Polpaccio', valore: 2 },
      { label: 'Coscia', valore: 3 }, { label: 'Gluteo', valore: 4 },
    ] },
  { id: 'test-fascia-towel-fatica', nome: 'Fascia: dove senti la fatica (towel curls)', unita: 'punti',
    protocollo: 'Una serie di towel curls da 2 minuti (120"): dove senti la fatica?',
    serve: 'Un asciugamano su un pavimento liscio, scalzo.',
    passi: [
      'In piedi, un piede avanti con l\'avampiede appoggiato sull\'asciugamano.',
      'Per 2 minuti "arriccia" le dita trascinando l\'asciugamano verso di te: lento e completo, senza staccare il tallone.',
      'A fine minuto nota dove senti la fatica.',
    ],
    inserisci: 'Scegli la zona. Più in alto la senti, meglio è.',
    soglie: { intermedio: 2, avanzato: 3, pro: 4 },
    scelte: [
      { label: 'Piede', valore: 1 }, { label: 'Polpaccio', valore: 2 },
      { label: 'Coscia', valore: 3 }, { label: 'Gluteo', valore: 4 },
    ] },
  { id: 'test-fascia-dolori', nome: 'Fascia: dolori alle articolazioni', unita: 'punti',
    protocollo: 'Autovalutazione: in questo periodo hai dolori frequenti a caviglie, ginocchia o anche?',
    inserisci: 'Scegli la risposta più onesta: serve a dosare il lavoro, non a giudicarti.',
    soglie: { intermedio: 2, avanzato: 3, pro: 4 },
    scelte: [
      { label: 'Costanti', valore: 1 }, { label: 'Frequenti', valore: 2 },
      { label: 'Leggeri, ogni tanto', valore: 3 }, { label: 'Nessuno', valore: 4 },
    ] },
  { id: 'test-fascia-fastidi-post', nome: 'Fascia: dolori dopo gli allenamenti', unita: 'punti',
    protocollo: 'Autovalutazione: quanto spesso hai dolori veri (non semplice stanchezza muscolare) dopo gli allenamenti?',
    inserisci: 'Scegli la frequenza che ti descrive meglio.',
    soglie: { intermedio: 2, avanzato: 3, pro: 4 },
    scelte: [
      { label: 'Quasi sempre', valore: 1 }, { label: 'Spesso', valore: 2 },
      { label: 'A volte', valore: 3 }, { label: 'Mai', valore: 4 },
    ] },
  { id: 'test-fascia-fatica-partita', nome: 'Fascia: dove senti la fatica dopo le partite', unita: 'punti',
    protocollo: 'Dopo le partite, dove senti la fatica: in una zona precisa o in tutto il corpo?',
    inserisci: 'Scegli la zona prevalente. Glutei/addome o fatica generale = la catena lavora bene.',
    soglie: { intermedio: 2, avanzato: 3, pro: 4 },
    scelte: [
      { label: 'Piedi / caviglie', valore: 1 }, { label: 'Polpacci / ginocchia', valore: 2 },
      { label: 'Fatica generale, tutto il corpo', valore: 3 }, { label: 'Glutei / addome', valore: 4 },
    ] },
  { id: 'test-amrap', nome: 'AMRAP 20 minuti', unita: 'giri',
    protocollo: 'Il test del livello generale: quanti giri del circuito completi in 20 minuti.',
    serve: 'Sbarra e pavimento. Fallo DOPO i test di catena e la scala skill: il circuito è costruito sui tuoi risultati.',
    passi: [
      'Il circuito qui sotto è il tuo: push, core, pull, lombari con gli esercizi e le quantità scelti dalla scala.',
      'Avvia i 20 minuti e fai le stazioni in ordine, senza pause programmate: riposa solo quando serve.',
      'Conta i giri completi. Un giro a metà non vale.',
    ],
    inserisci: 'Il numero di giri completi.',
    // soglie = giri: base ≤6, intermedio ≤8, avanzato ≤10, pro >10
    soglie: { intermedio: 7, avanzato: 9, pro: 11 } },
];

export const testById = (id: string) => TESTS.find((t) => t.id === id);

// ─── Bounds del validatore (per area × fascia) ──────────────────────────────

export interface Bounds {
  serieMin: number; serieMax: number;
  repsMin: number; repsMax: number; // per unità 'secondi' = secondi di tenuta
  recuperoMinSec: number;
}

export const BOUNDS: Record<AreaForza | 'laterale', Record<FasciaLivello, Bounds>> = {
  spinta: {
    B: { serieMin: 2, serieMax: 4, repsMin: 5, repsMax: 20, recuperoMinSec: 60 },
    A: { serieMin: 3, serieMax: 5, repsMin: 3, repsMax: 15, recuperoMinSec: 90 },
    PRO: { serieMin: 3, serieMax: 6, repsMin: 1, repsMax: 10, recuperoMinSec: 120 },
  },
  tirata: {
    B: { serieMin: 2, serieMax: 4, repsMin: 3, repsMax: 12, recuperoMinSec: 90 },
    A: { serieMin: 3, serieMax: 5, repsMin: 2, repsMax: 8, recuperoMinSec: 120 },
    PRO: { serieMin: 3, serieMax: 6, repsMin: 1, repsMax: 5, recuperoMinSec: 150 },
  },
  core: {
    B: { serieMin: 2, serieMax: 4, repsMin: 15, repsMax: 60, recuperoMinSec: 45 },
    A: { serieMin: 3, serieMax: 4, repsMin: 30, repsMax: 90, recuperoMinSec: 60 },
    PRO: { serieMin: 3, serieMax: 5, repsMin: 45, repsMax: 120, recuperoMinSec: 60 },
  },
  lombari: {
    B: { serieMin: 2, serieMax: 3, repsMin: 15, repsMax: 45, recuperoMinSec: 45 },
    A: { serieMin: 2, serieMax: 4, repsMin: 30, repsMax: 60, recuperoMinSec: 45 },
    PRO: { serieMin: 3, serieMax: 4, repsMin: 45, repsMax: 90, recuperoMinSec: 60 },
  },
  // Scala gambe (29/9): reps alte sui gradini bassi, poche in cima
  squat: {
    B: { serieMin: 2, serieMax: 4, repsMin: 5, repsMax: 30, recuperoMinSec: 60 },
    A: { serieMin: 3, serieMax: 5, repsMin: 3, repsMax: 20, recuperoMinSec: 90 },
    PRO: { serieMin: 3, serieMax: 6, repsMin: 2, repsMax: 15, recuperoMinSec: 120 },
  },
  affondi: {
    B: { serieMin: 2, serieMax: 4, repsMin: 5, repsMax: 25, recuperoMinSec: 60 },
    A: { serieMin: 3, serieMax: 5, repsMin: 3, repsMax: 15, recuperoMinSec: 90 },
    PRO: { serieMin: 3, serieMax: 6, repsMin: 2, repsMax: 12, recuperoMinSec: 120 },
  },
  rdl: {
    B: { serieMin: 2, serieMax: 4, repsMin: 5, repsMax: 25, recuperoMinSec: 60 },
    A: { serieMin: 3, serieMax: 5, repsMin: 3, repsMax: 15, recuperoMinSec: 90 },
    PRO: { serieMin: 3, serieMax: 6, repsMin: 2, repsMax: 12, recuperoMinSec: 120 },
  },
  bridge: {
    B: { serieMin: 2, serieMax: 4, repsMin: 5, repsMax: 30, recuperoMinSec: 60 },
    A: { serieMin: 3, serieMax: 5, repsMin: 3, repsMax: 20, recuperoMinSec: 90 },
    PRO: { serieMin: 3, serieMax: 6, repsMin: 2, repsMax: 12, recuperoMinSec: 120 },
  },
  laterale: {
    B: { serieMin: 1, serieMax: 3, repsMin: 10, repsMax: 45, recuperoMinSec: 45 },
    A: { serieMin: 1, serieMax: 3, repsMin: 15, repsMax: 60, recuperoMinSec: 45 },
    PRO: { serieMin: 1, serieMax: 4, repsMin: 20, repsMax: 90, recuperoMinSec: 45 },
  },
};

// Tecnica/fascia/mobilità: bounds semplici sulle durate (minuti per item)
export const TECNICA_ITEM_MIN = 2;
export const TECNICA_ITEM_MAX = 10;
export const TECNICA_RECUPERO_MIN_SEC = 30;

// ─── Regole globali (numeri del recap §5) ───────────────────────────────────

export const REGOLE = {
  maxSeduteFisicheSettimana: 3,
  maxDurataSedutaMin: 90,        // solo su richiesta esplicita; standard 40-60
  durataMixB: 40,
  durataMixAMax: 60,
  fasciaAperturaMin: 10,         // 10-15' di fascia in apertura
  emomMinuti: { min: 6, max: 25 },
  emomRepsMax: 4,                // EMOM = skill: poche reps di qualità al minuto (1-2 se esplosive), il resto del minuto è recupero (Ste, 17/9)
  deloadVolumePct: 0.55,         // 50-60%
  feedbackDuroConsecutivi: 3,
  feedbackDuroRiduzione: 0.10,
  rientroRitestSettimane: 3,
  painHoldSoglia: 4,             // segnalazione dolore ≥ 4/10 → sedute fisiche in pausa (sblocco manuale)
  // Check-in giornaliero (riposo/recupero) → adattamento del carico
  scaricoFisicoMax: 4,           // oggi: fisico ≤ 4 → fatica alta, alleggerire la seduta
  scaricoRecuperoMax: 4,         // oggi: recupero ≤ 4 → fatica alta
  scaricoSonnoMinOre: 6,         // oggi: sonno < 6h → fatica alta, se anche la media della settimana è bassa (24/12)
  scaricoSonnoNotteOre: 5,       // oggi: sonno < 5h → fatica alta comunque
  sonnoMediaBuonaOre: 7,         // media 7gg ≥ 7h: una notte storta da 5-6 ore non cambia la seduta
  scaricoGambeMin: 7,            // oggi: gambe indolenzite ≥ 7 su 10 → fatica alta (migration 047)
  scaricoMentaleMax: 3,          // oggi: mentale ≤ 3 → testa altrove: seduta semplice, niente massimali né plio intensiva (29/9)
  periodoScaricoRecuperoMedia: 5,   // media 7gg recupero ≤ 5 → periodo di scarso recupero
  periodoScaricoSonnoMediaOre: 6.5, // media 7gg sonno < 6.5h → periodo di scarso recupero
  // AMRAP — 40% del max sull'esercizio scelto dalla scala skill (tenute 70%, cap 30")
  amrapPushPct: 0.4,  amrapPushMin: 8,
  amrapPullPct: 0.4,  amrapPullMin: 4,
  amrapHoldPct: 0.7,  amrapHoldMinSec: 15, amrapHoldCapSec: 30,
  amrapDurataMin: 20,
  // Scala skill — soglia "regge il ciclo": l'esercizio AMRAP è il più avanzato
  // della catena su cui l'utente supera la soglia (reps per push/pull, secondi tenute)
  ladderMinPushReps: 20, ladderMinPullReps: 10, ladderMinHoldSec: 60,
} as const;

// ─── Card — 10 punte (test v1 + batteria v2, ids in trainingTestsV2) ────────
// Ogni punta = media dei punteggi (0-110) dei test fatti tra quelli elencati.
// L'AMRAP non è una punta: è il livello generale, mostrato a parte.

/**
 * Rombo — vista DETTAGLIATA (11 punte), ognuna con i suoi test e il gruppo della vista base.
 * Vista BASE (6 punte, `ROMBO_GRUPPI`): Forza parte alta = push + pull · Forza parte bassa = core + gambe +
 * esplosività · Resistenza = aerobica (1-3 km) + resistenza alla velocità (navetta, ankle stiffness) ·
 * Velocità · Tecnica = palleggi + tiro/passaggio · Prevenzione = fascia.
 */
export const ROMBO_PUNTE: { key: string; label: string; gruppo: string; testIds: string[] }[] = [
  { key: 'push', label: 'Push', gruppo: 'forza_pa', testIds: ['test-push', 't2-lift-panca', 't2-lift-shoulder-press'] },
  { key: 'pull', label: 'Pull', gruppo: 'forza_pa', testIds: ['test-pull', 't2-lift-pull-up'] },
  { key: 'core', label: 'Core', gruppo: 'forza_pb', testIds: ['test-core', 'test-lombari'] },
  { key: 'gambe', label: 'Gambe', gruppo: 'forza_pb', testIds: ['test-squat', 'test-affondi', 'test-rdl', 'test-bridge', 't2-wall-sit', 't2-wall-sit-dx', 't2-wall-sit-sx', 't2-affondo-iso-dx', 't2-affondo-iso-sx', 't2-lift-squat', 't2-lift-stacco-rumeno', 't2-lift-hip-thrust', 't2-lift-squat-bulgaro'] },
  { key: 'esplosivita', label: 'Esplosività', gruppo: 'forza_pb', testIds: ['t2-broad-jump', 't2-broad-jump-dx', 't2-broad-jump-sx'] },
  { key: 'aerobica', label: 'Aerobica', gruppo: 'resistenza', testIds: ['t2-1km', 't2-3km'] },
  { key: 'res_velocita', label: 'Resist. alla velocità', gruppo: 'resistenza', testIds: ['t2-navetta-30', 't2-ankle-jump', 't2-ankle-jump-dx', 't2-ankle-jump-sx'] },
  { key: 'velocita', label: 'Velocità', gruppo: 'velocita', testIds: ['t2-50m', 't2-t-sprint'] },
  { key: 'palleggi', label: 'Palleggi', gruppo: 'tecnica', testIds: ['test-pall-forte', 'test-pall-debole', 'test-pall-testa', 'test-piramide'] },
  { key: 'tiro_passaggio', label: 'Tiro e passaggio', gruppo: 'tecnica', testIds: ['test-muro', 'test-muro-2tocchi', 't2-tiri-traversa-forte', 't2-tiri-traversa-debole', 't2-passaggi-palo-forte', 't2-passaggi-palo-debole'] },
  { key: 'fascia', label: 'Fascia', gruppo: 'prevenzione', testIds: ['test-fascia-eq-dx', 'test-fascia-eq-sx', 'test-fascia-eq-fatica', 'test-fascia-towel-fatica', 'test-fascia-dolori', 'test-fascia-fastidi-post', 'test-fascia-fatica-partita'] },
];

export const ROMBO_GRUPPI: { key: string; label: string }[] = [
  { key: 'forza_pa', label: 'Forza parte alta' },
  { key: 'forza_pb', label: 'Forza parte bassa' },
  { key: 'resistenza', label: 'Resistenza' },
  { key: 'velocita', label: 'Velocità' },
  { key: 'tecnica', label: 'Tecnica' },
  { key: 'prevenzione', label: 'Prevenzione' },
];
