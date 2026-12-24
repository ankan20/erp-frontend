import { tone } from "../tone";
const Moustache = ({ c }) => <path d="M16 14q-4-5-8-1-3 4-7 1 1 9 8 8 5-1 7-5 2 4 7 5 7 1 8-8-4 3-7-1-4-4-8 1z" fill={tone(c)} />;
const Steam = () => <path d="M11 28q-5-6 0-12t0-12M21 28q-5-6 0-12t0-12" stroke="#ffe9cf" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity=".8" />;
const Glass = ({ x }) => <g transform={`translate(${x} 0)`}><path d="M-10 62h20l-3 32H-7z" fill={tone("#c9742e")} /><path d="M-10 62h20l-.6 6H-9.4z" fill={tone("#f0b77c")} /><path d="M-11 56h22l-3.7 39H-7.3z" fill="#fff" opacity=".28" /><path d="M-4 60l1.5 33M4 60L2.5 93" stroke="#fff" strokeWidth="1.3" opacity=".5" /></g>;
const art = {
  // cutting chai, in the tea seller's carrier
  Load: () => (
    <g>
      <path d="M60 0v26" stroke="#ffcc8f" strokeWidth="1.6" /><path d="M22 78Q22 26 60 26t38 52" stroke="#d6dde2" strokeWidth="3.5" fill="none" />
      <path className="ev-a-steam" d="M36 50q-4-5 0-10t0-9M60 50q-4-5 0-10t0-9M84 50q-4-5 0-10t0-9" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity=".7" />
      <Glass x={36} /><Glass x={60} /><Glass x={84} />
      <path d="M18 78h84" stroke="#d6dde2" strokeWidth="3.5" /><path d="M20 97h80" stroke="#d6dde2" strokeWidth="4.5" strokeLinecap="round" /><path d="M22 78v19M48 78v19M72 78v19M98 78v19" stroke="#d6dde2" strokeWidth="2.5" />
    </g>
  ),
  sprites: [<Moustache key="a" c="#07161f" />, <Steam key="b" />, <Moustache key="c" c="#ffe0b8" />, <Steam key="d" />],
};
export default art;
