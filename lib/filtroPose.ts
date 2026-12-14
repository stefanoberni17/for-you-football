/**
 * Il filtro dei punti della posa prima di calcolare gli angoli (14/12, dalla ricerca su atterraggi e caviglia:
 * docs/ricerca-atterraggio-caviglia-2026-12.md). È lo standard della biomeccanica: prima si tolgono i punti poco
 * visibili e quelli di un fotogramma solo (mediana su tre), si riempiono i buchi brevi, poi un Butterworth passa-basso
 * applicato avanti e indietro (fase zero: non sposta nel tempo il punto più basso di un atterraggio). Un passa-basso
 * del 2° ordine avanti e indietro fa un 4° ordine. Modulo puro.
 *
 * Il taglio a 12 Hz tiene il movimento vero di un atterraggio e toglie il tremolio da un fotogramma all'altro; mai i
 * 2 Hz di uno degli studi su MediaPipe, che cancellano l'impatto. Sotto `FPS_MIN_FILTRO` (il taglio non starebbe sotto
 * la metà dei fotogrammi al secondo) non si filtra.
 */
import type { Fotogramma, Punto } from './analisiSalti';

export const TAGLIO_HZ = 12;
export const FPS_MIN_FILTRO = 26;
/** Un punto con la visibilità sotto così non si usa: si riempie dai vicini */
export const VISIBILITA_MIN = 0.3;
/** Buchi più lunghi di così (secondi) restano buchi */
export const BUCO_MAX_S = 0.1;

/** I coefficienti del Butterworth del 2° ordine passa-basso (trasformazione bilineare) */
export function coefficienti(taglio: number, fps: number) {
  const k = 1 / Math.tan((Math.PI * taglio) / fps);
  const q = Math.SQRT2;
  const b0 = 1 / (1 + q * k + k * k);
  return { b0, b1: 2 * b0, b2: b0, a1: 2 * (k * k - 1) * b0, a2: -(1 - q * k + k * k) * b0 };
}

function passa(x: number[], c: ReturnType<typeof coefficienti>): number[] {
  const y = new Array<number>(x.length);
  for (let n = 0; n < x.length; n++) {
    const x1 = n > 0 ? x[n - 1] : x[0], x2 = n > 1 ? x[n - 2] : x1;
    const y1 = n > 0 ? y[n - 1] : x[0], y2 = n > 1 ? y[n - 2] : y1;
    y[n] = c.b0 * x[n] + c.b1 * x1 + c.b2 * x2 + c.a1 * y1 + c.a2 * y2;
  }
  return y;
}

/** Butterworth avanti e indietro su una serie regolare, con i bordi riflessi (niente gradino all'inizio e alla fine) */
export function filtraSerie(x: number[], fps: number, taglio = TAGLIO_HZ): number[] {
  if (x.length < 4 || fps < FPS_MIN_FILTRO || taglio >= fps / 2) return [...x];
  const c = coefficienti(taglio, fps);
  const p = Math.min(x.length - 1, Math.max(3, Math.round(fps / taglio) * 3));
  const testa = Array.from({ length: p }, (_, i) => 2 * x[0] - x[p - i]);
  const coda = Array.from({ length: p }, (_, i) => 2 * x[x.length - 1] - x[x.length - 2 - i]);
  const lungo = [...testa, ...x, ...coda];
  const avanti = passa(lungo, c);
  const indietro = passa(avanti.reverse(), c).reverse();
  return indietro.slice(p, p + x.length);
}

const mediana = (v: number[]) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/**
 * I punti filtrati, agli stessi tempi dei fotogrammi. I fotogrammi possono avere passi diversi (la lettura veloce
 * fuori dai salti, il ritmo del file dentro): ogni coordinata si riporta su una griglia regolare al passo più comune,
 * si filtra e si rilegge ai tempi di prima. La visibilità resta quella di MediaPipe.
 */
export function filtraPunti(fotogrammi: Fotogramma[], taglio = TAGLIO_HZ): Fotogramma[] {
  const conPunti = fotogrammi.filter((f) => f.punti);
  if (conPunti.length < 4) return fotogrammi;
  const t = fotogrammi.map((f) => f.t);
  const passi = t.slice(1).map((x, i) => x - t[i]).filter((d) => d > 0);
  if (!passi.length) return fotogrammi;
  const dt = mediana(passi), fps = 1 / dt;
  if (fps < FPS_MIN_FILTRO) return fotogrammi;
  const nPunti = conPunti[0].punti!.length;
  const t0 = t[0], n = Math.round((t[t.length - 1] - t0) / dt) + 1;
  const griglia = Array.from({ length: n }, (_, i) => t0 + i * dt);
  const fuori = fotogrammi.map((f) => (f.punti ? f.punti.map((q) => ({ ...q })) : null));

  for (let k = 0; k < nPunti; k++) {
    for (const asse of ['x', 'y'] as const) {
      // i campioni buoni, con la mediana su tre contro il fotogramma sbagliato
      const grezzi = fotogrammi.map((f) => { const q = f.punti?.[k]; return q && q.v >= VISIBILITA_MIN ? q[asse] : null; });
      const puliti = grezzi.map((v, i) => {
        if (v == null) return null;
        const w = [grezzi[i - 1], v, grezzi[i + 1]].filter((z): z is number => z != null);
        return w.length === 3 ? mediana(w) : v;
      });
      const noti = puliti.map((v, i) => (v == null ? null : { t: t[i], v })).filter((z): z is { t: number; v: number } => z != null);
      if (noti.length < 4) continue;
      // sulla griglia: in mezzo a due campioni noti vicini si interpola, altrimenti è un buco
      let j = 0;
      const g: (number | null)[] = griglia.map((tg) => {
        while (j < noti.length - 1 && noti[j + 1].t < tg) j++;
        const a = noti[j], b = noti[Math.min(j + 1, noti.length - 1)];
        if (Math.abs(a.t - tg) < dt * 0.01) return a.v;
        if (Math.abs(b.t - tg) < dt * 0.01) return b.v;
        if (a.t <= tg && b.t >= tg && b.t - a.t <= BUCO_MAX_S + dt) return a.v + ((tg - a.t) / (b.t - a.t)) * (b.v - a.v);
        return null;
      });
      // si filtra ogni tratto continuo
      const filtrata: (number | null)[] = [...g];
      for (let i = 0; i < g.length;) {
        if (g[i] == null) { i++; continue; }
        let e = i; while (e < g.length && g[e] != null) e++;
        const f = filtraSerie(g.slice(i, e) as number[], fps, taglio);
        for (let q = i; q < e; q++) filtrata[q] = f[q - i];
        i = e;
      }
      // e si rilegge ai tempi dei fotogrammi
      fotogrammi.forEach((f, i) => {
        const q = fuori[i]?.[k]; if (!q) return;
        const pos = (t[i] - t0) / dt, i0 = Math.floor(pos), i1 = Math.min(n - 1, i0 + 1), fr = pos - i0;
        const a = filtrata[i0], b = filtrata[i1];
        if (a == null || b == null) return;
        q[asse] = a + fr * (b - a);
        if (grezzi[i] == null) q.v = Math.max(q.v, VISIBILITA_MIN); // riempito dai vicini: si può usare
      });
    }
  }
  return fotogrammi.map((f, i) => ({ t: f.t, punti: fuori[i] as Punto[] | null }));
}
