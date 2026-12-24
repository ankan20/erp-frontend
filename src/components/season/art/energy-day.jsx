import { tone } from "../tone";
const Bolt = ({ c }) => <path d="M19 2L6 18h8l-2 12 14-17h-8z" fill={tone(c)} />;
const Leaf = () => <g><path d="M4 28Q4 6 28 4 27 27 4 28z" fill={tone("#3ecf8e")} /><path d="M4 28L22 10" stroke="#fff" strokeWidth="1.2" opacity=".7" /></g>;
const art = {
  Load: () => (
    <g>
      <path d="M60 0v10" stroke="#ffe27a" strokeWidth="1.8" /><path d="M46 10h28v22H46z" fill={tone("#5b6b66")} /><path d="M46 16h28M46 22h28M46 28h28" stroke="#33413d" strokeWidth="2" />
      <circle className="ev-a-glow" cx="60" cy="74" r="46" fill="#ffd23f" opacity=".28" /><path d="M46 32h28q2 12 12 20a34 34 0 1 1-52 0q10-8 12-20z" fill={tone("#ffe98f")} /><path d="M46 32h8q0 14-12 24a30 30 0 0 0 4 44 34 34 0 0 1-12-48q10-8 12-20z" fill={tone("#fff8d6")} />
      <path d="M60 104V66" stroke="#1d6b4a" strokeWidth="3.5" /><path d="M60 80q-20 0-20-20 20 0 20 20zM60 70q0-18 19-18 0 18-19 18z" fill={tone("#2fa870")} />
    </g>
  ),
  sprites: [<Bolt key="a" c="#ffd23f" />, <Leaf key="b" />, <Bolt key="c" c="#ffffff" />],
};
export default art;
