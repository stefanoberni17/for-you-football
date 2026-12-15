/**
 * «Fatto bene?» sulle tenute, dal video (14/12, Ste: «potremmo usarlo per esercizi che devono andare a tempo, o
 * tenute, o isometrie»). Modulo puro. Plank, wall sit e affondo isometrico, di lato: sono i test di tenuta che il Campo
 * ha già (`test-core`, `t2-wall-sit`, `t2-affondo-iso-dx/sx`, «quanti secondi tieni con la forma pulita»). Il video
 * conta i secondi senza cronometro e decide quando la forma cede, con il motivo.
 *
 * Per ogni fotogramma: la posizione è giusta (regole larghe, assolute) e la misura chiave (plank: il bacino rispetto
 * alla linea spalla-caviglia; wall sit e affondo: l'angolo del ginocchio). La tenuta comincia quando la posizione è
 * giusta per `INIZIO_S`; la misura di partenza è la mediana dei primi secondi; finisce quando la posizione non è più
 * giusta, o la misura si sposta dalla partenza oltre la tolleranza, per almeno `FINE_S`. Soglie mie (14/12), da tarare
 * con Ste sui video veri.
 */
import { mediana, type Fotogramma, type Punto } from './analisiSalti';

export type Tenuta = 'plank' | 'wall_sit' | 'affondo_iso';

/** Giusta per così (secondi) di fila: la tenuta comincia */
export const INIZIO_S = 1;
/** Ferma: nel secondo d'inizio la misura non si muove più di così (gradi) */
export const STABILE = 8;
/** La misura di partenza: la mediana di questi secondi dall'inizio */
export const PARTENZA_S = 2;
/** Fuori posizione per così (secondi) di fila: la tenuta è finita (prima, è un'oscillazione) */
export const FINE_S = 0.7;
/** Senza la posa per più di così (secondi) durante la tenuta: ti ho perso */
export const PERSO_S = 1.5;

/** Quanto la misura può spostarsi dalla partenza (gradi) */
export const TOLLERANZA: Record<Tenuta, number> = { plank: 10, wall_sit: 15, affondo_iso: 15 };

const ANG = (a: Punto, b: Punto, c: Punto) => {
  const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
  const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  return d ? (Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))) * 180) / Math.PI : NaN;
};
/** Inclinazione dalla verticale (gradi) del segmento a→b */
const DALLA_VERTICALE = (a: Punto, b: Punto) => (Math.atan2(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 180) / Math.PI;
const visibile = (q: Punto | undefined) => !!q && q.v >= 0.5;

/** Il lato del corpo che si vede meglio (di lato uno dei due è nascosto): sinistro (11, 23, 25, 27) o destro */
export function latoVisibile(fotogrammi: Fotogramma[]): 'sx' | 'dx' {
  let sx = 0, dx = 0;
  for (const f of fotogrammi) {
    if (!f.punti) continue;
    for (const i of [11, 23, 25, 27]) sx += f.punti[i]?.v ?? 0;
    for (const i of [12, 24, 26, 28]) dx += f.punti[i]?.v ?? 0;
  }
  return sx >= dx ? 'sx' : 'dx';
}

export interface Lettura {
  /** la posizione è giusta, per le regole larghe */
  giusta: boolean;
  /** la misura chiave (gradi) */
  misura: number;
  /** cosa non va, se non è giusta */
  perche?: string;
}

/** Plank: + = bacino sotto la linea spalla-caviglia (cede), − = bacino alto */
export function letturaPlank(p: Punto[], lato: 'sx' | 'dx'): Lettura | null {
  const [s, h, k, a] = (lato === 'sx' ? [11, 23, 25, 27] : [12, 24, 26, 28]).map((i) => p[i]);
  if (![s, h, a].every(visibile)) return null;
  const lunghezza = Math.hypot(a.x - s.x, a.y - s.y);
  if (!lunghezza) return null;
  // il bacino rispetto alla linea spalla-caviglia: angolo con il segno (sotto la linea = +, l'immagine ha y in giù)
  const piega = 180 - ANG(s, h, a);
  const yLinea = s.y + ((a.y - s.y) * (h.x - s.x)) / (a.x - s.x || 1e-6);
  const misura = h.y > yLinea ? piega : -piega;
  const orizzontale = 90 - DALLA_VERTICALE(s, a);
  if (orizzontale > 35) return { giusta: false, misura, perche: 'non sei più in plank' };
  if (visibile(k) && ANG(h, k, a) < 150) return { giusta: false, misura, perche: 'le ginocchia sono scese' };
  if (Math.abs(misura) > 25) return { giusta: false, misura, perche: misura > 0 ? 'il bacino è sceso' : 'il bacino è salito' };
  return { giusta: true, misura };
}

/** Wall sit: l'angolo del ginocchio (90 = coscia orizzontale) */
export function letturaWallSit(p: Punto[], lato: 'sx' | 'dx'): Lettura | null {
  const [s, h, k, a] = (lato === 'sx' ? [11, 23, 25, 27] : [12, 24, 26, 28]).map((i) => p[i]);
  if (![s, h, k, a].every(visibile)) return null;
  const misura = ANG(h, k, a);
  if (misura > 125) return { giusta: false, misura, perche: 'ti sei alzato' };
  if (misura < 60) return { giusta: false, misura, perche: 'sei sceso troppo' };
  if (DALLA_VERTICALE(s, h) > 30) return { giusta: false, misura, perche: 'la schiena si è staccata dal muro' };
  return { giusta: true, misura };
}

/** Affondo isometrico: l'angolo del ginocchio davanti (la gamba con la coscia più orizzontale) */
export function letturaAffondo(p: Punto[]): Lettura | null {
  const sp = { x: (p[11].x + p[12].x) / 2, y: (p[11].y + p[12].y) / 2, v: Math.max(p[11].v, p[12].v) };
  const an = { x: (p[23].x + p[24].x) / 2, y: (p[23].y + p[24].y) / 2, v: Math.max(p[23].v, p[24].v) };
  const gambe = [[25, 27], [26, 28]].map(([ki, ai]) => ({ k: p[ki], a: p[ai] })).filter((g) => visibile(g.k) && visibile(g.a));
  if (gambe.length < 2 || !visibile(an) || !visibile(sp)) return null;
  // la coscia davanti è quella più orizzontale
  const orizz = (g: { k: Punto }) => Math.abs(g.k.y - an.y) / (Math.hypot(g.k.x - an.x, g.k.y - an.y) || 1);
  const [davanti, dietro] = orizz(gambe[0]) <= orizz(gambe[1]) ? [gambe[0], gambe[1]] : [gambe[1], gambe[0]];
  const misura = ANG(an, davanti.k, davanti.a);
  if (misura > 130) return { giusta: false, misura, perche: 'ti sei alzato' };
  if (misura < 60) return { giusta: false, misura, perche: 'sei sceso troppo' };
  if (ANG(an, dietro.k, dietro.a) > 160) return { giusta: false, misura, perche: 'la gamba dietro si è distesa' };
  if (DALLA_VERTICALE(sp, an) > 30) return { giusta: false, misura, perche: 'il busto si è piegato in avanti' };
  return { giusta: true, misura };
}

export interface RisultatoTenuta {
  tenuta: Tenuta;
  /** quando comincia la tenuta (secondi del video) */
  inizio: number | null;
  /** secondi tenuti con la forma giusta */
  secondi: number;
  /** la forma ha ceduto (false: il video è finito prima, o ti ho perso) */
  ceduta: boolean;
  /** perché è finita */
  motivo: string | null;
  /** la misura chiave: alla partenza, negli ultimi 3 secondi, e lo spostamento più grande */
  partenza: number | null;
  fine: number | null;
  avvisi: string[];
}

const leggi = (t: Tenuta, p: Punto[], lato: 'sx' | 'dx') => (t === 'plank' ? letturaPlank(p, lato) : t === 'wall_sit' ? letturaWallSit(p, lato) : letturaAffondo(p));

export function analizzaTenuta(tenuta: Tenuta, fotogrammi: Fotogramma[]): RisultatoTenuta {
  const lato = latoVisibile(fotogrammi);
  const tol = TOLLERANZA[tenuta];
  const righe = fotogrammi.map((f) => ({ t: f.t, l: f.punti ? leggi(tenuta, f.punti, lato) : null }));
  const vuoto: RisultatoTenuta = { tenuta, inizio: null, secondi: 0, ceduta: false, motivo: null, partenza: null, fine: null, avvisi: [] };

  // l'inizio: giusta per INIZIO_S di fila (i buchi senza posa non interrompono, ma non contano)
  // e ferma: la misura non si muove più di `STABILE` gradi in quel secondo (nel wall sit e nell'affondo si scende
  // dentro la posizione giusta, la tenuta comincia quando ci si ferma)
  let inizio: number | null = null;
  const valide = righe.filter((r) => r.l) as { t: number; l: Lettura }[];
  for (let i = 0; i < valide.length && inizio == null; i++) {
    if (!valide[i].l.giusta) continue;
    const w: number[] = [];
    for (let j = i; j < valide.length; j++) {
      if (!valide[j].l.giusta) break;
      w.push(valide[j].l.misura);
      if (Math.max(...w) - Math.min(...w) > STABILE) break;
      if (valide[j].t - valide[i].t >= INIZIO_S) { inizio = valide[i].t; break; }
    }
  }
  if (inizio == null) {
    vuoto.avvisi.push(tenuta === 'plank' ? 'Non ti vedo in plank: telefono di lato, tutto il corpo dentro, dalla testa ai piedi.'
      : 'Non ti vedo in posizione: telefono di lato, tutto il corpo dentro, e una coscia parallela a terra.');
    return vuoto;
  }
  const part = righe.filter((r) => r.l?.giusta && r.t >= (inizio as number) && r.t <= (inizio as number) + PARTENZA_S).map((r) => (r.l as Lettura).misura);
  const partenza = mediana(part);

  // la fine: fuori posizione o fuori tolleranza per FINE_S di fila
  let fine: number | null = null, motivo: string | null = null, fuoriDa: number | null = null, fuoriPerche: string | null = null, ultimoVisto = inizio, perso = false;
  for (const r of righe) {
    if (r.t < inizio) continue;
    if (!r.l) { if (r.t - ultimoVisto > PERSO_S) { perso = true; fine = ultimoVisto; break; } continue; }
    ultimoVisto = r.t;
    const scosta = r.l.misura - partenza;
    const perche = !r.l.giusta ? (r.l.perche as string)
      : Math.abs(scosta) > tol ? (tenuta === 'plank' ? (scosta > 0 ? 'il bacino è sceso' : 'il bacino è salito') : scosta > 0 ? 'ti sei alzato' : 'sei sceso')
      : null;
    if (perche) {
      if (fuoriDa == null) { fuoriDa = r.t; fuoriPerche = perche; }
      if (r.t - fuoriDa >= FINE_S) { fine = fuoriDa; motivo = fuoriPerche; break; }
    } else { fuoriDa = null; fuoriPerche = null; }
  }
  const avvisi: string[] = [];
  const ultimo = righe[righe.length - 1]?.t ?? inizio;
  if (perso) avvisi.push('A un certo punto ti ho perso di vista: il tempo si ferma lì. Tieni tutto il corpo dentro l\'inquadratura.');
  else if (fine == null) avvisi.push('Il video è finito mentre tenevi ancora: questo è il minimo. Ferma il video solo dopo aver ceduto.');
  const tFine = fine ?? ultimo;
  const ultimi = righe.filter((r) => r.l && r.t >= tFine - 3 && r.t <= tFine).map((r) => (r.l as Lettura).misura);
  return {
    tenuta, inizio, secondi: Math.max(0, tFine - inizio), ceduta: motivo != null, motivo,
    partenza, fine: ultimi.length ? mediana(ultimi) : null, avvisi,
  };
}

const gradi = (x: number) => `${Math.round(Math.abs(x))}°`;

/** Le righe da mostrare: quanto, perché è finita, com'era la forma */
export function righeTenuta(r: RisultatoTenuta): string[] {
  if (r.inizio == null) return [];
  const out = [`Tenuta pulita: ${Math.round(r.secondi)} secondi`];
  if (r.motivo) out.push(`Finita perché ${r.motivo}.`);
  if (r.partenza != null) {
    if (r.tenuta === 'plank') {
      out.push(`Bacino all'inizio: ${Math.abs(r.partenza) < 5 ? 'in linea' : `${gradi(r.partenza)} ${r.partenza > 0 ? 'sotto' : 'sopra'} la linea`}${r.fine != null ? `; alla fine: ${Math.abs(r.fine) < 5 ? 'in linea' : `${gradi(r.fine)} ${r.fine > 0 ? 'sotto' : 'sopra'}`}` : ''}`);
    } else {
      out.push(`Ginocchio all'inizio: ${gradi(r.partenza)}${r.fine != null ? `, alla fine: ${gradi(r.fine)}` : ''} (90° = coscia parallela a terra)`);
    }
  }
  return out;
}
