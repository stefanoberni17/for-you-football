import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { stile } from "./stile";

// "A pezzi": una sagoma fatta di segmenti. Si accende e si muove un pezzo alla volta, il
// resto resta fermo e spento: il corpo che lavora un muscolo alla volta.

const FONDO = "#08170f";
type Punto = [number, number];

// Sagoma vista di fronte (coordinate in px, centro 540).
const C = 540;
const SPALLE_Y = 560;
const ANCHE_Y = 840;
type Segmento = { da: Punto; lun: number; ang: number; spess: number };

const segmenti = (): Segmento[] => [
  { da: [C, SPALLE_Y], lun: 280, ang: 90, spess: 56 }, // busto
  { da: [C - 90, SPALLE_Y + 10], lun: 150, ang: 115, spess: 34 }, // braccio sx
  { da: [C + 90, SPALLE_Y + 10], lun: 150, ang: 65, spess: 34 }, // braccio dx
  { da: [C - 60, ANCHE_Y], lun: 170, ang: 100, spess: 40 }, // coscia sx
  { da: [C + 60, ANCHE_Y], lun: 170, ang: 80, spess: 40 }, // coscia dx
];

const fine = (s: Segmento, extra: number): Punto => {
  const a = ((s.ang + extra) * Math.PI) / 180;
  return [s.da[0] + s.lun * Math.cos(a), s.da[1] + s.lun * Math.sin(a)];
};

export const Pezzi: React.FC<{
  durata: number;
  titoli: { frame: number; testo: string }[];
}> = ({ durata, titoli }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const vis = Math.min(
    interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(frame, [durata - 8, durata], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const segs = segmenti();
  const PERIODO = 22; // frame per pezzo
  const attivo = Math.floor(frame / PERIODO) % segs.length;
  const f = (frame % PERIODO) / PERIODO;
  // Il pezzo attivo si muove avanti e indietro, a scatti (non fluido).
  const mossa = Math.round(Math.sin(f * Math.PI * 2) * 3) * 8;

  const titolo = [...titoli].reverse().find((t) => frame >= t.frame);
  const s = titolo
    ? spring({ frame: frame - titolo.frame, fps, config: { damping: 14 } })
    : 0;

  return (
    <AbsoluteFill style={{ background: FONDO, opacity: vis }}>
      <div
        style={{
          position: "absolute",
          top: 170,
          width: "100%",
          textAlign: "center",
          fontFamily: stile.font,
          fontWeight: 800,
          fontSize: 92,
          lineHeight: 1.02,
          color: stile.bianco,
          textTransform: "uppercase",
          opacity: s,
          transform: `scale(${0.85 + 0.15 * s})`,
        }}
      >
        {titolo?.testo ?? ""}
      </div>
      <svg
        width={1080}
        height={1920}
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        {/* testa */}
        <circle
          cx={C}
          cy={SPALLE_Y - 90}
          r={62}
          fill="none"
          stroke="rgba(255,255,255,0.3)"
          strokeWidth={12}
        />
        {/* spalle e anche */}
        <line
          x1={C - 90}
          y1={SPALLE_Y + 10}
          x2={C + 90}
          y2={SPALLE_Y + 10}
          stroke="rgba(255,255,255,0.3)"
          strokeWidth={30}
          strokeLinecap="round"
        />
        <line
          x1={C - 60}
          y1={ANCHE_Y}
          x2={C + 60}
          y2={ANCHE_Y}
          stroke="rgba(255,255,255,0.3)"
          strokeWidth={30}
          strokeLinecap="round"
        />
        {segs.map((sg, i) => {
          const on = i === attivo;
          const [x2, y2] = fine(sg, on && i > 0 ? mossa : 0);
          return (
            <line
              key={i}
              x1={sg.da[0]}
              y1={sg.da[1]}
              x2={x2}
              y2={y2}
              stroke={on ? stile.verde : "rgba(255,255,255,0.3)"}
              strokeWidth={sg.spess}
              strokeLinecap="round"
              style={
                on
                  ? { filter: `drop-shadow(0 0 18px ${stile.verde})` }
                  : undefined
              }
            />
          );
        })}
        {/* stinchi e avambracci, sempre spenti e fermi */}
        {[3, 4].map((i) => {
          const [x, y] = fine(segs[i], 0);
          return (
            <line
              key={i}
              x1={x}
              y1={y}
              x2={x}
              y2={y + 170}
              stroke="rgba(255,255,255,0.3)"
              strokeWidth={34}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
