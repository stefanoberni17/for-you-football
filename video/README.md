# Reel For You Football (Remotion)

Montaggio dei video in cui parla Ste (Reel Instagram, lancio dell'app). Progetto separato dall'app: ha il suo `package.json`, il suo `tsconfig` e il suo lint; l'app lo esclude da typecheck e lint. I video di tecnica (esercizi) NON passano da qui: lì bastano voce e sottotitoli semplici con ffmpeg.

Remotion è gratuito per persone singole e aziende fino a 3 dipendenti (licenza nel pacchetto `remotion`).

## Lo stile (approvato da Ste il 22/11/2026)

- **Formato:** verticale 1080×1920, 30 fps.
- **Volto nella parte medio-alta:** il centro del volto a un terzo dello schermo (`VOLTO_TARGET_Y = 0.36` in `src/reel/montaggio.ts`). `inquadratura()` sposta e zooma attorno al volto senza mai scoprire i bordi.
- **Zoom alternato a ogni taglio:** largo 1.24, stretto 1.40, più un lento avvicinamento dentro ogni pezzo (+3 %). Un pezzo può forzare `stretto: true/false`.
- **Tagli:** si tengono solo i pezzi parlati; via pause, intercalari ("eh"), inizio e fine fuori campo, frasi lasciate a metà.
- **Sottotitoli** (`src/reel/Sottotitoli.tsx`): poco sotto la metà dello schermo (`SOTTOTITOLI_TOP_Y = 0.6`), **sempre sotto il mento, mai sopra il volto**; poche parole per volta (pagine da 900 ms); **Outfit 700, bianco con contorno nero pieno**, niente fondo grigio; la parola che sta dicendo in una **pillola verde** `#2dd17a` con testo scuro; le **parole chiave in Crimson Pro corsivo** verde chiaro `#8fe0b3` (diventano verdi quando le dice).
- **Gancio** (facoltativo): frase nei primi 2,5" in una pillola verde in alto.
- **Inserti grafici** (`src/reel/Inserti.tsx`, approvati da Ste il 23/11/2026): solo quando aggiungono qualcosa a quello che si dice, mai forzati; agganciati ai tempi delle parole nel girato (`frameNelReel`); nella fascia sotto i sottotitoli (`INSERTI_TOP_Y = 0.705`), mai sul volto; riquadro verde foresta scuro, titoli Outfit, sottotitoli Crimson Pro corsivo. Tipi: `scheda` (nome e ruolo o un concetto chiave, entra da sinistra) e `percorso` (linea del tempo che si accende tappa per tappa mentre le nomina). Prima di montare si propongono a Ste insieme al testo.
- Colori e font in `src/reel/stile.ts`, presi da `app/globals.css` dell'app.

## Come si monta un video

1. Ste carica il girato nella cartella Drive dei video; l'originale finisce poi in `processato/`.
2. Base di lavoro: `scripts/prepara.sh GIRATO.MOV public/media/<nome>.mp4` (approvato da Ste il 23/11/2026): 1440×2560 a 30 fps (più grande del video finale, così lo zoom resta nitido), **colore leggero** (contrasto +5 %, saturazione +4 %, un filo più caldo, vignettatura leggera), **nitidezza leggera**, **sfondo sfocato** dietro la persona (`scripts/sfondo.py`, segmentazione MediaPipe), **voce pulita** (bassi, rumore, compressione, −14 LUFS). Serve Python con `scripts/requirements.txt` e il modello `selfie_multiclass_256x256.tflite` (da `storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/`, in `modelli/`, fuori da Git) o in `MODELLO`; su Linux anche `libegl1` e `libgles2`. Circa 10 minuti per 45" di girato. Limite noto: le mani che si muovono veloci in basso a volte si sfocano. `public/media/` è fuori da Git.
3. Trascrizione con i tempi parola per parola: audio estratto → ElevenLabs Scribe (circa 6 crediti al secondo).
4. Si misura `voltoY` (altezza del centro del volto nel girato, 0-1) su un fotogramma con una griglia.
5. Si scrive `src/progetti/<nome>.ts` (girato, `voltoY`, pezzi, parole, parole chiave, gancio) e lo si aggiunge a `progetti` in `src/Root.tsx`.
6. Prima di montare: Ste conferma testo, gancio e parole chiave.
7. Controllo su alcuni fotogrammi: `npx remotion still <nome> out.png --frame=N --browser-executable=/opt/pw-browsers/chromium`.
8. Render: `npx remotion render <nome> out.mp4 --browser-executable=/opt/pw-browsers/chromium --crf=18`.

## Video di esercizi per YouTube e l'app

Decisioni di Ste del 23/11/2026, valgono per tutti i prossimi:
- **Flusso:** riconoscere l'esercizio dai fotogrammi → proporre il testo della voce → ok di Ste → montaggio (voce "Stef" su Eleven v4, sottotitoli, sottofondo all'8 %) → descrizione YouTube. Un video alla volta.
- **Preparazione:** `SENZA_SFONDO=1 scripts/prepara.sh` (solo colore e voce: lo sfondo sfocato sfoca anche l'attrezzo a terra).
- **Montaggio:** `python3 scripts/monta.py video.mp4 voce.mp3 1.0 righe.json "out/NN - nome"`: sottotitoli bruciati (bianco con contorno nero, in basso) da `righe.json` (`[[inizio, fine, "testo"], ...]` in secondi della voce, dalla trascrizione Scribe), voce che parte dopo l'offset (1.0"), audio del girato all'8 %; scrive anche `.srt` per YouTube. Se la voce è più lunga delle ripetizioni: voce un po' più veloce (`atempo` 1.05-1.15, tempi delle righe divisi per lo stesso fattore) e girato rallentato (`setpts=PTS/0.8,minterpolate=fps=30:mi_mode=blend`).
- **Durata:** corti, circa 20-25", solo le ripetizioni buone (via inizio, cambi di posizione, fine).
- **Titoli normali**, descrittivi, senza frasi a effetto ("il trucco", "quasi nessuno lo fa"): esercizio + per chi + serie con numero, es. "Kettlebell swing per calciatori | Forza da calciatore #1". Serie: "Forza da calciatore" (kettlebell e forza), "Tecnica con la pallina" (palleggi e passaggi con la pallina da tennis).
- **Descrizione:** cosa allena, come si fa, errori da evitare, poi la riga "Ogni settimana un esercizio nuovo per giocare meglio: iscriviti per non perderli.", poi "For You Football: il mental training per calciatori.", hashtag e tag. Mai "iscriviti" nel titolo.
- **Testi della voce** (Ste, 19/12/2026): descrivono solo come si esegue l'esercizio e cosa lavora (muscoli, qualità). Niente frasi finali sul calcio tipo "più forza nei contrasti". Negli esercizi dinamici con il kettlebell mai "busto fermo" o "tronco fermo": il movimento è naturale e fluido, quello che conta è il controllo. Nel Kneeling Snatch in alto il braccio resta leggermente piegato, non disteso.
- **Taglio:** si parte e si finisce con una ripetizione intera (nell'Halo: kettlebell al fianco), mai a metà movimento.
- **Commento da fissare:** una domanda semplice sull'esercizio, per far partire i commenti.
- **Playlist:** una per serie.

### Esercizi con l'avatar AI (dicembre 2026)

Per gli esercizi di palestra senza girato di Ste (decisione dell'11/12/2026):
- **Avatar FYF** approvato da Ste: stile 3D animato, baffi e pizzetto, niente tatuaggi, maglia verde scura con il logo nuovo dell'app, scarpe menta, studio scuro con faretto e pavimento lucido. Generazione `YpKsyDNkcoGyrKYlK0f0` sul flow ElevenLabs `pXauxuGLOpEs23neQTjS` (nodo `kqrZMteJW02DvJCXTgVo`).
- **Pipeline:** posa di partenza 9:16 con `gemini-3-pro-image` dal nodo dell'avatar (~900 crediti) → voce "Stef" Eleven v4 col testo approvato (~150) → movimento con `kling-3-pro`, 8", 9:16, senza audio, la posa come `start_frame` (~2700) → montaggio: posa ferma mentre la voce descrive la posizione, poi il movimento rallentato, etichette verdi in alto, sottotitoli bruciati, `.srt`.
- **Movimenti dinamici, mai segmentati** (Ste, 15/12/2026, vale per tutti): il movimento deve essere fluido e naturale, con il corpo che accompagna (es. nel Gorilla Row il busto ruota leggermente con la tirata), non a scatti con un pezzo alla volta. Vale per i prompt di Kling e per i testi della voce.
- **Il movimento parte da subito** (Ste, 15/12/2026): niente posa ferma all'inizio mentre la voce descrive la posizione. Il clip di Kling (8") gira a velocità quasi normale e si ripete fino alla fine della voce.
- **Incroci e dettagli dell'esercizio sempre visibili** (Ste, 15/12/2026): es. nel Bicycle Crunch il gomito va SEMPRE verso il ginocchio opposto; nel Gorilla Row il polso ruota (chiuso quando il kettlebell è a terra, si apre durante la tirata). Nei prompt di Kling si scrive il dettaglio in modo esplicito e si controlla su un provino prima di montare.
- **Pubblicazione:** Metricool (piano Free, connettore in claude.ai): video compresso sotto ~7 MB → Drive → condiviso con il link → post programmato (YouTube Short) → dopo la pubblicazione il file su Drive va nel cestino. Si pubblica solo con l'ok di Ste per ogni video; il commento da fissare lo mette Ste da YouTube Studio.

## Comandi

```bash
npm i
npm run dev        # Remotion Studio
npm run lint       # eslint + tsc
```

## Ancora da decidere

Parole chiave (le sceglie Claude o Ste), testo del gancio, musica sotto la voce, chiusura con logo e invito all'app. Altri inserti possibili: numero che conta, prima e dopo, elenco a punti, screenshot dell'app in un telefono.
