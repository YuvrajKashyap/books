// The inlaid floor: a brass compass rose marked in degrees. It turns with the
// room, and search results appear on its ring as ticks you can jump to.
import { memo, type Ref } from "react";
import { focuses } from "../../../../shared/catalogue";

export type Tick = { id: string; bearing: number; label: string };

const marks = Array.from({ length: 180 }, (_, i) => {
  const deg = i * 2;
  const long = deg % 10 === 0;
  return (
    <line
      key={i}
      y1={-468}
      y2={long ? -446 : -457}
      transform={`rotate(${deg})`}
      opacity={long ? 0.95 : 0.55}
    />
  );
});
const numerals = Array.from({ length: 12 }, (_, i) => {
  const deg = i * 30;
  return (
    <text key={i} className="deg" y={-418} transform={`rotate(${deg})`}>
      {String(deg).padStart(3, "0")}
    </text>
  );
});
function point(deg: number, len: number, half: number, cls: string) {
  return (
    <g
      key={cls + deg}
      className={deg === 0 ? cls + " north" : cls}
      transform={`rotate(${deg})`}
    >
      <path className="lightside" d={`M0 ${-len}L${half} 0L0 0Z`} />
      <path className="darkside" d={`M0 ${-len}L${-half} 0L0 0Z`} />
    </g>
  );
}
const rose = [
  ...[22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((d) =>
    point(d, 176, 21, "p3"),
  ),
  ...[45, 135, 225, 315].map((d) => point(d, 258, 36, "p2")),
  ...[0, 90, 180, 270].map((d) => point(d, 352, 48, "p1")),
];
const rays = Array.from({ length: 32 }, (_, i) => (
  <line key={i} y1={-118} y2={-316} transform={`rotate(${i * 11.25})`} />
));
const studs = Array.from({ length: 8 }, (_, i) => (
  <circle
    key={i}
    className="stud"
    cy={-87}
    r={4}
    transform={`rotate(${i * 45 + 22.5})`}
  />
));
// Tile rings are single circles: the dash length is one tile.
const tile = (r: number, count: number) => {
  const arc = (2 * Math.PI * r) / count;
  return `${arc.toFixed(3)} ${arc.toFixed(3)}`;
};
const legend = (focuses.join("  ·  ") + "  ·  ").toUpperCase();

export const Compass = memo(function Compass({
  size,
  ticks,
  current,
  roseRef,
  onTick,
  onNorth,
}: {
  size: number;
  ticks: Tick[];
  current: string | undefined;
  roseRef: Ref<HTMLDivElement>;
  onTick: (id: string) => void;
  onNorth: () => void;
}) {
  const k = size / 1000;
  return (
    <>
      <div className="floor-shell" />
      <div className="floor-persp">
        <div
          className="disc"
          style={{ width: size, height: size, marginLeft: -size / 2 }}
          onDoubleClick={onNorth}
          title="Return to north: double-click or press Home"
        >
          <div className="rose" ref={roseRef}>
            <svg viewBox="-500 -500 1000 1000" aria-hidden="true">
              <defs>
                <path
                  id="fx-rotunda-legend"
                  d="M0-378A378 378 0 1 1-0.01-378"
                />
                <radialGradient id="fx-rotunda-floor" r="0.5">
                  <stop offset="0" stopColor="#2a3272" />
                  <stop offset="0.5" stopColor="#161b46" />
                  <stop offset="0.82" stopColor="#0d1030" />
                  <stop offset="1" stopColor="#070919" />
                </radialGradient>
                <radialGradient id="fx-rotunda-vein" r="0.5">
                  <stop offset="0" stopColor="#8fa4ff" stopOpacity="0.16" />
                  <stop offset="0.6" stopColor="#6f86f0" stopOpacity="0.05" />
                  <stop offset="1" stopColor="#6f86f0" stopOpacity="0" />
                </radialGradient>
                <linearGradient
                  id="fx-rotunda-metal"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <stop offset="0" stopColor="#fff1c8" />
                  <stop offset="0.22" stopColor="#c9a35a" />
                  <stop offset="0.45" stopColor="#6d4f1f" />
                  <stop offset="0.62" stopColor="#e6c886" />
                  <stop offset="0.82" stopColor="#8d6c2e" />
                  <stop offset="1" stopColor="#f1dca4" />
                </linearGradient>
                <linearGradient
                  id="fx-rotunda-facet-a"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0" stopColor="#fff6dc" />
                  <stop offset="0.55" stopColor="#ecd59b" />
                  <stop offset="1" stopColor="#b8903f" />
                </linearGradient>
                <linearGradient
                  id="fx-rotunda-facet-b"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0" stopColor="#a8833c" />
                  <stop offset="1" stopColor="#3d2c0e" />
                </linearGradient>
                <linearGradient
                  id="fx-rotunda-facet-n"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0" stopColor="#ffffff" />
                  <stop offset="0.5" stopColor="#d6e2ff" />
                  <stop offset="1" stopColor="#ecd59b" />
                </linearGradient>
                <radialGradient
                  id="fx-rotunda-boss"
                  cx="0.36"
                  cy="0.32"
                  r="0.75"
                >
                  <stop offset="0" stopColor="#fff6dc" />
                  <stop offset="0.45" stopColor="#c9a35a" />
                  <stop offset="1" stopColor="#4b3714" />
                </radialGradient>
              </defs>
              <circle r="498" fill="url(#fx-rotunda-floor)" />
              <circle className="vein" cx="-190" cy="-150" r="260" />
              <circle className="vein" cx="230" cy="120" r="300" />
              <circle className="vein" cx="-80" cy="290" r="200" />
              <circle className="vein" cx="150" cy="-300" r="180" />
              <circle r="488" className="metal" />
              <circle r="488" className="groove" />
              <circle r="457" className="track" />
              <circle r="472" className="band" />
              <circle r="440" className="band" />
              <circle r="398" className="band" />
              <circle r="362" className="band faint" />
              <circle r="337" className="tiles" />
              <circle
                r="337"
                className="tiles alt"
                strokeDasharray={tile(337, 96)}
              />
              <circle r="357" className="metal slim" />
              <circle r="317" className="metal slim" />
              <g className="rays">{rays}</g>
              <circle r="96" className="tiles gilt" strokeWidth="18" />
              <circle
                r="96"
                className="tiles alt"
                strokeWidth="18"
                strokeDasharray={tile(96, 48)}
              />
              <circle r="107" className="band" />
              <circle r="85" className="band" />
              <g className="marks">{marks}</g>
              {numerals}
              <text className="legend">
                <textPath href="#fx-rotunda-legend" textLength="2360">
                  {legend}
                </textPath>
              </text>
              {rose}
              {studs}
              <circle r="30" className="hub" />
              <circle r="11" className="stud" />
              {["N", "E", "S", "W"].map((c, i) => (
                <text
                  key={c}
                  className={i ? "cardinal" : "cardinal north"}
                  y={-292}
                  transform={`rotate(${i * 90})`}
                >
                  {c}
                </text>
              ))}
            </svg>
            {ticks.map((t) => (
              <button
                key={t.id}
                type="button"
                className={"tick" + (t.id === current ? " here" : "")}
                aria-label={`Turn to ${t.label}`}
                title={t.label}
                style={{
                  transform: `rotate(${t.bearing}deg) translateY(${-481 * k}px)`,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onTick(t.id);
                }}
                onDoubleClick={(e) => e.stopPropagation()}
              />
            ))}
          </div>
          <span className="lubber" aria-hidden="true" />
        </div>
      </div>
    </>
  );
});
