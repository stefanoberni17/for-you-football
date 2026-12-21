/**
 * La pratica del mattino (21/12, Ste: «le pratiche le terrei semplici… respiro e tornare con la mente sul respiro
 * appena ti accorgi; respiro e osservare i pensieri e lasciarli andare; andrei avanti con le settimane ma un esercizio
 * abbastanza basilare… sempre 3 o 5 minuti»; «nel W3 W4 partiamo con 1 minuto focus respiro poi ascolto del corpo con
 * body scan»). Modulo puro.
 *
 * Dopo il battito e il check-in, al mattino. Il respiro è quello normale, come viene (non il 4-6 del Reset): è lo
 * stesso del battito e la pratica è tornare, non controllare. Dalla seconda settimana il primo minuto è sempre sul
 * respiro, poi la cosa della settimana. Le frasi cambiano piano; con gli occhi chiusi le dice la voce del telefono.
 */

export type DurataMattino = 180 | 300;
export const DURATE_MATTINO: DurataMattino[] = [180, 300];
export const DURATA_MATTINO_DEFAULT: DurataMattino = 300;
/** Il primo minuto sul respiro, dalla seconda settimana */
export const MINUTO_RESPIRO = 60;

export type IdPraticaMattino = 'respiro' | 'pensieri' | 'corpo' | 'lascia-stare' | 'senza-giudizio' | 'lascia-andare' | 'respira-e-basta';

export interface Frase { da: number; testo: string }
export interface PraticaMattino {
  id: IdPraticaMattino;
  titolo: string;
  /** cosa si fa oggi, in una riga, nel foglio di partenza */
  riga: string;
}

export const PRATICHE: Record<IdPraticaMattino, PraticaMattino> = {
  'respiro': { id: 'respiro', titolo: 'Torna al respiro', riga: 'Respira normale. Quando ti accorgi che la testa è andata via, torna al respiro. Ogni volta che torni, è la pratica.' },
  'pensieri': { id: 'pensieri', titolo: 'Guarda i pensieri', riga: 'Un minuto sul respiro. Poi guarda i pensieri che arrivano, lasciali andare e torna al respiro.' },
  'corpo': { id: 'corpo', titolo: 'Respiro e corpo', riga: 'Un minuto sul respiro. Poi ascolta il corpo, dai piedi alla testa: solo notare, senza cambiare niente.' },
  'lascia-stare': { id: 'lascia-stare', titolo: 'Lascia stare', riga: 'Un minuto sul respiro. Poi quello che arriva, un pensiero o una sensazione, lo lasci com\'è.' },
  'senza-giudizio': { id: 'senza-giudizio', titolo: 'Torna, senza darti addosso', riga: 'Un minuto sul respiro. Poi ogni volta che la testa va via, torni con calma, senza arrabbiarti con te.' },
  'lascia-andare': { id: 'lascia-andare', titolo: 'Lascia andare', riga: 'Un minuto sul respiro. Poi a ogni espirazione lasci andare un po\' di quello che ti porti dietro.' },
  'respira-e-basta': { id: 'respira-e-basta', titolo: 'Respira e basta', riga: 'Solo il respiro, come viene. Niente da fare, niente da ottenere.' },
};

/** La pratica di ogni settimana; dalla 12 la sceglie lui tra quelle fatte */
export const PRATICA_DELLA_SETTIMANA: Record<number, IdPraticaMattino> = {
  1: 'respiro', 2: 'pensieri', 3: 'corpo', 4: 'corpo', 5: 'lascia-stare', 6: 'lascia-stare',
  7: 'senza-giudizio', 8: 'lascia-andare', 9: 'respira-e-basta', 10: 'respira-e-basta', 11: 'respira-e-basta',
};
export const SETTIMANA_SCELTA = 12;

/** Le pratiche già fatte nel percorso (quelle delle settimane prima di questa e questa): tra queste si sceglie dalla 12 */
export function praticheAperte(settimana: number): IdPraticaMattino[] {
  const out: IdPraticaMattino[] = [];
  for (let w = 1; w <= Math.min(settimana, 11); w++) {
    const p = PRATICA_DELLA_SETTIMANA[w];
    if (p && !out.includes(p)) out.push(p);
  }
  return out;
}

/** La pratica di oggi: quella della settimana; dalla 12 quella scelta (se è tra quelle aperte), altrimenti l'ultima */
export function praticaDiOggi(settimana: number, scelta?: string | null): PraticaMattino {
  const w = Math.max(1, Math.floor(settimana || 1));
  if (w >= SETTIMANA_SCELTA) {
    const aperte = praticheAperte(w);
    const id = aperte.includes(scelta as IdPraticaMattino) ? (scelta as IdPraticaMattino) : 'respira-e-basta';
    return PRATICHE[id];
  }
  return PRATICHE[PRATICA_DELLA_SETTIMANA[w] ?? 'respiro'];
}

/** Le zone dell'ascolto del corpo, dai piedi alla testa */
export const ZONE_CORPO = ['i piedi', 'le gambe', 'la pancia', 'il petto', 'le spalle e le braccia', 'il collo e il viso'];

const fine = (durata: number) => [{ da: durata - 20, testo: 'Ancora qualche respiro. Poi apri gli occhi, con calma.' }];

/** Le frasi della pratica nel tempo (secondi dall'inizio), in ordine */
export function frasiPratica(id: IdPraticaMattino, durata: DurataMattino): Frase[] {
  const inizio: Frase[] = [
    { da: 0, testo: 'Siediti comodo e chiudi gli occhi. Respira normale, come viene.' },
    { da: 20, testo: 'Senti l\'aria che entra e che esce. Non cambiare niente.' },
  ];
  const ritorno = (da: number): Frase => ({ da, testo: 'Se la testa è andata via, va bene: torna al respiro.' });
  let corpo: Frase[];
  switch (id) {
    case 'respiro': {
      corpo = [ritorno(60)];
      for (let t = 120; t < durata - 30; t += 60) corpo.push({ da: t, testo: t % 120 ? 'Torna al respiro. Ogni volta che torni, è la pratica.' : 'Senti dove arriva l\'aria. Torna lì quando te ne accorgi.' });
      break;
    }
    case 'corpo': {
      // Ste, 21/12: un minuto sul respiro, poi l'ascolto del corpo; il tempo che resta diviso tra le zone, più il corpo intero
      const resto = durata - MINUTO_RESPIRO - 20;
      const passo = resto / (ZONE_CORPO.length + 1);
      corpo = [ritorno(40)];
      ZONE_CORPO.forEach((z, i) => corpo.push({ da: Math.round(MINUTO_RESPIRO + i * passo), testo: i === 0 ? `Ora ascolta ${z}. Nota cosa c'è, senza cambiarlo.` : `Adesso ${z}. Solo notare.` }));
      corpo.push({ da: Math.round(MINUTO_RESPIRO + ZONE_CORPO.length * passo), testo: 'Ora tutto il corpo insieme, mentre respiri.' });
      break;
    }
    default: {
      const testo: Record<Exclude<IdPraticaMattino, 'respiro' | 'corpo'>, string[]> = {
        'pensieri': ['Ora guarda i pensieri che arrivano. Non seguirli: guardali passare.', 'Un pensiero arriva: lo vedi, lo lasci andare, torni al respiro.', 'Se ti sei perso in un pensiero, va bene: lo lasci andare e torni.'],
        'lascia-stare': ['Ora quello che arriva, un pensiero o una sensazione, lascialo stare com\'è.', 'Non devi mandarlo via né cambiarlo. Resta lì, e tu respiri.', 'Se qualcosa ti tira, lascialo stare e torna al respiro.'],
        'senza-giudizio': ['La testa va via: succede a tutti. Torna al respiro, con calma.', 'Niente voti: ogni volta che torni va bene così.', 'Se ti arrabbi con te, nota anche quello. E torna.'],
        'lascia-andare': ['Ora, a ogni espirazione, lascia andare un po\' di quello che ti porti dietro.', 'Inspiri normale. Quando espiri, lasci andare.', 'Non devi lasciare andare tutto. Un po\' a ogni respiro.'],
        'respira-e-basta': ['Solo il respiro. Niente da fare.', 'Se la testa va via, torni. Senza fretta.', 'Ancora solo il respiro.'],
      };
      const righe = testo[id];
      corpo = [ritorno(40), { da: MINUTO_RESPIRO, testo: righe[0] }];
      const altre = righe.slice(1);
      const spazio = (durata - 30 - MINUTO_RESPIRO) / (altre.length + 1);
      altre.forEach((r, i) => corpo.push({ da: Math.round(MINUTO_RESPIRO + (i + 1) * spazio), testo: r }));
    }
  }
  return [...inizio, ...corpo, ...fine(durata)].filter((f) => f.da < durata).sort((a, b) => a.da - b.da);
}

/** La frase da mostrare al secondo `t` */
export function fraseAl(frasi: Frase[], t: number): Frase | null {
  let f: Frase | null = null;
  for (const x of frasi) if (x.da <= t) f = x;
  return f;
}

/** Si propone dopo il check-in: al mattino, a chi fa il percorso della Mente, se oggi non l'ha già fatta o rifiutata */
export function daProporre(s: { mattino: boolean; percorso: boolean; fattaOggi: boolean; rifiutataOggi: boolean }): boolean {
  return s.mattino && s.percorso && !s.fattaOggi && !s.rifiutataOggi;
}

/** Per il Coach: quante mattine su 7 l'ha fatta (senza numeri del battito), solo se l'ha fatta almeno una volta */
export function mattinoPerCoach(giorni: string[]): string | null {
  const n = new Set(giorni).size;
  if (!n) return null;
  return `- Pratica del mattino (dopo il check-in, pochi minuti di respiro): fatta ${n} mattine su 7. Non parlarne se non serve; se la fa, è un buon segno di costanza.`;
}
