import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { FPS } from "./montaggio";
import { stile } from "./stile";

// Bastone contro frusta: la mano fa lo stesso movimento. Nel bastone tutto ruota insieme;
// nella frusta il movimento passa da un pezzo all'altro fino alla punta, che schiocca.
// Disegno stilizzato e rallentato, non una simulazione fisica. Il fatto vero: lo schiocco è
// la punta che supera la velocità del suono, mentre la punta del bastone va decine di volte
// più piano. Le barre lo mostrano solo come ordine di grandezza (la frusta esce dalla scala).

const FONDO = "#08170f";
const N = 16; // pezzi della frusta
const L = 640; // lunghezza (px)
const ANG_A = (-45 * Math.PI) / 180; // partenza: in alto
const ANG_B = (20 * Math.PI) / 180; // arrivo: in basso a destra
const D0 = 1.4; // durata del movimento della mano (s, rallentato)
const TAU = 0.07; // ritardo tra un pezzo e il successivo (s)
export const SCHIOCCO_S = D0 * 0.75 + N * TAU; // quando la punta schiocca

const liscio = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

const angoloBastone = (u: number) => ANG_A + (ANG_B - ANG_A) * liscio(u / D0);
// Ogni pezzo segue la mano con un ritardo: l'onda corre verso la punta.
const angoloPezzo = (u: number, i: number) => angoloBastone(u - i * TAU);

type Punto = [number, number];

const bastone = (u: number): Punto[] => {
  const a = angoloBastone(u);
  return [
    [0, 0],
    [L * Math.cos(a), L * Math.sin(a)],
  ];
};

const frusta = (u: number): Punto[] => {
  const p: Punto[] = [[0, 0]];
  for (let i = 0; i < N; i++) {
    const a = angoloPezzo(u, i);
    const [x, y] = p[p.length - 1];
    p.push([x + (L / N) * Math.cos(a), y + (L / N) * Math.sin(a)]);
  }
  return p;
};

const punta = (pts: Punto[]) => pts[pts.length - 1];
const vel = (f: (u: number) => Punto[], u: number) => {
  const [x1, y1] = punta(f(u));
  const [x0, y0] = punta(f(u - 1 / FPS));
  return Math.hypot(x1 - x0, y1 - y0);
};

// Massima del bastone: la sua barra arriva al 10 % della scala.
const MAX_BASTONE = (() => {
  let m = 0;
  for (let u = 0; u < D0 + 1; u += 1 / FPS) m = Math.max(m, vel(bastone, u));
  return m;
})();

const Pannello: React.FC<{
  titolo: string;
  forma: (u: number) => Punto[];
  u: number;
  top: number;
  verde: boolean;
  barra: number; // 0-1 della scala; oltre 1 esce dal riquadro
  etichetta?: string; // scritta accanto alla barra
}> = ({ titolo, forma, u, top, verde, barra, etichetta }) => {
  const pts = forma(u);
  const PX = 170;
  const PY = 330;
  const scia = Array.from({ length: 10 }, (_, k) =>
    punta(forma(u - (k + 1) / FPS)),
  );
  const colore = verde ? stile.verde : stile.bianco;
  const d = pts
    .map(([x, y], i) => `${i ? "L" : "M"}${PX + x},${PY + y}`)
    .join(" ");
  return (
    <div
      style={{ position: "absolute", top, left: 0, width: 1080, height: 760 }}
    >
      <div
        style={{
          position: "absolute",
          left: 60,
          top: 0,
          fontFamily: stile.font,
          fontWeight: 800,
          fontSize: 64,
          color: colore,
          letterSpacing: 2,
        }}
      >
        {titolo}
      </div>
      <svg width={1080} height={760} style={{ position: "absolute", top: 0 }}>
        {scia.map(([x, y], k) => (
          <circle
            key={k}
            cx={PX + x}
            cy={PY + y}
            r={10 - k * 0.8}
            fill={colore}
            opacity={0.5 - k * 0.045}
          />
        ))}
        <path
          d={d}
          fill="none"
          stroke={colore}
          strokeWidth={verde ? 14 : 22}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={
            verde
              ? { filter: `drop-shadow(0 0 12px ${stile.verde})` }
              : undefined
          }
        />
        <circle
          cx={PX}
          cy={PY}
          r={30}
          fill="#d9a87a"
          stroke="#000"
          strokeWidth={6}
        />
      </svg>
      {/* Velocità della punta: barra relativa, stessa scala per i due */}
      <div style={{ position: "absolute", left: 60, top: 640, width: 960 }}>
        <div
          style={{
            fontFamily: stile.font,
            fontWeight: 700,
            fontSize: 38,
            color: "rgba(255,255,255,0.8)",
          }}
        >
          Velocità della punta
        </div>
        <div
          style={{
            marginTop: 12,
            height: 34,
            borderRadius: 17,
            background: "rgba(255,255,255,0.12)",
            position: "relative",
          }}
        >
          <div
            style={{
              width: `${100 * Math.min(barra, 1.06)}%`,
              height: "100%",
              background: colore,
              borderRadius: 17,
              boxShadow: barra > 1 ? `0 0 30px ${stile.verde}` : "none",
            }}
          />
        </div>
        {etichetta ? (
          <div
            style={{
              marginTop: 10,
              fontFamily: stile.font,
              fontWeight: 800,
              fontSize: 40,
              color: colore,
              textAlign: barra > 0.5 ? "right" : "left",
            }}
          >
            {etichetta}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export const Frusta: React.FC<{
  durata: number;
  avvio: number; // frame in cui parte il movimento
  schiocco?: number; // frame della scritta finale
}> = ({ durata, avvio, schiocco }) => {
  const frame = useCurrentFrame();
  const vis = Math.min(
    interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(frame, [durata - 8, durata], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const u = Math.max(0, (frame - avvio) / FPS);
  // Barra del bastone: la velocità vera della sua punta, al 10 % della scala (tiene il picco).
  let piccoB = 0;
  for (let t = 0; t <= u; t += 1 / FPS)
    piccoB = Math.max(piccoB, vel(bastone, t));
  const barraB = (0.1 * piccoB) / MAX_BASTONE;
  // Barra della frusta: segue la mano, poi allo schiocco esce dalla scala.
  const scatto = interpolate(u, [SCHIOCCO_S - 0.15, SCHIOCCO_S + 0.1], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const barraF = barraB * (1 - scatto) + 1.12 * scatto;
  const s =
    schiocco !== undefined
      ? interpolate(frame, [schiocco, schiocco + 8], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;
  return (
    <AbsoluteFill style={{ background: FONDO, opacity: vis }}>
      <div
        style={{
          position: "absolute",
          top: 120,
          width: "100%",
          textAlign: "center",
          fontFamily: stile.font,
          fontWeight: 800,
          fontSize: 56,
          color: stile.bianco,
          textTransform: "uppercase",
        }}
      >
        Stessa mano, stesso movimento
      </div>
      <Pannello
        titolo="BASTONE"
        forma={bastone}
        u={u}
        top={240}
        verde={false}
        barra={barraB}
      />
      <Pannello
        titolo="FRUSTA"
        forma={frusta}
        u={u}
        top={1010}
        verde
        barra={barraF}
        etichetta={scatto >= 1 ? "oltre la velocità del suono" : undefined}
      />
      {s > 0 ? (
        <div
          style={{
            position: "absolute",
            top: 1790 - 20,
            width: "100%",
            textAlign: "center",
            fontFamily: stile.fontAccento,
            fontStyle: "italic",
            fontWeight: 600,
            fontSize: 50,
            color: stile.verdeChiaro,
            opacity: s,
          }}
        >
          la velocità passa da un pezzo all'altro
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const FrustaProva: React.FC = () => (
  <Frusta durata={240} avvio={20} schiocco={9999} />
);
