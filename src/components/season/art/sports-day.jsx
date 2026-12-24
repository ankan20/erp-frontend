import { tone } from "../tone";
const Football = () => <g><circle cx="16" cy="16" r="12" fill={tone("#fff")} /><path d="M16 10.5l5.5 4-2 6.5h-7l-2-6.5zM16 4v6.5M28 15l-6.5-.5M23 25.5L19.5 21M9 25.5l3.5-4.5M4 15l6.5-.5" fill={tone("#1b2a38")} stroke="#1b2a38" strokeWidth="1.3" /></g>;
const Shuttle = () => <g transform="rotate(-60 16 16)"><path d="M12 20L6 3l6 2 4-3 4 3 6-2-6 17z" fill={tone("#fff")} stroke="#9fb6c9" strokeWidth=".9" /><path d="M11.5 20h9q0 7-4.5 7t-4.5-7z" fill={tone("#ff6b35")} /></g>;
const Cricket = () => <g><circle cx="16" cy="16" r="10" fill={tone("#c62828")} /><path d="M10 9q7 6 9 17M13.5 7q7 6 9 17" stroke="#fff" strokeWidth="1" strokeDasharray="1.6 1.2" fill="none" /></g>;
const art = {
  // the wizard's sticks and ball
  Load: () => (
    <g>
      <path d="M60 0L34 24M60 0L86 24" stroke="#ffe45c" strokeWidth="1.3" />
      <path d="M32 16L78 92q8 16 24 10 8-6 4-14" fill="none" stroke="#ffd23f" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" /><path d="M32 16l14 23" stroke="#0a3d70" strokeWidth="10" strokeLinecap="round" />
      <path d="M88 16L42 92q-8 16-24 10-8-6-4-14" fill="none" stroke="#ff6b35" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" /><path d="M88 16L74 39" stroke="#1b2a38" strokeWidth="10" strokeLinecap="round" />
      <path d="M36 20L80 90q8 14 19 10M84 20L40 90q-8 14-19 10" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".55" /><path d="M30 13l15 23M90 13L75 36" stroke="#fff" strokeWidth="1.4" strokeDasharray="2 3" opacity=".6" /><circle cx="60" cy="100" r="13" fill={tone("#fff")} /><path d="M52 95q3-5 8-5" stroke="#cfdbe6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </g>
  ),
  sprites: [<Football key="a" />, <Shuttle key="b" />, <Cricket key="c" />],
};
export default art;
