import { tone } from "../tone";
const Leaf = ({ c }) => <g><path d="M4 28Q4 6 28 4 27 27 4 28z" fill={tone(c)} /><path d="M4 28L22 10M12 20l1-7M12 20l8-1" stroke="#fff" strokeWidth="1.1" opacity=".6" fill="none" /></g>;
const art = {
  // the site kettle
  Load: () => (
    <g>
      <path d="M60 0v18" stroke="#263f18" strokeWidth="1.6" /><path d="M32 56Q30 18 60 18t28 38" fill="none" stroke="#5a2a0c" strokeWidth="5" />
      <g className="ev-a-steam" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".85"><path d="M108 46q-5-6 0-12t0-12M116 42q-4-5 0-10" /></g>
      <path d="M88 70q10 0 14-16l10-2q-4 34-24 38z" fill={tone("#aab4ba")} /><path d="M26 58h66q16 50-8 54H34Q10 108 26 58z" fill={tone("#cfd7db")} /><path d="M26 58h16q-14 42 0 54h-8Q10 108 26 58z" fill={tone("#eef3f5")} />
      <ellipse cx="59" cy="58" rx="33" ry="7" fill={tone("#aab4ba")} /><ellipse cx="59" cy="55" rx="26" ry="6" fill={tone("#e3eaed")} /><circle cx="59" cy="47" r="4.5" fill={tone("#5a2a0c")} /><path d="M46 78q13-8 26 0-2 20-13 20T46 78z" fill={tone("#6f9b3c")} /><path d="M59 76v20" stroke="#e3efc0" strokeWidth="1.5" />
    </g>
  ),
  sprites: [<Leaf key="a" c="#4d7a2c" />, <Leaf key="b" c="#8ab54e" />, <Leaf key="c" c="#c9742e" />],
};
export default art;
