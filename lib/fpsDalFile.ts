/**
 * I fotogrammi al secondo scritti nel file video (13/12, Ste: «ho caricato un video normale a 120»). Il browser non
 * li dice, e Safari riproducendo ne consegna 30-60 anche da un video a 120: la pagina li legge dall'intestazione del
 * file (MP4 e MOV, quelli di iPhone e Android) e, se sono di più, rilegge il video un fotogramma alla volta.
 *
 * Si legge il box `moov`: per la traccia video (`hdlr` = `vide`) la scala dei tempi (`mdhd`) e la durata dei
 * fotogrammi (`stts`). La durata più frequente dà i fotogrammi al secondo (così le pause e i tratti strani non
 * contano). Modulo puro tranne `fpsDalFile`, che legge solo i pezzi del file che servono.
 */

interface Box { tipo: string; inizio: number; dati: number; fine: number }

function boxes(v: DataView, da: number, a: number): Box[] {
  const out: Box[] = [];
  let o = da;
  while (o + 8 <= a) {
    let dim = v.getUint32(o);
    const tipo = String.fromCharCode(v.getUint8(o + 4), v.getUint8(o + 5), v.getUint8(o + 6), v.getUint8(o + 7));
    let dati = o + 8;
    if (dim === 1) { if (o + 16 > a) break; dim = Number(v.getBigUint64(o + 8)); dati = o + 16; }
    else if (dim === 0) dim = a - o;
    if (dim < 8 || o + dim > a) break;
    out.push({ tipo, inizio: o, dati, fine: o + dim });
    o += dim;
  }
  return out;
}

/** I fotogrammi al secondo della traccia video dentro un box `moov` (dall'inizio del box), o null. */
export function fpsDaMoov(buf: ArrayBuffer): number | null {
  const v = new DataView(buf);
  const moov = boxes(v, 0, buf.byteLength).find((b) => b.tipo === 'moov');
  if (!moov) return null;
  for (const trak of boxes(v, moov.dati, moov.fine).filter((b) => b.tipo === 'trak')) {
    const mdia = boxes(v, trak.dati, trak.fine).find((b) => b.tipo === 'mdia');
    if (!mdia) continue;
    const figli = boxes(v, mdia.dati, mdia.fine);
    const hdlr = figli.find((b) => b.tipo === 'hdlr');
    if (!hdlr || hdlr.dati + 12 > hdlr.fine) continue;
    const gestore = String.fromCharCode(...[8, 9, 10, 11].map((k) => v.getUint8(hdlr.dati + k)));
    if (gestore !== 'vide') continue;
    const mdhd = figli.find((b) => b.tipo === 'mdhd');
    if (!mdhd) continue;
    const versione = v.getUint8(mdhd.dati);
    const scala = v.getUint32(mdhd.dati + (versione === 1 ? 20 : 12));
    const minf = figli.find((b) => b.tipo === 'minf');
    const stbl = minf && boxes(v, minf.dati, minf.fine).find((b) => b.tipo === 'stbl');
    const stts = stbl && boxes(v, stbl.dati, stbl.fine).find((b) => b.tipo === 'stts');
    if (!stts || !scala) continue;
    const n = v.getUint32(stts.dati + 4);
    let meglio = { conta: 0, durata: 0 };
    for (let i = 0; i < n; i++) {
      const o = stts.dati + 8 + i * 8;
      if (o + 8 > stts.fine) break;
      const conta = v.getUint32(o), durata = v.getUint32(o + 4);
      if (conta > meglio.conta && durata > 0) meglio = { conta, durata };
    }
    if (!meglio.durata) continue;
    return scala / meglio.durata;
  }
  return null;
}

/** I fotogrammi al secondo del file (MP4/MOV), leggendo solo l'intestazione; null se non si capisce (es. WebM). */
export async function fpsDalFile(file: Blob): Promise<number | null> {
  try {
    let o = 0;
    for (let giri = 0; giri < 200 && o + 8 <= file.size; giri++) {
      const testa = new DataView(await file.slice(o, o + 16).arrayBuffer());
      let dim = testa.getUint32(0);
      const tipo = String.fromCharCode(testa.getUint8(4), testa.getUint8(5), testa.getUint8(6), testa.getUint8(7));
      if (dim === 1) dim = Number(testa.getBigUint64(8));
      else if (dim === 0) dim = file.size - o;
      if (dim < 8) return null;
      if (tipo === 'moov') {
        if (dim > 64 * 1024 * 1024) return null;
        return fpsDaMoov(await file.slice(o, o + dim).arrayBuffer());
      }
      o += dim;
    }
  } catch { /* file che non si legge */ }
  return null;
}
