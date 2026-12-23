/**
 * La voce di Ste nella pratica del mattino (23/12, Ste: «dovremmo usare la mia voce non quella del sistema»).
 * Ogni frase di `frasiPratica` ha il suo file in `public/audio/mattino/<id>.mp3`: voce ElevenLabs "Stef", eleven_v4,
 * registro [meditative], come gli audio del percorso (content/audio-scripts/README.md). L'id è lo sha1 di
 * "[meditative] <frase>" (12 caratteri), lo stesso della cache in content/audio-scripts/_build/cache.
 * Se una frase cambia, va rigenerata: il test in tests/praticaMattino.test.ts lo pretende.
 */
export const AUDIO_FRASI_MATTINO: Record<string, string> = {
  "Siediti comodo e chiudi gli occhi. Respira normale, come viene.": 'bdc531752449',
  "Senti l'aria che entra e che esce. Non cambiare niente.": '7437e488a737',
  "Se la testa è andata via, va bene: torna al respiro.": '550fc3063f78',
  "Senti dove arriva l'aria. Torna lì quando te ne accorgi.": '788fd8d31261',
  "Ancora qualche respiro. Poi apri gli occhi, con calma.": 'bbcab92b8fb1',
  "Torna al respiro. Ogni volta che torni, è la pratica.": 'ca9cafd05c8a',
  "Ora guarda i pensieri che arrivano. Non seguirli: guardali passare.": '9844a65536be',
  "Un pensiero arriva: lo vedi, lo lasci andare, torni al respiro.": '07839d5b210b',
  "Se ti sei perso in un pensiero, va bene: lo lasci andare e torni.": '19873cdedcfd',
  "Ora ascolta i piedi. Nota cosa c'è, senza cambiarlo.": 'b08978c4e897',
  "Adesso le gambe. Solo notare.": 'd6eb5cc5cda4',
  "Adesso la pancia. Solo notare.": 'ff1fc0c6c044',
  "Adesso il petto. Solo notare.": '5c8245604358',
  "Adesso le spalle e le braccia. Solo notare.": 'f4c9f186676a',
  "Adesso il collo e il viso. Solo notare.": '056def5e7dff',
  "Ora tutto il corpo insieme, mentre respiri.": '70cdaa5c8eda',
  "Ora quello che arriva, un pensiero o una sensazione, lascialo stare com'è.": 'c793d822b530',
  "Non devi mandarlo via né cambiarlo. Resta lì, e tu respiri.": '28fb3e03d79a',
  "Se qualcosa ti tira, lascialo stare e torna al respiro.": 'c52276ea16a8',
  "La testa va via: succede a tutti. Torna al respiro, con calma.": '8d33684c7acf',
  "Niente voti: ogni volta che torni va bene così.": 'ac8ad9e75ceb',
  "Se ti arrabbi con te, nota anche quello. E torna.": '71c7740d7f81',
  "Ora, a ogni espirazione, lascia andare un po' di quello che ti porti dietro.": '1d9919bbd0dd',
  "Inspiri normale. Quando espiri, lasci andare.": '155ac3947b93',
  "Non devi lasciare andare tutto. Un po' a ogni respiro.": 'af856fa64ea8',
  "Solo il respiro. Niente da fare.": 'f02ddc24ad13',
  "Se la testa va via, torni. Senza fretta.": '5ddd2b4f71a2',
  "Ancora solo il respiro.": '73aa0cfc5f84',
};

/** Il file della frase con la voce di Ste, o null se non c'è */
export function audioFraseMattino(testo: string): string | null {
  const id = AUDIO_FRASI_MATTINO[testo];
  return id ? `/audio/mattino/${id}.mp3` : null;
}
