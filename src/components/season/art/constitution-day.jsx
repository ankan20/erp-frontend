import { tone } from "../tone";
const Lotus = ({ c }) => <g fill={tone(c)}><path d="M16 26Q3 25 2 13q9 1 14 13zM16 26q13-1 14-13-9 1-14 13z" opacity=".75" /><path d="M16 26Q6 18 10 7q7 6 6 19zM16 26q10-8 6-19-7 6-6 19z" opacity=".9" /><path d="M16 26q-6-10 0-22 6 12 0 22z" /></g>;
const Quill = ({ c }) => <g><path d="M28 3Q9 5 6 24q14 0 17-10-3 0-4-1 6-2 9-10z" fill={tone(c)} /><path d="M3 30Q9 17 21 9" stroke="#14224f" strokeWidth="1.2" fill="none" /></g>;
const art = {
  Load: () => (
    <g>
      <path d="M60 0L18 40M60 0L102 40" stroke="#ffe0a0" strokeWidth="1.3" />
      <path d="M60 46Q36 32 8 40v62q28-8 52 6 24-14 52-6V40Q84 32 60 46z" fill={tone("#7a1f1f")} /><path d="M60 46Q37 34 13 41v55q25-6 47 7 22-13 47-7V41Q83 34 60 46z" fill={tone("#fff8e4")} /><path d="M60 46v57" stroke="#d9c79a" strokeWidth="2" />
      <path d="M17 47q19-4 38 4v44q-19-8-38-4zM103 47q-19-4-38 4v44q19-8 38-4z" fill="none" stroke="#c9973a" strokeWidth="1.6" />
      <g transform="translate(20 52) scale(1)"><Lotus c="#c9973a" /></g>
      <path d="M71 59q13-6 26-5M71 66q13-6 26-5M71 73q13-6 26-5M71 80q13-6 18-5M22 86q14-1 27 4" stroke="#14224f" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </g>
  ),
  sprites: [<Lotus key="a" c="#ffe0a0" />, <Quill key="b" c="#ffffff" />, <Lotus key="c" c="#ffffff" />, <Quill key="d" c="#ffe0a0" />],
};
export default art;
