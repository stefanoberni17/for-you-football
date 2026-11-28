import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { FPS } from "./montaggio";
import { stile } from "./stile";

// Bastone contro frusta: la mano fa lo stesso movimento.
// - Bastone: tutto ruota insieme; la punta va poco più della mano (esempio: circa 80 km/h).
// - Frusta: dopo il colpo della mano un'ansa corre lungo la frusta e accelera fino alla
//   punta, che supera la velocità del suono (343 m/s, circa 1.235 km/h): è lo schiocco.
//   Fonti: Goriely e McMillen, Phys. Rev. Lett. 2002 (l'ansa accelera, la punta arriva a
//   più di 30 volte la velocità iniziale); Krehl e colleghi, Ernst-Mach-Institut (punta
//   misurata fino a 744 m/s).
// Disegno stilizzato; i tempi sono rallentati, i numeri sono quelli veri (bastone: esempio).

const FONDO = "#08170f";
const L = 620; // lunghezza (px)
const ANG_A = (-50 * Math.PI) / 180;
const ANG_B = (10 * Math.PI) / 180;
const SWING = [0.3, 1.1] as const; // il colpo della mano (s)
const ANSA = [1.1, 2.6] as const; // l'ansa corre fino alla punta (s)
export const SCHIOCCO_S = ANSA[1];
const KMH_BASTONE = 80;
const KMH_SUONO = 1235;

const liscio = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const progr = (u: number, [a, b]: readonly [number, number]) =>
  Math.min(1, Math.max(0, (u - a) / (b - a)));

const angolo = (u: number) => ANG_A + (ANG_B - ANG_A) * liscio(progr(u, SWING));
// Velocità della mano (0-1) durante il colpo: derivata del liscio.
const velMano = (u: number) => {
  const x = progr(u, SWING);
  return x <= 0 || x >= 1 ? 0 : (6 * x * (1 - x)) / 1.5;
};
// Posizione dell'ansa lungo la frusta (0-1): parte lenta e accelera (cubica).
const ansa = (u: number) => {
  const x = progr(u, ANSA);
  return 0.12 + 0.88 * x * x * x;
};

type Punto = [number, number];
const ruota = ([x, y]: Punto, a: number): Punto => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
];

// Frusta ripiegata: la parte già distesa va avanti per s, l'ansa (mezzo giro di raggio r),
// il resto torna indietro sotto. Quando s arriva in fondo, la frusta è dritta.
const frustaPath = (u: number, PX: number, PY: number) => {
  const s = ansa(u) * L;
  const r = Math.max(6, 70 * (1 - 0.85 * (s / L)));
  const resto = Math.max(0, L - s - Math.PI * r);
  const a = angolo(u);
  const pts: Punto[] = [];
  for (let k = 0; k <= 20; k++) pts.push([(s * k) / 20, 0]);
  for (let k = 1; k <= 16; k++) {
    const t = (Math.PI * k) / 16;
    pts.push([s + r * Math.sin(t), r - r * Math.cos(t)]);
  }
  for (let k = 1; k <= 20; k++) pts.push([s - (resto * k) / 20, 2 * r]);
  const abs = pts.map((p) => {
    const [x, y] = ruota(p, a);
    return [PX + x, PY + y] as Punto;
  });
  const [ax, ay] = ruota([s + r, r], a);
  return {
    d: abs.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" "),
    ansaXY: [PX + ax, PY + ay] as Punto,
  };
};

const numero = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const Contatore: React.FC<{
  kmh: number;
  colore: string;
  nota?: string;
  acceso?: boolean;
}> = ({ kmh, colore, nota, acceso }) => (
  <div style={{ textAlign: "right" }}>
    <div
      style={{
        fontFamily: stile.font,
        fontWeight: 800,
        fontSize: acceso ? 120 : 96,
        lineHeight: 1,
        color: colore,
        textShadow: acceso ? `0 0 30px ${stile.verde}` : "none",
      }}
    >
      {numero(kmh)}
      <span style={{ fontSize: 44, marginLeft: 10 }}>km/h</span>
    </div>
    {nota ? (
      <div
        style={{
          fontFamily: stile.fontAccento,
          fontStyle: "italic",
          fontWeight: 600,
          fontSize: 40,
          color: stile.verdeChiaro,
          marginTop: 6,
        }}
      >
        {nota}
      </div>
    ) : null}
  </div>
);

const Etichetta: React.FC<{ testo: string; colore: string }> = ({
  testo,
  colore,
}) => (
  <div
    style={{
      fontFamily: stile.font,
      fontWeight: 800,
      fontSize: 64,
      color: colore,
      letterSpacing: 2,
    }}
  >
    {testo}
  </div>
);

export const Frusta: React.FC<{
  durata: number;
  avvio: number; // frame in cui parte il movimento
}> = ({ durata, avvio }) => {
  const frame = useCurrentFrame();
  const vis = Math.min(
    interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(frame, [durata - 8, durata], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const u = Math.max(0, (frame - avvio) / FPS);

  // Bastone: la punta segue la mano, picco circa 80 km/h, poi si ferma.
  const kmhB = KMH_BASTONE * velMano(u);
  let piccoB = 0;
  for (let t = 0; t <= u; t += 1 / FPS)
    piccoB = Math.max(piccoB, KMH_BASTONE * velMano(t));
  // Frusta: durante il colpo come il bastone; poi l'ansa accelera fino al suono.
  const xa = progr(u, ANSA);
  const kmhF = u < ANSA[0] ? kmhB : 60 + (KMH_SUONO - 60) * Math.pow(xa, 2.2);
  const schiocco = u >= SCHIOCCO_S;
  const lampo =
    u < SCHIOCCO_S
      ? 0
      : interpolate(u, [SCHIOCCO_S, SCHIOCCO_S + 0.35], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });

  // Pannello bastone
  const PXB = 160;
  const PYB = 520;
  const aB = angolo(u);
  const tipB: Punto = [PXB + L * Math.cos(aB), PYB + L * Math.sin(aB)];
  const sciaB = Array.from({ length: 8 }, (_, k) => {
    const a = angolo(u - (k + 1) / FPS);
    return [PXB + L * Math.cos(a), PYB + L * Math.sin(a)] as Punto;
  });

  // Pannello frusta
  const PXF = 160;
  const PYF = 1260;
  const fr = frustaPath(u, PXF, PYF);
  const sciaF = Array.from({ length: 8 }, (_, k) => {
    const t = u - (k + 1) / FPS;
    return t >= ANSA[0] && t <= ANSA[1] ? frustaPath(t, PXF, PYF).ansaXY : null;
  });
  const aF = angolo(u);
  const tipF: Punto = [PXF + L * Math.cos(aF), PYF + L * Math.sin(aF)];

  return (
    <AbsoluteFill style={{ background: FONDO, opacity: vis }}>
      <div
        style={{
          position: "absolute",
          top: 110,
          width: "100%",
          textAlign: "center",
          fontFamily: stile.font,
          fontWeight: 800,
          fontSize: 56,
          color: stile.bianco,
          textTransform: "uppercase",
        }}
      >
        Stessa mano, stesso colpo
      </div>

      {/* Bastone */}
      <div style={{ position: "absolute", left: 60, top: 230 }}>
        <Etichetta testo="BASTONE" colore={stile.bianco} />
      </div>
      <div style={{ position: "absolute", right: 60, top: 240 }}>
        <Contatore
          kmh={u > SWING[1] ? piccoB : kmhB}
          colore={stile.bianco}
          nota={u > SWING[1] ? "la punta, al massimo" : undefined}
        />
      </div>

      {/* Frusta */}
      <div style={{ position: "absolute", left: 60, top: 980 }}>
        <Etichetta testo="FRUSTA" colore={stile.verde} />
      </div>
      <div style={{ position: "absolute", right: 60, top: 990 }}>
        <Contatore
          kmh={schiocco ? KMH_SUONO : kmhF}
          colore={stile.verde}
          acceso={schiocco}
          nota={schiocco ? "la velocità del suono: lo schiocco" : undefined}
        />
      </div>

      <svg
        width={1080}
        height={1920}
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        {/* scia e bastone */}
        {sciaB.map(([x, y], k) => (
          <circle
            key={k}
            cx={x}
            cy={y}
            r={9 - k}
            fill={stile.bianco}
            opacity={0.45 - k * 0.05}
          />
        ))}
        <line
          x1={PXB}
          y1={PYB}
          x2={tipB[0]}
          y2={tipB[1]}
          stroke="#c9a27a"
          strokeWidth={22}
          strokeLinecap="round"
        />
        <circle
          cx={PXB}
          cy={PYB}
          r={30}
          fill="#d9a87a"
          stroke="#000"
          strokeWidth={6}
        />

        {/* scia dell'ansa e frusta */}
        {sciaF.map((p, k) =>
          p ? (
            <circle
              key={k}
              cx={p[0]}
              cy={p[1]}
              r={10 - k}
              fill={stile.verde}
              opacity={0.55 - k * 0.06}
            />
          ) : null,
        )}
        <path
          d={fr.d}
          fill="none"
          stroke={stile.verde}
          strokeWidth={10}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: `drop-shadow(0 0 10px ${stile.verde})` }}
        />
        <circle
          cx={PXF}
          cy={PYF}
          r={30}
          fill="#d9a87a"
          stroke="#000"
          strokeWidth={6}
        />
        {/* lo schiocco */}
        {lampo > 0
          ? Array.from({ length: 12 }, (_, k) => {
              const a = (k / 12) * Math.PI * 2;
              const r0 = 20 + 60 * (1 - lampo);
              const r1 = r0 + 70 * lampo;
              return (
                <line
                  key={k}
                  x1={tipF[0] + r0 * Math.cos(a)}
                  y1={tipF[1] + r0 * Math.sin(a)}
                  x2={tipF[0] + r1 * Math.cos(a)}
                  y2={tipF[1] + r1 * Math.sin(a)}
                  stroke={stile.bianco}
                  strokeWidth={8}
                  strokeLinecap="round"
                  opacity={lampo}
                />
              );
            })
          : null}
        {lampo > 0 ? (
          <circle
            cx={tipF[0]}
            cy={tipF[1]}
            r={40 + 160 * (1 - lampo)}
            fill="none"
            stroke={stile.verde}
            strokeWidth={6}
            opacity={lampo}
          />
        ) : null}
      </svg>
    </AbsoluteFill>
  );
};

export const FrustaProva: React.FC = () => <Frusta durata={150} avvio={15} />;
