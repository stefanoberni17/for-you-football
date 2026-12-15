/**
 * La mobilità della caviglia dal video: il test del ginocchio al muro, ripreso di lato (14/12, Ste: «ripresa laterale
 * facendo il test di mobilità per la caviglia»).
 *
 * Il ragazzo è in affondo davanti a un muro e porta il ginocchio della gamba davanti verso il muro, con il tallone a
 * terra. Si gira con il telefono a terra, di lato e vicino: basta che si vedano bene piede e ginocchio.
 *
 * 15/12, sul video di Ste (IMG_1879, telefono a mezzo metro, la testa fuori e il piede dietro fuori): MediaPipe è
 * fatto per il corpo intero e sul primo piano delle gambe sbaglia (la tibia saltava da −27° a 41° tra un fotogramma e
 * l'altro, il tallone sempre «su»). Quindi niente analisi automatica: il ragazzo sceglie il fotogramma con il ginocchio
 * più avanti e il tallone giù e tocca quattro punti, tallone, punta, osso della caviglia e ginocchio. L'angolo della
 * tibia si misura rispetto al pavimento che passa per tallone e punta, così un telefono un po' storto non conta.
 *
 * Dalla ricerca del 14/12 (docs/ricerca-atterraggio-caviglia-2026-12.md): il metro o la livella sulla tibia sono più
 * precisi; il video basta per vedere cambi di qualche grado nel tempo e la differenza tra i lati.
 *
 * Modulo puro. Niente soglie per ora: solo i gradi, destra e sinistra.
 */
import type { Punto } from './analisiSalti';

type Xy = Pick<Punto, 'x' | 'y'>;

/** I punti da toccare, in ordine */
export const PUNTI_CAVIGLIA = ['tallone', 'punta', 'caviglia', 'ginocchio'] as const;
export const ISTRUZIONI_CAVIGLIA = [
  'Tocca il tallone, dove appoggia a terra.',
  'Tocca la punta del piede, a terra.',
  'Tocca l\'osso della caviglia, la sporgenza di lato.',
  'Tocca il centro del ginocchio, di lato.',
];
/** Il pavimento storto di più di così (gradi): si dice, l'angolo è già corretto */
export const CAV_PAVIMENTO_STORTO = 5;

export interface MisuraCaviglia {
  /** l'inclinazione della tibia in avanti, verso la punta, rispetto alla perpendicolare al pavimento (gradi) */
  angolo: number;
  /** quanto il pavimento (tallone → punta) è storto nell'immagine (gradi, + = la punta più in alto) */
  pavimento: number;
}

/**
 * La tibia (caviglia → ginocchio) rispetto al pavimento (tallone → punta): + = il ginocchio va verso la punta.
 * Null se i punti non hanno senso (piede di lunghezza zero, ginocchio sotto la caviglia).
 */
export function angoloDaPunti(tallone: Xy, punta: Xy, caviglia: Xy, ginocchio: Xy): MisuraCaviglia | null {
  const fx = punta.x - tallone.x, fy = punta.y - tallone.y;
  const lf = Math.hypot(fx, fy);
  if (lf < 1) return null;
  const ax = fx / lf, ay = fy / lf; // avanti, lungo il pavimento
  // la perpendicolare al pavimento verso l'alto (nell'immagine la y cresce verso il basso)
  let ux = ay, uy = -ax;
  if (uy > 0) { ux = -ux; uy = -uy; }
  const vx = ginocchio.x - caviglia.x, vy = ginocchio.y - caviglia.y;
  const su = vx * ux + vy * uy, avanti = vx * ax + vy * ay;
  if (su <= 0) return null;
  const pavimento = (Math.atan2(-fy, Math.abs(fx)) * 180) / Math.PI;
  return { angolo: (Math.atan2(avanti, su) * 180) / Math.PI, pavimento };
}

export function righeCaviglia(m: MisuraCaviglia): string[] {
  const righe = [`Tibia in avanti con il tallone a terra: ${Math.round(m.angolo)}°`];
  if (Math.abs(m.pavimento) > CAV_PAVIMENTO_STORTO) righe.push(`Il telefono era storto di ${Math.round(Math.abs(m.pavimento))}°: l'angolo è misurato dal pavimento, quindi va bene lo stesso.`);
  return righe;
}
