import { Lin, Rad, seeded } from "./parts";

const spots = (() => { const r = seeded(11); return Array.from({ length: 26 }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * 86; return [100 + Math.cos(a) * d, 100 + Math.sin(a) * d, 2 + r() * r() * 13]; }); })();
/** A full moon with seas and craters. */
export default function Moon({ className, warm = true }) {
  const [hi, mid, low] = warm ? ["#fffbe8", "#ffe2a0", "#e09a3e"] : ["#ffffff", "#dfe4ee", "#8d97ab"];
  return (
    <svg viewBox="0 0 200 200" className={className} overflow="visible">
      <defs><Rad id="mo-g" stops={[[0, hi], [0.55, mid], [1, low]]} /><Rad id="mo-s" cx={0.5} cy={0.5} r={0.5} stops={[[0, "#a8691f", 0.42], [1, "#a8691f", 0]]} /><Rad id="mo-l" cx={0.36} cy={0.32} r={0.74} stops={[[0.6, "#3a1206", 0], [1, "#3a1206", 0.5]]} /><Lin id="mo-c" x1={0} x2={1} stops={[[0, "#7d4a14", 0.5], [1, "#fffbe8", 0.6]]} /><clipPath id="mo-k"><circle cx="100" cy="100" r="98" /></clipPath></defs>
      <circle cx="100" cy="100" r="98" fill="url(#mo-g)" />
      <g clipPath="url(#mo-k)">
        <g fill="url(#mo-s)"><ellipse cx="72" cy="62" rx="44" ry="30" /><ellipse cx="124" cy="82" rx="40" ry="34" /><ellipse cx="86" cy="128" rx="50" ry="30" /><ellipse cx="146" cy="140" rx="30" ry="24" /><ellipse cx="40" cy="104" rx="26" ry="34" /></g>
        {spots.map(([x, y, r], i) => <g key={i}><circle cx={x} cy={y} r={r} fill="url(#mo-c)" opacity=".55" /><circle cx={x + r * 0.14} cy={y + r * 0.14} r={r * 0.76} fill={mid} opacity=".55" /></g>)}
        <circle cx="100" cy="100" r="98" fill="url(#mo-l)" />
      </g>
    </svg>
  );
}
