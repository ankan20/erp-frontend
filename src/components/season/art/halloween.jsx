import { tone } from "../tone";
const Bat = ({ c = "#2a1440" }) => <g><path d="M16 13q-2-7-8-9-5 1-8 6 4 0 5 5 3-2 5 2 2-2 4 3 1-3 2-1 1-2 2 1 2-5 4-3 2-4 5-2 1-5 5-5-3-5-8-6-6 2-8 9z" fill={tone(c)} /><path d="M8 4l1 11M3 7l3 7M24 4l-1 11M29 7l-3 7M13 12L8 4M19 12l5-8" stroke="#7a4da0" strokeWidth=".5" opacity=".8" /><ellipse cx="16" cy="13.5" rx="2.9" ry="4.2" fill={tone("#3a2050")} /><path d="M13.6 10l-.6-3.5 2.4 2zM18.4 10l.6-3.5-2.4 2z" fill={tone("#3a2050")} /><circle cx="14.9" cy="12" r=".9" fill="#ffcf4a" /><circle cx="17.1" cy="12" r=".9" fill="#ffcf4a" /><path d="M15 14.6l.5 1.2.5-1.2.5 1.2.5-1.2" stroke="#fff" strokeWidth=".5" fill="none" /></g>;
const Ghost = () => <g><path d="M5 29V14q0-11 11-11t11 11v15l-4-3-3.5 3-3.5-3-3.5 3L9 26z" fill="#fff" opacity=".92" /><circle cx="12.5" cy="13" r="2" fill={tone("#160a29")} /><circle cx="20" cy="13" r="2" fill={tone("#160a29")} /><ellipse cx="16.3" cy="19" rx="2" ry="2.8" fill={tone("#160a29")} /></g>;
const art = {
  Load: () => (
    <g>
      <path d="M60 0v26" stroke="#ffbc5c" strokeWidth="1.6" />
      <defs><radialGradient id="pk-a" cx=".34" cy=".24" r=".9"><stop offset="0" stopColor="#ffd08a" /><stop offset=".35" stopColor="#ff8f26" /><stop offset=".75" stopColor="#d9560a" /><stop offset="1" stopColor="#6e1f02" /></radialGradient><radialGradient id="pk-b" cx=".5" cy=".62" r=".62"><stop offset="0" stopColor="#fffbd0" /><stop offset=".45" stopColor="#ffd23f" /><stop offset="1" stopColor="#ff7a12" /></radialGradient><linearGradient id="pk-s" x2="1" y2="1"><stop offset="0" stopColor="#a9cf5a" /><stop offset=".5" stopColor="#5a8f2a" /><stop offset="1" stopColor="#234510" /></linearGradient></defs>
      <ellipse cx="60" cy="111" rx="44" ry="6" fill="#1a0528" opacity=".35" />
      <g fill="url(#pk-a)"><ellipse cx="29" cy="74" rx="20" ry="31" /><ellipse cx="91" cy="74" rx="20" ry="31" /><ellipse cx="43" cy="73" rx="21" ry="36" /><ellipse cx="77" cy="73" rx="21" ry="36" /><ellipse cx="60" cy="73" rx="19" ry="38" /></g>
      <g fill="none" stroke="#7a2402" strokeWidth="1.5" opacity=".55" strokeLinecap="round"><path d="M49 39q-9 34 0 68M71 39q9 34 0 68M33 44q-13 30-2 58M87 44q13 30 2 58" /></g><path d="M40 44q-10 10-12 24M56 38q-5 8-6 18" stroke="#fff" strokeWidth="3.4" opacity=".4" fill="none" strokeLinecap="round" />
      <path d="M54 40q-4-14 6-24 4 0 9 5-7 6-3 19-6 4-12 0z" fill="url(#pk-s)" /><path d="M58 38q-2-10 5-18M62 39q-1-9 3-15" stroke="#1c380c" strokeWidth="1.2" fill="none" opacity=".7" /><path d="M66 36q14-10 22-2 4 6-4 7 2-6-4-5-6 1-12 4z" fill="url(#pk-s)" /><path d="M50 36q-10-8-20-3" stroke="#5a8f2a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <g className="ev-a-glow" stroke="#5c1a02" strokeWidth="2.4" strokeLinejoin="round" fill="url(#pk-b)"><path d="M29 67q6-14 15-18 5 8 6 18-10 4-21 0zM70 67q1-10 6-18 9 4 15 18-11 4-21 0zM55 77l5-9 5 9z" /><path d="M23 82q37 13 74 0-6 20-20 22l-3-9-9 2-1 8h-8l-1-8-9-2-3 9Q29 102 23 82z" /></g>
    </g>
  ),
  flap: true,
  sprites: [<Bat key="a" />, <Bat key="b" c="#2a1042" />, <Ghost key="c" />, <Bat key="d" />],
};
export default art;
