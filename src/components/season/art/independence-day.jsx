import { tone } from "../tone";
// kites, as on every roof on the 15th
const Kite = ({ a, b }) => <g><path d="M16 1l11 12-11 13L5 13z" fill={tone(a)} /><path d="M16 1v25L5 13z" fill={tone(b)} /><path d="M16 1v25M5 13q11-7 22 0" stroke="#0b1f5c" strokeWidth=".8" fill="none" /><path d="M16 26l-3 5h6z" fill={tone(b)} /></g>;
const art = {
  Load: () => (
    <g>
      <path d="M60 0v16" stroke="#0b1f5c" strokeWidth="1.6" />
      <clipPath id="ev-kite"><path d="M60 12l44 42-44 46L16 54z" /></clipPath>
      <g clipPath="url(#ev-kite)"><path d="M0 0h120v40H0z" fill={tone("#ff8a1f")} /><path d="M0 40h120v28H0z" fill={tone("#fff")} /><path d="M0 68h120v50H0z" fill={tone("#138808")} /></g>
      <path d="M60 12v88M16 54q44-32 88 0" stroke="#5b3a1c" strokeWidth="1.8" fill="none" /><path d="M60 12l44 42-44 46L16 54z" fill="none" stroke="#0b1f5c" strokeWidth="1.3" />
      <path d="M60 100l-10 14 10-4 10 4z" fill={tone("#ff8a1f")} /><path d="M60 110q-9 5 0 10" stroke="#138808" strokeWidth="2.5" fill="none" />
    </g>
  ),
  sprites: [<Kite key="a" a="#ff8a1f" b="#ffb066" />, <Kite key="b" a="#ffffff" b="#e4ecf5" />, <Kite key="c" a="#138808" b="#46b052" />, <Kite key="d" a="#2b50c8" b="#7f9bee" />],
};
export default art;
