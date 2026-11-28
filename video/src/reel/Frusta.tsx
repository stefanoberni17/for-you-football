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
const L = 420; // lunghezza (px) di bastone e frusta
const HX0 = 440; // mano: parte da qui...
const HX1 = 520; // ...e si ferma qui
const SWING = [0.3, 0.9] as const; // il colpo della mano (s)
const ANSA = [0.9, 2.4] as const; // l'ansa corre fino alla punta (s)
export const SCHIOCCO_S = ANSA[1];
const KMH_BASTONE = 80;
const KMH_SUONO = 1235;

const liscio = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const progr = (u: number, [a, b]: readonly [number, number]) =>
  Math.min(1, Math.max(0, (u - a) / (b - a)));

const manoX = (u: number) => HX0 + (HX1 - HX0) * liscio(progr(u, SWING));
// Bastone: parte all'indietro (180°), passa sopra e finisce in avanti (0°).
const angolo = (u: number) => Math.PI * (1 - liscio(progr(u, SWING)));
// Velocità della mano (0-1) durante il colpo.
const velMano = (u: number) => {
  const x = progr(u, SWING);
  return x <= 0 || x >= 1 ? 0 : (6 * x * (1 - x)) / 1.5;
};
// Quanta frusta è già distesa in avanti (0-1): poca durante il colpo, poi l'ansa corre
// e accelera fino alla punta.
const disteso = (u: number) => {
  if (u < ANSA[0]) return 0.18 * liscio(progr(u, SWING));
  const x = progr(u, ANSA);
  return 0.18 + 0.82 * x * x * x;
};

type Punto = [number, number];

// Frusta vista di lato. All'inizio è distesa dietro la mano. Il pezzo attaccato alla mano
// va in avanti e si ferma; l'ansa (il ricciolo) corre verso la punta e il pezzo con la punta
// la segue sotto, più veloce. Quando l'ansa arriva in fondo la frusta è distesa in avanti:
// lo schiocco.
const frustaPunti = (u: number, PX: number, PY: number): Punto[] => {
  const hx = PX + manoX(u) - HX0;
  const s = disteso(u) * L;
  // il ricciolo nasce col colpo e si stringe mentre corre verso la punta
  const r = Math.max(4, 46 * (1 - 0.9 * (s / L))) * Math.min(1, s / (0.12 * L));
  const resto = Math.max(0, L - s - Math.PI * r);
  const pts: Punto[] = [];
  for (let k = 0; k <= 16; k++) pts.push([hx + (s * k) / 16, PY]);
  for (let k = 1; k <= 14; k++) {
    const t = (Math.PI * k) / 14;
    pts.push([hx + s + r * Math.sin(t), PY + r - r * Math.cos(t)]);
  }
  for (let k = 1; k <= 24; k++)
    pts.push([hx + s - (resto * k) / 24, PY + 2 * r]);
  return pts;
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

  // Pannello bastone: la mano avanza e il bastone passa sopra, da dietro ad avanti.
  const PYB = 760;
  const puntaB = (t: number): Punto => [
    manoX(t) + L * Math.cos(angolo(t)),
    PYB - L * Math.sin(angolo(t)),
  ];
  const hB: Punto = [manoX(u), PYB];
  const tipB = puntaB(u);
  const sciaB = Array.from({ length: 8 }, (_, k) => puntaB(u - (k + 1) / FPS));

  // Pannello frusta
  const PYF = 1380;
  const fp = frustaPunti(u, HX0, PYF);
  const tipF = fp[fp.length - 1];
  const hF = fp[0];
  const sciaF = Array.from({ length: 10 }, (_, k) => {
    const q = frustaPunti(u - (k + 1) / FPS, HX0, PYF);
    return q[q.length - 1];
  });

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
          x1={hB[0]}
          y1={hB[1]}
          x2={tipB[0]}
          y2={tipB[1]}
          stroke="#c9a27a"
          strokeWidth={22}
          strokeLinecap="round"
        />
        <circle
          cx={hB[0]}
          cy={hB[1]}
          r={30}
          fill="#d9a87a"
          stroke="#000"
          strokeWidth={6}
        />

        {/* scia della punta e frusta (più sottile verso la punta) */}
        {sciaF.map(([x, y], k) => (
          <circle
            key={k}
            cx={x}
            cy={y}
            r={9 - k * 0.7}
            fill={stile.verde}
            opacity={0.5 - k * 0.045}
          />
        ))}
        {fp.slice(1).map(([x, y], k) => {
          const [x0, y0] = fp[k];
          const w = 14 - (11 * k) / (fp.length - 2);
          return (
            <line
              key={k}
              x1={x0}
              y1={y0}
              x2={x}
              y2={y}
              stroke={stile.verde}
              strokeWidth={w}
              strokeLinecap="round"
            />
          );
        })}
        <circle
          cx={hF[0]}
          cy={hF[1]}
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
