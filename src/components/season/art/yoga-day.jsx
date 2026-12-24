import { tone } from "../tone";
const Lotus = ({ c, d }) => <g><path d="M16 24Q2 24 2 13q9 0 14 11zM16 24q14 0 14-11-9 0-14 11z" fill={tone(c)} /><path d="M16 25Q6 18 10 7q7 5 6 18zM16 25q10-7 6-18-7 5-6 18z" fill={tone(d)} /><path d="M16 26q-6-10 0-21 6 11 0 21z" fill={tone(c)} /></g>;
const art = {
  Load: () => (
    <g>
      <path d="M60 0L14 98M60 0L106 98" stroke="#3a2b5c" strokeWidth="1.3" />
      <circle cx="60" cy="56" r="34" fill="#fff" opacity=".55" />
      <circle cx="60" cy="36" r="9" fill={tone("#7b4a36")} /><path d="M51 35q0-10 9-10t9 10q-9-5-18 0z" fill={tone("#2a1c3f")} /><circle cx="60" cy="23.5" r="4" fill={tone("#2a1c3f")} />
      <path d="M50 50q10-6 20 0l2 32H48z" fill={tone("#c2407c")} />
      <path d="M50 53Q36 66 30 83M70 53q14 13 20 30" stroke="#7b4a36" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M25 92q8-12 35-10 27-2 35 10-10 8-35 2-25 6-35-2z" fill={tone("#5b4b9a")} /><path d="M42 91q18-7 36 0" stroke="#3a2b5c" strokeWidth="1.5" fill="none" />
      <rect x="8" y="98" width="104" height="6" rx="3" fill={tone("#9c2f66")} />
    </g>
  ),
  sprites: [<Lotus key="a" c="#f28aa5" d="#ffc3d2" />, <Lotus key="b" c="#ffffff" d="#f9d7e2" />, <circle key="c" cx="16" cy="16" r="5" fill="#fff" opacity=".8" />],
};
export default art;
