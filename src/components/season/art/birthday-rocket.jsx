import { tone } from "../tone";
const Star = ({ c }) => <path d="M16 6q1.3 8.7 10 10-8.7 1.3-10 10-1.3-8.7-10-10 8.7-1.3 10-10z" fill={tone(c)} />;
const Planet = ({ c, r }) => <g><circle cx="16" cy="16" r="8" fill={tone(c)} /><ellipse cx="16" cy="16" rx="14" ry="4" fill="none" stroke={r} strokeWidth="2" transform="rotate(-20 16 16)" /></g>;

/** A launch vehicle with two boosters. `id` keeps the gradients of two copies apart; `burn` lights the engines. */
export function Rocket({ id = "r", burn = true }) {
  const u = (n) => `url(#${id}-${n})`;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-body`}><stop offset="0" stopColor="#b9c1d3" /><stop offset=".22" stopColor="#ffffff" /><stop offset=".55" stopColor="#e6eaf3" /><stop offset="1" stopColor="#8089a3" /></linearGradient>
        <linearGradient id={`${id}-red`}><stop offset="0" stopColor="#a82a18" /><stop offset=".25" stopColor="#ff7a55" /><stop offset=".6" stopColor="#e2492b" /><stop offset="1" stopColor="#7d1a0d" /></linearGradient>
        <linearGradient id={`${id}-steel`}><stop offset="0" stopColor="#3d4356" /><stop offset=".3" stopColor="#a7afc4" /><stop offset="1" stopColor="#23273a" /></linearGradient>
        <linearGradient id={`${id}-fire`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".18" stopColor="#fff2a6" /><stop offset=".5" stopColor="#ffa52e" /><stop offset="1" stopColor="#ff4a1c" stopOpacity="0" /></linearGradient>
        <radialGradient id={`${id}-glass`} cx=".35" cy=".3"><stop offset="0" stopColor="#d9f6ff" /><stop offset=".5" stopColor="#3f9bd6" /><stop offset="1" stopColor="#0c2f5a" /></radialGradient>
      </defs>
      {burn && (
        <g className="ev-a-flame">
          <path d="M49 98h22q2 26-11 50-13-24-11-50z" fill={u("fire")} /><path d="M27 94h12q2 18-6 34-8-16-6-34zM81 94h12q2 18-6 34-8-16-6-34z" fill={u("fire")} />
        </g>
      )}
      {/* boosters */}
      {[33, 87].map((x) => (
        <g key={x}><path d={`M${x} 34q8 9 8 22v36H${x - 8}V56q0-13 8-22z`} fill={u("body")} /><path d={`M${x} 34q8 9 8 22H${x - 8}q0-13 8-22z`} fill={u("red")} /><path d={`M${x - 8} 76h16v5H${x - 8}z`} fill={tone("#2b2f42")} /><path d={`M${x - 5} 92h10l3 6H${x - 8}z`} fill={u("steel")} /></g>
      ))}
      <path d="M40 58h8v5h-8zM40 80h8v5h-8zM72 58h8v5h-8zM72 80h8v5h-8z" fill={tone("#5b6278")} />
      {/* core stage */}
      <path d="M60-6Q75 12 75 40v54H45V40Q45 12 60-6z" fill={u("body")} />
      <path d="M60-6Q72 9 74.3 28H45.7Q48 9 60-6z" fill={u("red")} /><path d="M58.8-15h2.4v11h-2.4z" fill={tone("#5b6278")} />
      <path d="M45 62h30v4H45zM45 86h30v8H45z" fill={tone("#2b2f42")} /><path d="M52.5 86v8M60 86v8M67.5 86v8" stroke="#e6eaf3" strokeWidth="3.75" />
      <path d="M45 34h30M45 74h30M53 34v28M67 66v20" stroke="#8d96ad" strokeWidth=".6" />
      <circle cx="60" cy="47" r="8.5" fill={u("steel")} /><circle cx="60" cy="47" r="6.2" fill={u("glass")} /><path d="M56 45.5q1-3 4-3.3" stroke="#fff" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M45 74L36 92v8l9-6zM75 74l9 18v8l-9-6z" fill={u("red")} /><path d="M50 94h20l3 8H47z" fill={u("steel")} />
    </g>
  );
}
const art = {
  Load: () => <g transform="translate(0 6) scale(1 .82)"><Rocket id="ld" /></g>,
  sprites: [<Star key="a" c="#fff" />, <Planet key="b" c="#ffc46b" r="#ff6b4a" />, <Star key="c" c="#ffc46b" />, <Planet key="d" c="#7f8cff" r="#d8dcff" />],
};
export default art;
