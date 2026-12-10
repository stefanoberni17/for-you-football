import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { stile } from "../reel/stile";

// Prova "esercizio animato" (10/12): Bear Crawl in avanti, vista di lato.
// Niente AI: la figura è uno scheletro 2D con cinematica inversa, il passo è un ciclo
// a coppie diagonali (mano destra + piede sinistro, poi mano sinistra + piede destro).
// La camera segue il corpo: a scorrere sono i segni sul pavimento.
// Due look: "piatto" (sagoma pulita sui colori dell'app) e "studio" (manichino grigio
// in studio scuro con pavimento a specchio e scie verdi, come il video di esempio).

type Look = "piatto" | "studio";
type P = [number, number];

const FPS = 30;
const CICLO = 1.5 * FPS; // frame per un ciclo completo (due passi)
const PASSO = 120; // px di avanzamento per ciclo
const PAV = 1240; // y del pavimento
const SPALLA_Y = PAV - 270;
const ANCA_Y = PAV - 238;
const SPALLA_X = 760; // la camera segue: spalla e anca restano ferme in x
const ANCA_X = 380;
const BRACCIO = 140;
const AVAMBRACCIO = 135;
const COSCIA = 185;
const STINCO = 200;
const CAVIGLIA_SU = 40; // la caviglia sta un po' sopra il pavimento (si è sulle punte)
const PIEDE_DIETRO = 190; // caviglia dietro l'anca, così il ginocchio cade sotto l'anca
const SOLLEVA_MANO = 46;
const SOLLEVA_PIEDE = 38;

const ZOOM = 1.2; // la figura si ingrandisce attorno al centro del pavimento
const Z = (q: P): P => [540 + (q[0] - 540) * ZOOM, PAV + (q[1] - PAV) * ZOOM];
const ZT = `translate(540 ${PAV}) scale(${ZOOM}) translate(-540 ${-PAV})`;

const smooth = (x: number) => x * x * (3 - 2 * x);

// Cinematica inversa a due segmenti. piega = +1 / -1 sceglie da che parte va il gomito.
const ik = (a: P, b: P, l1: number, l2: number, piega: number): P => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.5);
  const ang = Math.atan2(dy, dx);
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const off = Math.acos(Math.max(-1, Math.min(1, c)));
  const t = ang + piega * off;
  return [a[0] + l1 * Math.cos(t), a[1] + l1 * Math.sin(t)];
};

// Posizione (in coordinate del mondo) di una mano o di un piede al frame f.
// fase 0 = si muove nella prima metà del ciclo, 0.5 = nella seconda.
const appoggio = (f: number, fase: number, base: number, solleva: number) => {
  const u = f / CICLO - fase;
  const n = Math.floor(u);
  const fr = u - n;
  const posto = (k: number) => base + PASSO * (k - 1 + fase + 0.75);
  if (fr < 0.5) {
    const s = smooth(fr / 0.5);
    const x = posto(n) + (posto(n + 1) - posto(n)) * s;
    return { x, su: Math.sin(Math.PI * (fr / 0.5)) * solleva, inAria: true };
  }
  return { x: posto(n + 1), su: 0, inAria: false };
};

const corpoX = (f: number) => (PASSO * f) / CICLO; // avanzamento del corpo nel mondo

const posa = (f: number) => {
  const cx = corpoX(f);
  // piccolo ondeggiamento laterale del busto che in vista laterale diventa su/giù minimo
  const respiro = Math.sin((f / CICLO) * Math.PI * 4) * 2;
  const spalla: P = [SPALLA_X, SPALLA_Y + respiro];
  const anca: P = [ANCA_X, ANCA_Y + respiro];
  const mano = (fase: number) => {
    const a = appoggio(f, fase, SPALLA_X + 10, SOLLEVA_MANO);
    const m: P = [a.x - cx, PAV - 8 - a.su];
    return { spalla, gomito: ik(spalla, m, BRACCIO, AVAMBRACCIO, -1), mano: m, inAria: a.inAria };
  };
  const piede = (fase: number) => {
    const a = appoggio(f, fase, ANCA_X - PIEDE_DIETRO, SOLLEVA_PIEDE);
    const cav: P = [a.x - cx, PAV - CAVIGLIA_SU - a.su];
    const gin = ik(anca, cav, COSCIA, STINCO, -1); // ginocchio sotto l'anca, vicino a terra
    const punta: P = [cav[0] - 34, PAV - 4 - a.su * 0.6];
    return { anca, ginocchio: gin, caviglia: cav, punta, inAria: a.inAria };
  };
  return {
    // lato vicino = destro, lato lontano = sinistro
    manoD: mano(0),
    piedeS: piede(0),
    manoS: mano(0.5),
    piedeD: piede(0.5),
    spalla,
    anca,
  };
};

// ---------- disegno ----------

const Segmento: React.FC<{ a: P; b: P; w: number; col: string }> = ({ a, b, w, col }) => (
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={col} strokeWidth={w} strokeLinecap="round" />
);

const Figura: React.FC<{ f: number; look: Look; specchio?: boolean }> = ({ f, look }) => {
  const p = posa(f);
  const studio = look === "studio";
  const pelle = studio ? "url(#grigio)" : "#e8f5ee";
  const pelleLontano = studio ? "#6b7570" : "#7fa892";
  const shorts = studio ? "#7ee8bf" : stile.verde;
  const scarpe = studio ? "#7ee8bf" : stile.verde;
  const testa: P = [p.spalla[0] + 92, p.spalla[1] - 18];

  const gamba = (g: ReturnType<typeof posa>["piedeD"], col: string, scarpa: string) => (
    <g>
      <Segmento a={g.anca} b={g.ginocchio} w={58} col={col} />
      <Segmento a={g.ginocchio} b={g.caviglia} w={46} col={col} />
      <Segmento a={g.caviglia} b={g.punta} w={36} col={scarpa} />
    </g>
  );
  const braccio = (b: ReturnType<typeof posa>["manoD"], col: string) => (
    <g>
      <Segmento a={b.spalla} b={b.gomito} w={44} col={col} />
      <Segmento a={b.gomito} b={b.mano} w={38} col={col} />
      <circle cx={b.mano[0]} cy={b.mano[1]} r={20} fill={col} />
    </g>
  );

  return (
    <g>
      {/* lato lontano, più scuro */}
      {gamba(p.piedeS, pelleLontano, studio ? "#3f8f72" : "#1c8a50")}
      {braccio(p.manoS, pelleLontano)}
      {/* busto */}
      <Segmento a={p.anca} b={p.spalla} w={118} col={pelle} />
      {/* pancaloncini */}
      <Segmento a={[p.anca[0] + 50, p.anca[1] + 4]} b={[p.anca[0] - 8, p.anca[1] + 12]} w={112} col={shorts} />
      {/* collo e testa */}
      <Segmento a={p.spalla} b={testa} w={44} col={pelle} />
      <circle cx={testa[0] + 10} cy={testa[1] - 4} r={50} fill={pelle} />
      {/* lato vicino */}
      {gamba(p.piedeD, pelle, scarpe)}
      {braccio(p.manoD, pelle)}
    </g>
  );
};

// Scia verde dietro mani e ginocchia vicine (ultimi frame).
const Scia: React.FC<{ f: number }> = ({ f }) => {
  const N = 14;
  const punti = (sel: (q: ReturnType<typeof posa>) => P) =>
    Array.from({ length: N }, (_, i) => sel(posa(Math.max(0, f - i * 1.2))));
  const traccia = (pts: P[], key: string) =>
    pts.slice(1).map((q, i) => (
      <line
        key={key + i}
        x1={pts[i][0]}
        y1={pts[i][1]}
        x2={q[0]}
        y2={q[1]}
        stroke={stile.verde}
        strokeWidth={14 * (1 - i / N)}
        strokeLinecap="round"
        opacity={0.75 * (1 - i / N)}
      />
    ));
  return (
    <g filter="url(#bagliore)">
      {traccia(punti((q) => q.manoD.mano), "m")}
      {traccia(punti((q) => q.piedeD.ginocchio), "g")}
    </g>
  );
};

const Pavimento: React.FC<{ f: number; look: Look }> = ({ f, look }) => {
  const off = corpoX(f) % 160;
  const segni = Array.from({ length: 10 }, (_, i) => i * 160 - off);
  return (
    <g>
      {segni.map((x, i) => (
        <line
          key={i}
          x1={x}
          y1={PAV + 2}
          x2={x}
          y2={PAV + (look === "studio" ? 14 : 22)}
          stroke={look === "studio" ? "rgba(126,232,191,0.35)" : "rgba(255,255,255,0.25)"}
          strokeWidth={4}
        />
      ))}
      <line x1={0} y1={PAV} x2={1080} y2={PAV} stroke={look === "studio" ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.5)"} strokeWidth={4} />
    </g>
  );
};

// ---------- etichette ----------

const mono = "'DejaVu Sans Mono', 'Menlo', monospace";

const Etichetta: React.FC<{
  testo: string;
  da: number;
  a: number;
  x: number;
  y: number;
  verso: P; // dove punta la linea
  look: Look;
}> = ({ testo, da, a, x, y, verso, look }) => {
  const f = useCurrentFrame();
  const o = Math.min(
    interpolate(f, [da, da + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(f, [a - 8, a], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  if (o <= 0) return null;
  const studio = look === "studio";
  return (
    <g opacity={o}>
      <line x1={x} y1={verso[1] < y ? y - 62 : y + 6} x2={verso[0]} y2={verso[1]} stroke={stile.verde} strokeWidth={3} strokeDasharray={studio ? "8 8" : undefined} />
      <circle cx={verso[0]} cy={verso[1]} r={9} fill={stile.verde} />
      <text
        x={x}
        y={y - 14}
        textAnchor="middle"
        fill={studio ? stile.verde : stile.bianco}
        fontFamily={studio ? mono : stile.font}
        fontWeight={studio ? 700 : 800}
        fontSize={studio ? 34 : 46}
        letterSpacing={studio ? 2 : 0}
        style={studio ? undefined : { ...stile.contorno, WebkitTextStroke: "8px #000" }}
      >
        {testo}
      </text>
    </g>
  );
};

export const BearCrawl: React.FC<{ look: Look }> = ({ look }) => {
  const f = useCurrentFrame();
  const studio = look === "studio";
  const p = posa(f);
  const S = 3 * FPS; // durata di ogni etichetta

  return (
    <AbsoluteFill style={{ background: studio ? "#050807" : "#0b1f14" }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <defs>
          <radialGradient id="faro" cx="50%" cy="58%" r="55%">
            <stop offset="0%" stopColor={studio ? "#2a322e" : "#13402a"} />
            <stop offset="100%" stopColor={studio ? "#050807" : "#0b1f14"} />
          </radialGradient>
          <linearGradient id="grigio" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d9dedb" />
            <stop offset="100%" stopColor="#8e9792" />
          </linearGradient>
          <linearGradient id="sfuma" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#000" stopOpacity={0.55} />
            <stop offset="60%" stopColor="#000" stopOpacity={1} />
          </linearGradient>
          <filter id="bagliore" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="sfoca">
            <feGaussianBlur stdDeviation="5" />
          </filter>
        </defs>
        <rect width={1080} height={1920} fill="url(#faro)" />

        {studio ? (
          <>
            {/* riflesso sul pavimento lucido */}
            <g transform={`translate(0 ${2 * PAV}) scale(1 -1)`} opacity={0.28} filter="url(#sfoca)">
              <g transform={ZT}>
                <Figura f={f} look={look} />
              </g>
            </g>
            <rect x={0} y={PAV} width={1080} height={1920 - PAV} fill="url(#sfuma)" opacity={0.7} />
            <ellipse cx={560} cy={PAV + 6} rx={420} ry={26} fill="#000" opacity={0.6} />
          </>
        ) : (
          <ellipse cx={560} cy={PAV + 6} rx={420} ry={20} fill="#000" opacity={0.35} />
        )}

        <g transform={ZT}>
          <Pavimento f={f} look={look} />
          {studio && <Scia f={f} />}
          <Figura f={f} look={look} />
        </g>

        <Etichetta look={look} testo={studio ? "MANI SOTTO LE SPALLE" : "Mani sotto le spalle"} da={10} a={10 + S} x={760} y={760} verso={Z([p.manoD.mano[0], p.manoD.mano[1] - 40])} />
        <Etichetta look={look} testo={studio ? "GINOCCHIA A 5 CM DA TERRA" : "Ginocchia a 5 cm da terra"} da={10 + S} a={10 + 2 * S} x={420} y={1500} verso={Z([p.piedeD.ginocchio[0], p.piedeD.ginocchio[1] + 26])} />
        <Etichetta look={look} testo={studio ? "MANO E PIEDE OPPOSTI INSIEME" : "Mano e piede opposti insieme"} da={10 + 2 * S} a={10 + 3 * S} x={540} y={760} verso={Z([p.manoD.mano[0], p.manoD.mano[1] - 40])} />
        <Etichetta look={look} testo={studio ? "SCHIENA PIATTA, BACINO FERMO" : "Schiena piatta, bacino fermo"} da={10 + 3 * S} a={10 + 4 * S} x={540} y={800} verso={Z([(p.anca[0] + p.spalla[0]) / 2, p.anca[1] - 50])} />
      </svg>

      {/* titolo in alto */}
      <div
        style={{
          position: "absolute",
          top: 230,
          width: "100%",
          textAlign: "center",
          color: studio ? stile.verde : stile.bianco,
          fontFamily: studio ? mono : stile.font,
          fontWeight: 800,
          fontSize: studio ? 40 : 72,
          letterSpacing: studio ? 3 : 0,
          lineHeight: 1.25,
        }}
      >
        {studio ? (
          <>
            BEAR CRAWL · AVANTI
            <div style={{ fontSize: 30, opacity: 0.7, marginTop: 10 }}>PER: CORE E SPALLE STABILI</div>
          </>
        ) : (
          <>
            Bear Crawl
            <div style={{ fontFamily: stile.fontAccento, fontStyle: "italic", fontSize: 50, color: stile.verdeChiaro, marginTop: 8 }}>
              in avanti
            </div>
          </>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const BEAR_CRAWL_FRAME = 10 + 4 * 3 * FPS;
