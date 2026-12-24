import { tone } from "../tone";
const Balloon = ({ c }) => <g><path d="M16 21q-2 5 1 10" stroke="#12314a" strokeWidth=".8" fill="none" /><ellipse cx="16" cy="11.5" rx="8.5" ry="10" fill={tone(c)} /><path d="M14 21.5h4L16 19z" fill={tone(c)} /><ellipse cx="13" cy="7.5" rx="2" ry="3" fill="#fff" opacity=".6" /></g>;
const Block = ({ x, y, c, t }) => <g><rect x={x} y={y} width="28" height="28" rx="4" fill={tone(c)} /><rect x={x + 3.5} y={y + 3.5} width="21" height="21" rx="2.5" fill="#fff" opacity=".9" /><text x={x + 14} y={y + 21} textAnchor="middle" fontSize="19" fontWeight="800" fill={c}>{t}</text></g>;
const art = {
  // toy blocks and Chacha Nehru's rose
  Load: () => (
    <g>
      <path d="M60 0L10 100M60 0L110 100" stroke="#12314a" strokeWidth="1.3" />
      <path d="M60 42V26" stroke="#2f9e64" strokeWidth="3" /><path d="M60 38q8-7 12-2-6 6-12 2z" fill={tone("#2f9e64")} /><circle cx="60" cy="20" r="9.5" fill={tone("#d81b4a")} /><path d="M55 20q5-8 10 0-5 7-10 0m2 5q6 2 8-3" stroke="#8f0f30" strokeWidth="1.6" fill="none" />
      <Block x={46} y={42} c="#5b6ee1" t="C" /><Block x={30} y={71} c="#f2495c" t="A" /><Block x={62} y={71} c="#1f9d94" t="B" />
      <rect x="6" y="100" width="108" height="6" rx="3" fill={tone("#e2574c")} />
    </g>
  ),
  sprites: [<Balloon key="a" c="#f2495c" />, <Balloon key="b" c="#ffb400" />, <Balloon key="c" c="#1f9d94" />, <Balloon key="d" c="#5b6ee1" />],
};
export default art;
