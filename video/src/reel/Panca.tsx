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
//   scende sempre sulla stessa linea; tre etichette si accendono sulle parole. Il gomito
//   scende sotto il busto e l'avambraccio resta quasi verticale, come nella panca vera.

// Velo scuro sopra il girato (che sotto si muove o resta fermo con uno zoom lento).
const VELO = "rgba(6, 18, 12, 0.55)";
const CARTA = "rgba(8, 23, 15, 0.86)";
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
        background: VELO,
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
          WebkitTextStroke: "14px #000000",
          paintOrder: "stroke fill",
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
  const PANCA_Y = 1000; // piano della panca
  const S: Punto = [430, 930]; // spalla
  const LF = 170; // avambraccio
  // La mano: in alto sopra la spalla, in basso sul petto (un po' verso i piedi).
  const mano: Punto = [430 + 52 * lisc, 650 + (858 - 650) * lisc];
  // L'avambraccio resta verticale sotto il bilanciere: in alto il braccio è dritto sopra
  // la spalla, in basso il gomito scende sotto il busto, accanto alla panca.
  const gomito: Punto = [mano[0], mano[1] + LF];
  const ARTO = { strokeLinecap: "round" as const, stroke: stile.verde };
  return (
    <AbsoluteFill style={{ background: VELO, opacity: vis }}>
      <div
        style={{
          position: "absolute",
          top: 120,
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
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        <rect x={110} y={500} width={860} height={720} rx={44} fill={CARTA} />
        {/* pavimento e panca */}
        <line
          x1={160}
          y1={1170}
          x2={920}
          y2={1170}
          stroke="rgba(255,255,255,0.15)"
          strokeWidth={6}
        />
        <rect
          x={210}
          y={PANCA_Y}
          width={530}
          height={30}
          rx={10}
          fill="rgba(255,255,255,0.22)"
        />
        <rect
          x={260}
          y={PANCA_Y + 30}
          width={24}
          height={140}
          fill="rgba(255,255,255,0.22)"
        />
        <rect
          x={670}
          y={PANCA_Y + 30}
          width={24}
          height={140}
          fill="rgba(255,255,255,0.22)"
        />
        {/* corpo disteso, fermo: testa, busto (petto più alto), gambe a terra */}
        <circle cx={275} cy={940} r={52} fill="#3a4a41" />
        <path
          d={`M 335 ${PANCA_Y} L 335 905 Q 345 872 410 866 Q 520 856 580 900 Q 640 930 700 938 L 700 ${PANCA_Y} Z`}
          fill="#3a4a41"
        />
        <line
          x1={690}
          y1={965}
          x2={830}
          y2={905}
          stroke="#3a4a41"
          strokeWidth={60}
          strokeLinecap="round"
        />
        <line
          x1={830}
          y1={905}
          x2={860}
          y2={1150}
          stroke="#3a4a41"
          strokeWidth={46}
          strokeLinecap="round"
        />
        {/* linea della spinta: sempre la stessa */}
        <line
          x1={600}
          y1={620}
          x2={600}
          y2={850}
          stroke={stile.verde}
          strokeWidth={8}
          strokeDasharray="18 16"
          opacity={0.8}
        />
        <polygon points="600,585 580,622 620,622" fill={stile.verde} />
        {/* disco del bilanciere, dietro alle braccia */}
        <circle
          cx={mano[0]}
          cy={mano[1]}
          r={92}
          fill="rgba(255,255,255,0.06)"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth={10}
        />
        {/* braccia: l'unica cosa che si muove */}
        <g style={{ filter: `drop-shadow(0 0 12px ${stile.verde})` }}>
          <line
            x1={S[0]}
            y1={S[1]}
            x2={gomito[0]}
            y2={gomito[1]}
            strokeWidth={38}
            {...ARTO}
          />
          <line
            x1={gomito[0]}
            y1={gomito[1]}
            x2={mano[0]}
            y2={mano[1]}
            strokeWidth={30}
            {...ARTO}
          />
        </g>
        <circle cx={S[0]} cy={S[1]} r={22} fill={stile.verde} />
        <circle cx={gomito[0]} cy={gomito[1]} r={20} fill={stile.verde} />
        {/* bilanciere: il punto della sbarra in mano */}
        <circle cx={mano[0]} cy={mano[1]} r={18} fill={stile.bianco} />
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
        background: velo ? "rgba(6, 18, 12, 0.6)" : VELO,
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
