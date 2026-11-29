import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { stile } from "./stile";

// Il tiro come una frusta: la velocità passa dall'anca alla coscia, alla gamba, al piede.
// Gamba stilizzata vista di lato; ogni pezzo si accende quando la voce lo nomina e il
// movimento va dal pezzo più vicino al corpo a quello più lontano (la coscia rallenta
// mentre gamba e piede accelerano), poi il pallone parte.

const FONDO = "#08170f";
const SPENTO = "rgba(255,255,255,0.28)";

const liscio = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

type Punto = [number, number];
const rad = (g: number) => (g * Math.PI) / 180;

export const Tiro: React.FC<{
  durata: number;
  pezzi: number[]; // frame in cui si accendono anca, coscia, gamba, piede
  pallone: number; // frame in cui parte il pallone
}> = ({ durata, pezzi, pallone }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const vis = Math.min(
    interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(frame, [durata - 8, durata], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  // Fase del calcio: dal primo pezzo al pallone.
  const t = interpolate(frame, [pezzi[0], pallone], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const coscia = -40 + 70 * liscio(t / 0.65); // gradi dalla verticale, + = avanti
  const ginocchio = 110 * (1 - liscio((t - 0.3) / 0.7)); // flessione
  const H: Punto = [640, 560];
  const LC = 230;
  const LG = 230;
  const LP = 95;
  const K: Punto = [
    H[0] + LC * Math.sin(rad(coscia)),
    H[1] + LC * Math.cos(rad(coscia)),
  ];
  const ag = coscia - ginocchio;
  const A: Punto = [
    K[0] + LG * Math.sin(rad(ag)),
    K[1] + LG * Math.cos(rad(ag)),
  ];
  const F: Punto = [
    A[0] + LP * Math.sin(rad(ag + 80)),
    A[1] + LP * Math.cos(rad(ag + 80)),
  ];
  // Il pallone: fermo davanti al piede, poi parte.
  // Il pallone sta dove arriva il piede a fine calcio (coscia 30°, gamba distesa).
  const P0: Punto = [
    H[0] + (LC + LG) * Math.sin(rad(30)) + LP * Math.sin(rad(110)) + 30,
    H[1] + (LC + LG) * Math.cos(rad(30)) + 20,
  ];
  const volo = Math.max(0, (frame - pallone) / fps);
  const P: Punto = [P0[0] + 600 * volo, P0[1] - 260 * volo];

  const acceso = (i: number) =>
    spring({ frame: frame - pezzi[i], fps, config: { damping: 14 } });
  const colore = (i: number) =>
    frame >= pezzi[i] ? stile.verde : "rgba(255,255,255,0.55)";
  const glow = (i: number) =>
    frame >= pezzi[i]
      ? `drop-shadow(0 0 ${16 * acceso(i)}px ${stile.verde})`
      : "none";

  const nomi = ["Anca", "Coscia", "Gamba", "Piede"];
  return (
    <AbsoluteFill style={{ background: FONDO, opacity: vis }}>
      <div
        style={{
          position: "absolute",
          top: 140,
          width: "100%",
          textAlign: "center",
          fontFamily: stile.font,
          fontWeight: 800,
          fontSize: 84,
          color: stile.bianco,
          textTransform: "uppercase",
        }}
      >
        Il tiro è una frusta
      </div>
      {/* Elenco a sinistra */}
      <div
        style={{
          position: "absolute",
          left: 60,
          top: 330,
          display: "flex",
          flexDirection: "column",
          gap: 22,
        }}
      >
        {nomi.map((n, i) => {
          const s = acceso(i);
          const on = frame >= pezzi[i];
          return (
            <div
              key={n}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
              }}
            >
              <div
                style={{
                  fontFamily: stile.font,
                  fontWeight: 800,
                  fontSize: 52,
                  padding: "8px 26px",
                  borderRadius: 999,
                  color: on ? stile.scuro : SPENTO,
                  background: on ? stile.verde : "transparent",
                  border: `4px solid ${on ? stile.verde : "rgba(255,255,255,0.22)"}`,
                  transform: `scale(${on ? 0.85 + 0.15 * s : 0.9})`,
                  transformOrigin: "left center",
                  boxShadow: on ? `0 0 ${18 * s}px ${stile.verde}` : "none",
                }}
              >
                {n}
              </div>
              {i < 3 ? (
                <div
                  style={{
                    marginLeft: 40,
                    marginTop: 10,
                    fontFamily: stile.font,
                    fontWeight: 800,
                    fontSize: 40,
                    color: frame >= pezzi[i + 1] ? stile.verde : SPENTO,
                  }}
                >
                  ↓
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <svg
        width={1080}
        height={1920}
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        {/* busto accennato */}
        <line
          x1={H[0] - 40}
          y1={H[1] - 260}
          x2={H[0]}
          y2={H[1]}
          stroke="rgba(255,255,255,0.25)"
          strokeWidth={34}
          strokeLinecap="round"
        />
        {/* anca */}
        <circle
          cx={H[0]}
          cy={H[1]}
          r={34}
          fill={colore(0)}
          style={{ filter: glow(0) }}
        />
        <line
          x1={H[0]}
          y1={H[1]}
          x2={K[0]}
          y2={K[1]}
          stroke={colore(1)}
          strokeWidth={46}
          strokeLinecap="round"
          style={{ filter: glow(1) }}
        />
        <line
          x1={K[0]}
          y1={K[1]}
          x2={A[0]}
          y2={A[1]}
          stroke={colore(2)}
          strokeWidth={36}
          strokeLinecap="round"
          style={{ filter: glow(2) }}
        />
        <line
          x1={A[0]}
          y1={A[1]}
          x2={F[0]}
          y2={F[1]}
          stroke={colore(3)}
          strokeWidth={30}
          strokeLinecap="round"
          style={{ filter: glow(3) }}
        />
        {/* pallone */}
        {volo > 0
          ? Array.from({ length: 6 }, (_, k) => (
              <circle
                key={k}
                cx={P[0] - 600 * (k + 1) * 0.03}
                cy={P[1] + 260 * (k + 1) * 0.03}
                r={40 - k * 5}
                fill={stile.verde}
                opacity={0.35 - k * 0.05}
              />
            ))
          : null}
        <circle
          cx={P[0]}
          cy={P[1]}
          r={46}
          fill="#ffffff"
          stroke="#000"
          strokeWidth={6}
        />
        <circle cx={P[0]} cy={P[1]} r={16} fill="#000" opacity={0.85} />
      </svg>
    </AbsoluteFill>
  );
};
