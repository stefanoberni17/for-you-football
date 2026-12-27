/**
 * Prova della lettura del ragazzo (lib/letturaRagazzo.ts, docs/lettura-360.md) su ragazzi FINTI di carattere diverso, giorno per giorno.
 * Li usano scripts/prova-lettura.mts (il racconto) e tests/letturaRagazzo.test.ts.
 * Ogni ragazzo ha dentro qualcosa che l'app non vede: quanto lavoro regge davvero e come racconta la fatica. L'app vede solo
 * check-in, risposte e serie. Così si controlla se arriva alla decisione giusta. Niente database, niente Claude.
 */
import { addDays } from './carta';
import type { SetLogRow } from './trainingAdapt';
import * as L from './letturaRagazzo';

export interface Ragazzo {
  id: string; chi: string;
  regge: number;                 // lavoro a settimana che regge davvero (1 = quello che fa la prima settimana)
  solito: number; oscilla: number;
  racconta: number;              // quanto la fatica vera entra nei voti del mattino (0 = dice sempre bene)
  lamento?: (settimana: number) => number;  // punti in meno nei check-in senza vera fatica
  sonno?: (settimana: number) => number;
  extra?: (settimana: number) => number;    // fatica che non viene da noi (squadra, poco sonno)
}
export const RAGAZZI: Ragazzo[] = [
  { id: 'leo', chi: 'regge tantissimo', regge: 1.9, solito: 7, oscilla: 0.7, racconta: 1 },
  { id: 'tom', chi: 'si affatica presto con il volume', regge: 1.12, solito: 6.5, oscilla: 0.7, racconta: 1 },
  { id: 'ale', chi: 'si dice sempre stanco ma spinge', regge: 1.6, solito: 4.2, oscilla: 0.5, racconta: 1, lamento: (w) => (w === 6 || w === 11 ? 1.6 : 0) },
  { id: 'max', chi: 'dice sempre che va tutto bene, ma cala', regge: 1.12, solito: 8, oscilla: 0.3, racconta: 0 },
  { id: 'gio', chi: 'da un certo punto dorme poco', regge: 1.5, solito: 6.8, oscilla: 0.6, racconta: 1, sonno: (w) => (w >= 6 && w <= 8 ? 5.8 : 7.8), extra: (w) => (w >= 6 && w <= 8 ? 0.45 : 0) },
];

/** Numeri casuali ripetibili. */
function dado(seme: number) { let s = seme; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
const CORE_LUN = ['fpa-panca-piana-con-bilanciere', 'fpa-rematore-con-bilanciere'];
const CORE_MER = ['fpb-squat', 'fpb-stacco-rumeno'];
const KG: Record<string, number> = { 'fpa-panca-piana-con-bilanciere': 60, 'fpa-rematore-con-bilanciere': 55, 'fpb-squat': 80, 'fpb-stacco-rumeno': 80 };

export interface Esito { righe: string[]; domande: number; prove: Record<string, number>; decisioni: Record<string, number>; lavoroFinale: number; qualita: boolean; piccoDebito: number; debitoFinale: number; forza: number; avvisi: number; cause: string[] }

export function simula(r: Ragazzo, settimane = 16, adatta = true, seme = 0): Esito {
  const d = dado(seme * 7919 + r.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
  const rumore = () => (d() + d() + d() - 1.5) * 1.15; // circa normale, ds 0,58
  const lunedi1 = '2026-01-05';
  const storico: L.CheckinGiorno[] = []; const logs: SetLogRow[] = []; const partite: string[] = [];
  const passate: L.SettimanaRetta[] = []; const esitiSpossato: L.EsitoSeduta[] = [];
  const e: Esito = { righe: [], domande: 0, prove: {}, decisioni: {}, lavoroFinale: 1, qualita: false, piccoDebito: 0, debitoFinale: 0, forza: 0, avvisi: 0, cause: [] };
  let debito = 0; let forza = 0; let lavoro = 1; let scaricoTra = 3; let ultimaDomanda: string | null = null;
  // Quattro settimane prima, normali: l'app impara il suo solito
  for (let g = -28; g < 0; g++) storico.push(checkin(addDays(lunedi1, g), 0, 0));
  function checkin(date: string, giu: number, w: number): L.CheckinGiorno {
    const v = Math.min(10, Math.max(0, Math.round(r.solito + rumore() * r.oscilla / 0.58 - giu)));
    return { date, fisico: v, recupero: Math.min(10, Math.max(0, Math.round(v + rumore() * 0.5))), sonno: Math.round(((r.sonno?.(w) ?? 7.6) + rumore() * 0.5) * 2) / 2, mentale: 7, gambe: null };
  }
  for (let w = 1; w <= settimane; w++) {
    const lun = addDays(lunedi1, (w - 1) * 7);
    const scarico = scaricoTra <= 0;
    const fatto = scarico ? lavoro * 0.6 : lavoro;
    const spinta = scarico ? 0 : 4 - Math.max(1, scaricoTra); // 1, 2, 3
    let leggera = 1; let confermata = false; let prova = false; let cambiato: L.Cambiato | null = null; const eventi: string[] = [];
    for (let g = 0; g < 7; g++) {
      const oggi = addDays(lun, g);
      const normale = scarico ? 0 : [0, 0.15, 0.35, 0.55][spinta]; // la fatica che è normale salga nelle settimane di spinta
      const giu = r.racconta * (normale + debito * 2.6) + (r.lamento?.(w) ?? 0) + (g === 0 ? 0.6 : 0);
      storico.push(checkin(oggi, giu, w));
      const pesante = g === 0 || g === 2;
      if (L.avvisoDiOggi({ storico, oggi, partite, sedutaPesante: pesante && !scarico })) { e.avvisi++; eventi.push(`avviso il ${['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'][g]}`); }
      const m = L.domandaStanchezza({ storico, oggi, partite, ultimaDomanda, coreScendono: L.andamentoCore(logs, oggi).stato === 'scendono' });
      if (adatta && m) {
        ultimaDomanda = oggi; e.domande++;
        // Cosa risponde: se la fatica vera è alta si sente spossato, altrimenti muscoli; il lamentoso dice sempre spossato
        const tipo: L.TipoStanchezza = r.racconta > 0 && ((r.lamento?.(w) ?? 0) > 0 || debito > 0.3) ? 'spossato' : 'muscoli';
        cambiato = (r.sonno?.(w) ?? 8) < 7 ? 'sonno' : 'niente';
        const ris = L.dopoLaRisposta({ motivo: m, tipo, cambiato, spinta: !scarico, settimanaDiSpinta: (spinta || undefined) as 1 | 2 | 3 | undefined, sensazioni: L.sensazioniDiFila(esitiSpossato) });
        prova = ris.azione === 'prova';
        eventi.push(`domanda (${m.replace(/_/g, ' ')}): «${tipo}» → ${ris.azione}`);
      }
      if (pesante) {
        const key = `${w}#${g}`;
        // Quante ripetizioni gli verrebbero a voto 8: sale con la forza, scende con la fatica accumulata
        const forma = forza - debito * 5 + rumore() * 0.6;
        for (const id of g === 0 ? CORE_LUN : CORE_MER) {
          const reps = 5; const kg = Math.round(KG[id] * (1 + forza * 0.012) / 2.5) * 2.5;
          const chiesto = (kg / KG[id] - 1) / 0.03;
          const voto = 7 + chiesto - forma + (d() - 0.5) * 0.6;
          const fatte = voto > 9.7 ? Math.max(1, reps - Math.ceil(voto - 9.7)) : reps;
          for (let s = 1; s <= 2; s++) logs.push({ session_key: key, esercizio_id: id, serie: s, lato: '', unita: 'reps', quantita_prevista: reps, quantita_fatta: fatte, carico_previsto_kg: kg, carico_fatto_kg: kg, rpe: Math.min(10, Math.max(3, Math.round(voto))), created_at: `${oggi}T18:00:00Z` });
        }
        const p = L.provaSeduta({ logs, sessionKey: key });
        if (prova && p.esito !== 'non_si_vede') {
          e.prove[p.esito] = (e.prove[p.esito] ?? 0) + 1; esitiSpossato.push(p.esito); eventi.push(`seduta: ${p.esito.replace(/_/g, ' ')}`);
          if (p.esito === 'vera') { confermata = true; leggera = 0.75; }
          if (p.esito !== 'da_rivedere') prova = false;
        }
      }
      if (g === 6) partite.push(oggi);
    }
    // Quello che succede davvero nel corpo, che l'app non vede
    const eff = fatto * leggera; const troppo = eff + (r.extra?.(w) ?? 0) - r.regge;
    debito = Math.max(0, debito + (troppo > 0 ? troppo * 0.8 : 0)) * (scarico ? 0.35 : troppo > 0 ? 1 : 0.6);
    forza += Math.max(0, 0.45 * eff - debito * 0.6);
    e.piccoDebito = Math.max(e.piccoDebito, debito);
    // Domenica sera: la lettura
    const dom = addDays(lun, 6);
    const l = L.letturaSettimana({ logs, storico, oggi: dom, dopoScarico: scarico, confermata, cambiato, lavoroSalito: L.lavoroSalito(passate), caricoAppSalito: passate.length > 1 && eff > passate[passate.length - 2].lavoro * 1.15 });
    const ven = [4, 5, 6].map((g) => L.confronta(storico, addDays(lun, g), partite)).filter((x) => x !== null);
    passate.push({ lunedi: lun, lavoro: eff, scarico, coreScesi: l.core === 'scendono', frescoAllaPartita: ven.length ? ven.filter((x) => x!.quanto === 'molto').length < 2 : null, campanello: l.decisione === 'scarica' || l.decisione === 'torna_al_retto', piuStanco: l.stanchezza === 'un_po' || l.stanchezza === 'molto', senzaFrutti: l.core === 'fermi' && L.lavoroSalito([...passate, { lunedi: lun, lavoro: eff, scarico, coreScesi: false, frescoAllaPartita: null, campanello: false }]) });
    e.decisioni[l.decisione] = (e.decisioni[l.decisione] ?? 0) + 1;
    if (['scarica', 'chiedi', 'torna_al_retto'].includes(l.decisione)) e.cause.push(...l.cause);
    e.righe.push(`S${String(w).padStart(2)} ${scarico ? 'scarico' : `spinta ${spinta}`} · lavoro ${eff.toFixed(2)} (regge ${r.regge}) · fatica vera ${debito.toFixed(2)} · forza ${forza.toFixed(1)} · core ${l.core}, stanchezza ${l.stanchezza} → ${l.decisione} (${l.volume})${l.cause.length ? ` [${l.cause.join(', ')}]` : ''}${eventi.length ? `\n      ${eventi.join(' · ')}` : ''}`);
    // La settimana dopo
    if (scarico) scaricoTra = 3; else scaricoTra--;
    if (!adatta) { if (!scarico) lavoro *= 1.1; continue; }
    if (l.decisione === 'scarica' && !scarico) scaricoTra = 0;
    const q = L.quantoRegge(passate);
    if (q.tetto != null) lavoro = l.volume === 'su' || q.modo === 'qualita' ? q.tetto : Math.min(lavoro, q.tetto);
    e.lavoroFinale = lavoro; e.qualita = q.modo === 'qualita';
  }
  e.debitoFinale = debito; e.forza = forza;
  return e;
}
