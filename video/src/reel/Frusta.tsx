import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { FPS } from "./montaggio";
import { stile } from "./stile";

// Bastone contro frusta: la mano fa lo stesso colpo.
// - Bastone: tutto ruota insieme; la punta va poco più della mano (esempio: circa 80 km/h).
// - Frusta: ogni pezzo segue quello prima con un ritardo, l'onda corre verso la punta e la
//   punta scatta oltre: supera la velocità del suono (343 m/s, circa 1.235 km/h), è lo
//   schiocco. Fonti: Goriely e McMillen, Phys. Rev. Lett. 2002 (la punta arriva a più di 30
//   volte la velocità iniziale); Krehl e colleghi, Ernst-Mach-Institut (fino a 744 m/s).
// Disegno stilizzato e rallentato; i numeri finali sono quelli veri (bastone: esempio).

const FONDO = "#08170f";
const N = 24; // pezzi della frusta
const L = 440; // lunghezza (px)
const ANG_A = (-40 * Math.PI) / 180; // partenza: in alto
const ANG_B = (22 * Math.PI) / 180; // arrivo: in basso a destra
const SWING = [0.3, 1.0] as const; // il colpo della mano (s)
const TAU = 0.042; // ritardo tra un pezzo e il successivo (s)
const KMH_BASTONE = 80;
const KMH_SUONO = 1235;

const liscio = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};
const progr = (u: number, [a, b]: readonly [number, number]) =>
  Math.min(1, Math.max(0, (u - a) / (b - a)));

const angolo = (u: number) => ANG_A + (ANG_B - ANG_A) * liscio(progr(u, SWING));
const velMano = (u: number) => {
  const x = progr(u, SWING);
  return x <= 0 || x >= 1 ? 0 : (6 * x * (1 - x)) / 1.5;
};

// Pezzo i della frusta: segue la mano in ritardo; i pezzi verso la punta, quando l'onda
// arriva, scattano oltre e tornano (smorzato): è il colpo di frusta.
const angoloPezzo = (u: number, i: number) => {
  const t = u - i * TAU;
  const base = angolo(t);
  const q = i / N;
  const t0 = t - SWING[1];
  const scatto =
    t0 > 0
      ? 0.9 * q * q * Math.exp(-t0 / 0.22) * Math.sin((2 * Math.PI * t0) / 0.55)
      : 0;
  return base + scatto;
};

type Punto = [number, number];

const frusta = (u: number, PX: number, PY: number): Punto[] => {
  const p: Punto[] = [[PX, PY]];
  for (let i = 0; i < N; i++) {
    const a = angoloPezzo(u, i);
    const [x, y] = p[p.length - 1];
    p.push([x + (L / N) * Math.cos(a), y + (L / N) * Math.sin(a)]);
  }
  return p;
};

const puntaVel = (u: number) => {
  const a = frusta(u, 0, 0);
  const b = frusta(u - 1 / FPS, 0, 0);
  const [x1, y1] = a[a.length - 1];
  const [x0, y0] = b[b.length - 1];
  return Math.hypot(x1 - x0, y1 - y0);
};

// Il momento dello schiocco: quando la punta della frusta è più veloce.
export const SCHIOCCO_S = (() => {
  let m = 0;
  let tm = 0;
  for (let u = SWING[1]; u < SWING[1] + N * TAU + 1; u += 1 / FPS) {
    const v = puntaVel(u);
    if (v > m) {
      m = v;
      tm = u;
    }
  }
  return tm;
})();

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
  // Facoltativo: frame in cui finisce il colpo e in cui schiocca, per allineare il
  // rallentatore alla voce (il tempo dell'animazione si stira tra questi punti).
  fineColpo?: number;
  schiocco?: number;
}> = ({ durata, avvio, fineColpo: fineColpoF, schiocco: schioccoF }) => {
  const frame = useCurrentFrame();
  const vis = Math.min(
    interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(frame, [durata - 8, durata], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const fc = fineColpoF ?? avvio + (SWING[1] - SWING[0]) * FPS;
  const sc = schioccoF ?? fc + (SCHIOCCO_S - SWING[1]) * FPS;
  const u =
    frame < avvio
      ? 0
      : frame < fc
        ? interpolate(frame, [avvio, fc], [SWING[0], SWING[1]])
        : frame < sc
          ? interpolate(frame, [fc, sc], [SWING[1], SCHIOCCO_S])
          : SCHIOCCO_S + (frame - sc) / FPS;

  // Contatori
  const kmhB = KMH_BASTONE * velMano(u);
  const fineColpo = u > SWING[1];
  const schiocco = u >= SCHIOCCO_S;
  const kmhF = !fineColpo
    ? kmhB
    : KMH_BASTONE +
      (KMH_SUONO - KMH_BASTONE) * Math.pow(progr(u, [SWING[1], SCHIOCCO_S]), 3);
  const lampo = !schiocco
    ? 0
    : interpolate(u, [SCHIOCCO_S, SCHIOCCO_S + 0.4], [1, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  // Bastone
  const PXB = 190;
  const PYB = 560;
  const aB = angolo(u);
  const tipB: Punto = [PXB + L * Math.cos(aB), PYB + L * Math.sin(aB)];
  const sciaB = Array.from({ length: 8 }, (_, k) => {
    const a = angolo(u - (k + 1) / FPS);
    return [PXB + L * Math.cos(a), PYB + L * Math.sin(a)] as Punto;
  });

  // Frusta
  const PXF = 190;
  const PYF = 1080;
  const fp = frusta(u, PXF, PYF);
  const tipF = fp[fp.length - 1];
  const sciaF = Array.from({ length: 10 }, (_, k) => {
    const q = frusta(u - (k + 1) / FPS, PXF, PYF);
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

      <div style={{ position: "absolute", left: 60, top: 230 }}>
        <Etichetta testo="BASTONE" colore={stile.bianco} />
      </div>
      <div style={{ position: "absolute", right: 60, top: 240 }}>
        <Contatore
          kmh={fineColpo ? KMH_BASTONE : kmhB}
          colore={stile.bianco}
          nota={fineColpo ? "la punta, al massimo" : undefined}
        />
      </div>

      <div style={{ position: "absolute", left: 60, top: 760 }}>
        <Etichetta testo="FRUSTA" colore={stile.verde} />
      </div>
      <div style={{ position: "absolute", right: 60, top: 770 }}>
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
          strokeWidth={20}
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

        {sciaF.map(([x, y], k) => (
          <circle
            key={k}
            cx={x}
            cy={y}
            r={9 - k * 0.7}
            fill={stile.verde}
            opacity={0.55 - k * 0.05}
          />
        ))}
        {/* frusta: più spessa al manico, sottile in punta */}
        {fp.slice(1).map(([x, y], k) => {
          const [x0, y0] = fp[k];
          const w = 18 - (15 * k) / (N - 1);
          return (
            <line
              key={k}
              x1={x0}
              y1={y0}
              x2={x}
              y2={y}
              stroke={k < 2 ? "#c9a27a" : stile.verde}
              strokeWidth={w}
              strokeLinecap="round"
            />
          );
        })}
        <circle
          cx={PXF}
          cy={PYF}
          r={30}
          fill="#d9a87a"
          stroke="#000"
          strokeWidth={6}
        />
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

export const FrustaProva: React.FC = () => <Frusta durata={150} avvio={24} />;
