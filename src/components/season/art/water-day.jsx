import { tone } from "../tone";
const Drop = ({ c }) => <g><path d="M16 2q11 14 11 19a11 10 0 0 1-22 0Q5 16 16 2z" fill={tone(c)} /><path d="M10 21q0 5 5 6" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity=".8" /></g>;
const art = {
  Load: () => (
    <g>
      <path d="M60 0v10" stroke="#08406b" strokeWidth="1.6" /><path d="M60 8q42 46 42 68a42 38 0 0 1-84 0Q18 54 60 8z" fill={tone("#2aa7e0")} />
      <clipPath id="ev-drop"><path d="M60 8q42 46 42 68a42 38 0 0 1-84 0Q18 54 60 8z" /></clipPath>
      <g clipPath="url(#ev-drop)"><path d="M34 88V60h10v28M48 88V46h16v42M68 88V56h12v32M84 88V66h8v22" fill="#d5f3ff" opacity=".55" /><path className="ev-a-wave" d="M-40 84q12-8 25 0t25 0 25 0 25 0 25 0 25 0 25 0v44H-40z" fill={tone("#0a6ba8")} /></g>
      <path d="M30 76q0-14 12-29" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".75" />
    </g>
  ),
  sprites: [<Drop key="a" c="#2aa7e0" />, <Drop key="b" c="#eafaff" />, <Drop key="c" c="#0a6ba8" />],
};
export default art;
