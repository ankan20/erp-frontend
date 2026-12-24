import { Figure, Layer, Lin, Rad, seeded } from "./parts";

const BOX = "-60 -30 400 260";
const straw = (() => {
  const r = seeded(7);
  return Array.from({ length: 58 }, (_, i) => {
    const y = 150 + r() * 34, end = 120 + (i / 58) * 98 + r() * 10, len = -54 + r() * 34;
    return { d: `M${30 + r() * 12} ${y * 0.4 + 98}Q${-6 + r() * 14} ${(y + end) / 2} ${len} ${end}`, c: ["#7a4d17", "#b57c2c", "#dda94c", "#8f5f1f"][i % 4], w: 1.6 + r() * 2.2 };
  });
})();
const strands = (() => {
  const r = seeded(21);
  return Array.from({ length: 26 }, (_, i) => ({ d: `M${166 + r() * 14} ${44 + i * 0.9}C${140 - r() * 12} ${46 + i * 1.6} ${112 - r() * 12} ${40 + i * 2.6} ${66 + r() * 34} ${36 + i * 3.4 + r() * 8}`, c: ["#7d2308", "#b83f0d", "#e8701f", "#ff9d45"][(i * 3) % 4], w: 2.2 + r() * 2.6 }));
})();

/** The witch on her broom, facing right. Cloak, hair and legs are layers of their own and stream in the wind. */
export default function Witch({ className = "" }) {
  return (
    <Figure box={BOX} className={className}>
      <Layer box={BOX} className="fg-cloak" origin="52% 40%">
        <defs>
          <Lin id="w-cl" x1={1} x2={0} y2={0.4} stops={[[0, "#5a2a86"], [0.45, "#2f1450"], [1, "#130722"]]} /><Lin id="w-li" x1={1} x2={0} y2={0} stops={[[0, "#c2410c"], [1, "#4a1206"]]} />
          <Lin id="w-dr" stops={[[0, "#4b2370"], [0.5, "#2a1242"], [1, "#120620"]]} /><Rad id="w-sk" cx={0.62} cy={0.32} stops={[[0, "#d3ec9c"], [0.5, "#93bd59"], [1, "#48682a"]]} />
          <Lin id="w-wd" stops={[[0, "#b9824a"], [0.45, "#7a4a22"], [1, "#371d0b"]]} /><Lin id="w-ht" x1={0} x2={1} y2={0.5} stops={[[0, "#0d0618"], [0.55, "#2e1a48"], [0.8, "#4c3170"], [1, "#1c0f2e"]]} />
        </defs>
        <path d="M170 82C138 74 104 84 66 78 34 74 6 92-34 84c18 10 22 14 34 18-14 4-24 4-40 14 20-2 32 2 44 6-10 6-18 10-24 22 22-12 44-8 66-10 34-4 66 4 100 0z" fill="url(#w-li)" />
        <path d="M176 78C140 66 106 78 70 70 40 64 12 82-26 72c16 11 24 14 34 19-12 4-26 6-40 17 22-4 34 0 46 3-10 7-16 13-20 24 24-16 46-12 68-15 40-5 76 8 112 6z" fill="url(#w-cl)" />
        <path d="M172 84C140 78 104 90 60 84M168 96c-38-2-76 10-118 4M166 108c-34 2-70 10-100 8" fill="none" stroke="#8d5cc0" strokeWidth="2" opacity=".5" strokeLinecap="round" /><path d="M170 90C136 86 100 98 40 92M166 102c-40 0-70 12-112 8" fill="none" stroke="#0a0312" strokeWidth="2.6" opacity=".55" strokeLinecap="round" />
      </Layer>
      <Layer box={BOX} className="fg-tail">
        {straw.map((s, i) => <path key={i} d={s.d} stroke={s.c} strokeWidth={s.w} fill="none" strokeLinecap="round" />)}
        <path d="M18 146q-7 14 1 28l20-7q-6-12-1-26z" fill="#4a2a10" /><path d="M20 151l18-5M19 158l18-5M20 166l18-6" stroke="#d8a25a" strokeWidth="2.2" />
      </Layer>
      <Layer box={BOX} className="fg-legs" origin="58% 66%">
        <g strokeLinecap="round" fill="none"><path d="M178 144q22 6 26 22l8 28" stroke="#1a0b2a" strokeWidth="17" /><path d="M178 144q22 6 26 22l8 28" stroke="#e8e0f2" strokeWidth="13" /><path d="M178 144q22 6 26 22l8 28" stroke="#6d2f9e" strokeWidth="13" strokeDasharray="7 7" /><path d="M184 142q20 6 25 20l8 26" stroke="#fff" strokeWidth="2.6" opacity=".4" /></g>
        <path d="M202 188l21-5 5 15q14 3 27-7 5 8-1 14-16 13-44 10-8-1-9-9z" fill="#150a1f" /><path d="M206 192l18-4M228 200q12 2 22-5" stroke="#6b4a8c" strokeWidth="2.4" fill="none" strokeLinecap="round" /><path d="M210 196h11v8h-11z" fill="none" stroke="#ffcf5e" strokeWidth="2.4" />
      </Layer>
      <Layer box={BOX}>
        {/* broomstick */}
        <path d="M24 162L318 112" stroke="#1c0d04" strokeWidth="11" strokeLinecap="round" /><path d="M24 161L318 111" stroke="url(#w-wd)" strokeWidth="8.6" strokeLinecap="round" /><path d="M40 156L312 110" stroke="#e6b377" strokeWidth="1.8" strokeLinecap="round" opacity=".8" /><path d="M96 152l14-1M160 142l18-2M250 125l12-1" stroke="#3a1f0c" strokeWidth="2" strokeLinecap="round" />
        {/* dress */}
        <path d="M150 82q28-12 40 6 6 22 0 38 18 8 20 26-24 14-54 8-30 4-42-8 14-22 24-36-2-20 12-34z" fill="url(#w-dr)" /><path d="M158 90q-4 24-14 40-8 14-20 22M172 96q0 26-6 44-4 10-10 18M186 126q6 14 4 28" fill="none" stroke="#0a0312" strokeWidth="2.4" opacity=".6" strokeLinecap="round" /><path d="M192 96q6 18 2 32 14 8 16 20" fill="none" stroke="#b08be0" strokeWidth="2.4" opacity=".75" strokeLinecap="round" />
        <path d="M144 122q24 9 48 1l1 8q-26 9-52 0z" fill="#0f0618" /><path d="M164 121h14v14h-14z" fill="none" stroke="#ffcf5e" strokeWidth="3" />
        {/* arm on the stick */}
        <path d="M172 94q26 6 34 30l22 1" fill="none" stroke="#1b0a2c" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" /><path d="M172 93q26 6 34 30l18 1" fill="none" stroke="#55297f" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" /><path d="M178 90q22 6 29 25" fill="none" stroke="#b08be0" strokeWidth="2.6" strokeLinecap="round" opacity=".8" /><path d="M220 116l14-2 2 18-15 2z" fill="#c2410c" /><path d="M234 117q12-3 18 3 4 6-1 11-9 5-17 0z" fill="url(#w-sk)" /><path d="M241 118q8 3 6 12M247 119q6 4 4 10" fill="none" stroke="#3f5c22" strokeWidth="1.5" />
        <path d="M150 84q16 12 36 0l4 8q-20 14-42 2z" fill="#c2410c" />
      </Layer>
      <Layer box={BOX} className="fg-hair" origin="57% 30%">{strands.map((s, i) => <path key={i} d={s.d} stroke={s.c} strokeWidth={s.w} fill="none" strokeLinecap="round" />)}</Layer>
      <Layer box={BOX}>
        {/* face in profile */}
        <path d="M160 48q-2-22 20-24 20 0 23 17 0 5 2 8 8 5 13 13 2 4-3 4-6 0-11-1 0 4-2 6 3 2 1 5 3 4 7 10 0 4-6 4-16 3-26-3-14-8-18-39z" fill="url(#w-sk)" /><path d="M172 82q12 10 30 9l-6 6q-16 0-26-9z" fill="#31481a" opacity=".6" />
        <circle cx="186" cy="67" r="7" fill="#e0785a" opacity=".32" /><path d="M187 48q8-6 15-1-6 8-13 5z" fill="#fff7d8" /><circle cx="196" cy="48.5" r="3.7" fill="#d99a12" /><circle cx="197" cy="48.5" r="1.9" fill="#120616" /><circle cx="198" cy="47.3" r=".8" fill="#fff" /><path d="M184 47q9-9 20-2" fill="none" stroke="#1c0f2c" strokeWidth="2.6" strokeLinecap="round" /><path d="M183 41q10-7 22 0" fill="none" stroke="#7d2308" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M194 73q8 5 14 1-2 9-9 9-6-2-5-10z" fill="#4a0f1c" /><path d="M197 75.5h4v3h-4zM203 75.5h3v2.6h-3z" fill="#fff7d8" /><path d="M210 63q-4 2-6 0" stroke="#40601f" strokeWidth="1.6" fill="none" /><circle cx="209" cy="57" r="2.3" fill="#5d7f34" /><path d="M172 58q-8-4-7 5 3 8 9 6" fill="#93bd59" stroke="#48682a" strokeWidth="1.5" /><circle cx="169" cy="73" r="2.6" fill="#ffcf5e" />
        {/* hat */}
        <path d="M128 40q40-26 96-10 10 4 6 9-44-10-92 10-12 0-10-9z" fill="#0b0414" /><path d="M132 37q40-22 92-7 6 3 3 5-44-9-88 8-9 0-7-6z" fill="url(#w-ht)" /><path d="M152 34Q150 0 118-20q-8-6-2-8 30-4 56 18 20 18 32 40-26-6-52 4z" fill="url(#w-ht)" /><path d="M118-20q-8-6-2-8 14-2 28 4-8 4-4 12-10-6-22-8z" fill="#150a24" />
        <path d="M151 24q24-10 48-5l4 10q-26-6-51 5z" fill="#c2410c" /><path d="M151 24q24-10 48-5l1 3q-24-5-49 5z" fill="#ff9d45" /><path d="M176 15.5l13 .5 1 12-13 .5z" fill="none" stroke="#ffcf5e" strokeWidth="3" /><path d="M176-6q16 14 24 30M184 34q22-4 40 0" fill="none" stroke="#b08be0" strokeWidth="2.2" opacity=".7" strokeLinecap="round" />
      </Layer>
    </Figure>
  );
}
