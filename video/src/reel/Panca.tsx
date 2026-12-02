import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { stile } from "./stile";

// Scene a tutto schermo per il Reel della panca.
// - Lista: un titolo e voci che si accendono una alla volta (es. "Prova adesso").
// - Panca: sagoma distesa sulla panca, si muovono solo le braccia, il bilanciere sale e
//   scende sempre sulla stessa linea; tre etichette si accendono sulle parole.

const FONDO = "#08170f";
const SPENTO = "rgba(255,255,255,0.3)";

const useVis = (durata: number) => {
  const frame = useCurrentFrame();
  return Math.min(
    interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(frame, [durata - 8, durata], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
};

const Voce: React.FC<{ testo: string; da: number; grande?: boolean }> = ({
  testo,
  da,
  grande,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const on = frame >= da;
  const s = spring({
    frame: frame - da,
    fps,
    config: { damping: 13, stiffness: 170 },
  });
  return (
    <div
      style={{
        fontFamily: stile.font,
        fontWeight: 800,
        fontSize: grande ? 64 : 50,
        padding: grande ? "14px 40px" : "10px 30px",
        borderRadius: 999,
        color: on ? stile.scuro : SPENTO,
        background: on ? stile.verde : "transparent",
        border: `5px solid ${on ? stile.verde : "rgba(255,255,255,0.2)"}`,
        transform: `scale(${on ? 0.85 + 0.15 * s : 0.9})`,
        boxShadow: on ? `0 0 ${22 * s}px ${stile.verde}` : "none",
        textTransform: "uppercase",
      }}
    >
      {testo}
    </div>
  );
};

export const Lista: React.FC<{
  durata: number;
  titolo: string;
  voci: { frame: number; testo: string }[];
}> = ({ durata, titolo, voci }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const vis = useVis(durata);
  const t = spring({ frame, fps, config: { damping: 12, stiffness: 160 } });
  return (
    <AbsoluteFill
      style={{
        background: FONDO,
        opacity: vis,
        alignItems: "center",
        paddingTop: 260,
      }}
    >
      <div
        style={{
          fontFamily: stile.fontGancio,
          fontSize: 150,
          lineHeight: 1,
          color: stile.verde,
          textTransform: "uppercase",
          transform: `scale(${1.6 - 0.6 * t})`,
          opacity: Math.min(1, t * 1.4),
        }}
      >
        {titolo}
      </div>
      <div
        style={{
          marginTop: 90,
          display: "flex",
          flexDirection: "column",
          gap: 34,
          alignItems: "center",
        }}
      >
        {voci.map((v, i) => (
          <Voce key={i} testo={v.testo} da={v.frame} grande />
        ))}
      </div>
    </AbsoluteFill>
  );
};

type Punto = [number, number];

export const Panca: React.FC<{
  durata: number;
  voci: { frame: number; testo: string }[];
}> = ({ durata, voci }) => {
  const frame = useCurrentFrame();
  const vis = useVis(durata);
  // Una ripetizione ogni 1,6": giù lento, su più veloce.
  const ciclo = (frame % 48) / 48;
  const giu = ciclo < 0.6 ? ciclo / 0.6 : 1 - (ciclo - 0.6) / 0.4;
  const lisc = giu * giu * (3 - 2 * giu);
  const S: Punto = [470, 930]; // spalla
  const ALTO = 560;
  const BASSO = 840;
  const barY = ALTO + (BASSO - ALTO) * lisc;
  const LB = 175; // braccio e avambraccio
  const d = S[1] - barY;
  const half = Math.min(LB, d / 2);
  const gomito: Punto = [
    S[0] + Math.sqrt(Math.max(0, LB * LB - half * half)),
    S[1] - d / 2,
  ];
  const mano: Punto = [S[0], barY];
  return (
    <AbsoluteFill style={{ background: FONDO, opacity: vis }}>
      <div
        style={{
          position: "absolute",
          top: 140,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 18,
        }}
      >
        {voci.map((v, i) => (
          <Voce key={i} testo={v.testo} da={v.frame} grande />
        ))}
      </div>
      <svg
        width={1080}
        height={1920}
        style={{ position: "absolute", top: 70, left: 0 }}
      >
        {/* linea della spinta: sempre la stessa */}
        <line
          x1={S[0] + 150}
          y1={ALTO - 30}
          x2={S[0] + 150}
          y2={BASSO + 20}
          stroke={stile.verde}
          strokeWidth={8}
          strokeDasharray="18 16"
          opacity={0.8}
        />
        <polygon
          points={`${S[0] + 150},${ALTO - 60} ${S[0] + 130},${ALTO - 25} ${S[0] + 170},${ALTO - 25}`}
          fill={stile.verde}
        />
        {/* panca */}
        <rect
          x={200}
          y={975}
          width={560}
          height={34}
          rx={10}
          fill="rgba(255,255,255,0.18)"
        />
        <rect
          x={260}
          y={1009}
          width={26}
          height={150}
          fill="rgba(255,255,255,0.18)"
        />
        <rect
          x={680}
          y={1009}
          width={26}
          height={150}
          fill="rgba(255,255,255,0.18)"
        />
        {/* corpo disteso, fermo */}
        <circle
          cx={300}
          cy={925}
          r={52}
          fill="none"
          stroke={SPENTO}
          strokeWidth={12}
        />
        <line
          x1={360}
          y1={945}
          x2={720}
          y2={945}
          stroke={SPENTO}
          strokeWidth={56}
          strokeLinecap="round"
        />
        <line
          x1={720}
          y1={945}
          x2={860}
          y2={860}
          stroke={SPENTO}
          strokeWidth={42}
          strokeLinecap="round"
        />
        <line
          x1={860}
          y1={860}
          x2={900}
          y2={1160}
          stroke={SPENTO}
          strokeWidth={36}
          strokeLinecap="round"
        />
        {/* braccia: l'unica cosa che si muove */}
        <line
          x1={S[0]}
          y1={S[1]}
          x2={gomito[0]}
          y2={gomito[1]}
          stroke={stile.verde}
          strokeWidth={34}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 14px ${stile.verde})` }}
        />
        <line
          x1={gomito[0]}
          y1={gomito[1]}
          x2={mano[0]}
          y2={mano[1]}
          stroke={stile.verde}
          strokeWidth={30}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 14px ${stile.verde})` }}
        />
        {/* bilanciere visto di lato: disco */}
        <circle
          cx={mano[0]}
          cy={barY}
          r={78}
          fill="#1d2b23"
          stroke={stile.bianco}
          strokeWidth={10}
        />
        <circle cx={mano[0]} cy={barY} r={16} fill={stile.bianco} />
      </svg>
    </AbsoluteFill>
  );
};

// Frasi grandi a tutto schermo, per pagine: ogni riga entra sulla sua parola; una riga con
// `pagina` svuota lo schermo e ricomincia. Con `velo` il girato resta visibile sotto.
export const Frasi: React.FC<{
  durata: number;
  righe: {
    frame: number;
    testo: string;
    colore?: "verde" | "rosso";
    pagina?: boolean;
  }[];
  velo?: boolean;
}> = ({ durata, righe, velo }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const vis = useVis(durata);
  let inizio = 0;
  righe.forEach((r, i) => {
    if (r.pagina && frame >= r.frame) inizio = i;
  });
  const visibili = righe.slice(inizio).filter((r) => frame >= r.frame);
  return (
    <AbsoluteFill
      style={{
        background: velo ? "rgba(6, 18, 12, 0.72)" : FONDO,
        opacity: vis,
        alignItems: "center",
        paddingTop: 300,
      }}
    >
      {visibili.map((r, i) => {
        const s = spring({
          frame: frame - r.frame,
          fps,
          config: { damping: 11, stiffness: 180 },
        });
        return (
          <div
            key={`${inizio}-${i}`}
            style={{
              fontFamily: stile.fontGancio,
              fontSize: 128,
              lineHeight: 1.02,
              textAlign: "center",
              textTransform: "uppercase",
              maxWidth: 980,
              marginTop: i ? 28 : 0,
              color:
                r.colore === "verde"
                  ? stile.verde
                  : r.colore === "rosso"
                    ? "#ff5a5a"
                    : stile.bianco,
              transform: `scale(${1.5 - 0.5 * s})`,
              opacity: Math.min(1, s * 1.4),
              WebkitTextStroke: "14px #000000",
              paintOrder: "stroke fill",
            }}
          >
            {r.testo}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
