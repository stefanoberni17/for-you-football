/**
 * Cosa portare alla seduta (19/12, dal giro di prova: la pagina della seduta non diceva che servono palla, cinesini o una
 * porta). Dagli esercizi della seduta: l'attrezzatura del catalogo v2, la qualità (tecnica = pallone) e qualche parola
 * del nome (porta, cinesini, muro). Solo un aiuto: niente blocca la seduta.
 */
import { esercizioV2ById } from './trainingCatalogV2';
import { esercizioById } from './trainingCatalog';

export interface ItemAttrezzi { esercizio_id: string; carico_kg?: number | null }

const ORDINE = ['un pallone', 'una porta', 'cinesini', 'un muro', 'spazio per correre', 'un rullo', 'elastici', 'kettlebell', 'manubri', 'una palla medica', 'una sbarra', 'la palestra', 'la headball', 'un compagno'] as const;
type Cosa = (typeof ORDINE)[number];

export function cosaPortare(items: readonly ItemAttrezzi[]): string[] {
  const serve = new Set<Cosa>();
  for (const it of items) {
    const id = it.esercizio_id;
    const v1 = esercizioById(id);
    if (v1) {
      if (/^(pall|muro|cond)-/.test(id)) serve.add('un pallone');
      if (/^muro-/.test(id)) serve.add('un muro');
      if (v1.area === 'tirata' && !/rematore|tavolo|row/i.test(v1.nome)) serve.add('una sbarra');
      continue;
    }
    const e = esercizioV2ById(id);
    if (!e) continue;
    const nome = `${e.nome} ${e.nomeEn ?? ''}`;
    const att = String(e.attrezzatura || '');
    if (/^tecnica/.test(e.qualita) || !/medicine ball/i.test(nome) && /\bball\b|palla|pallone|dribbl|shot|tiri?\b|palleggi|passaggi|volley|juggl/i.test(nome)) serve.add('un pallone');
    if (/goal|porta|shot|tiri? in porta/i.test(nome)) serve.add('una porta');
    if (/cone|cinesin|slalom|box/i.test(nome)) serve.add('cinesini');
    if (/wall|muro/i.test(nome) && !/wall sit|wall drive/i.test(nome)) serve.add('un muro');
    if (/foam|roll/i.test(nome)) serve.add('un rullo');
    if (/band|elastic/i.test(nome)) serve.add('elastici');
    if (att === 'kettlebell' || /kettlebell|\bkb\b/i.test(nome)) serve.add('kettlebell');
    else if (att === 'manubri' || /dumbbell|manubri/i.test(nome)) serve.add('manubri');
    if (att === 'palla medica') serve.add('una palla medica');
    if (att === 'sbarra') serve.add('una sbarra');
    if (att === 'palestra') serve.add('la palestra');
    if (att === 'headball') serve.add('la headball');
    if (att === 'campo' || /sprint|fartlek|run|corsa|navetta|shuttle/i.test(nome)) serve.add('spazio per correre');
    if (e.inCoppia) serve.add('un compagno');
  }
  return ORDINE.filter((c) => serve.has(c));
}

/** «Ti serve: un pallone, cinesini e una porta.» (null se non serve niente oltre al corpo) */
export function fraseCosaPortare(items: readonly ItemAttrezzi[]): string | null {
  const c = cosaPortare(items);
  if (!c.length) return null;
  return `Ti serve: ${c.length === 1 ? c[0] : `${c.slice(0, -1).join(', ')} e ${c[c.length - 1]}`}.`;
}
