import { tone } from "../tone";
const Spark = ({ c }) => (
  <g stroke={c} strokeLinecap="round">
    {Array.from({ length: 16 }, (_, i) => <path key={i} d={i % 2 ? "M16 9V5" : "M16 11V1.5"} strokeWidth="1" transform={`rotate(${i * 22.5} 16 16)`} />)}
  </g>
);
const art = {
  // site clock, five minutes to midnight
  Load: () => (
    <g>
      <path d="M60 0L42 30M60 0L78 30" stroke="#ffd97a" strokeWidth="1.4" />
      <circle cx="60" cy="68" r="42" fill={tone("#ffd166")} /><circle cx="60" cy="68" r="36" fill={tone("#0f1236")} />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d="M60 36v5" stroke="#ffe9b0" strokeWidth={i % 3 ? 1.5 : 3} transform={`rotate(${i * 30} 60 68)`} />)}
      <path d="M60 68V47" stroke="#fff" strokeWidth="4" strokeLinecap="round" transform="rotate(-3 60 68)" />
      <g className="ev-a-tick"><path d="M60 72V39" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" transform="rotate(-30 60 68)" /></g>
      <circle cx="60" cy="68" r="3.5" fill={tone("#b388ff")} />
    </g>
  ),
  sprites: [<Spark key="a" c="#ffd97a" />, <Spark key="b" c="#c9a6ff" />, <Spark key="c" c="#8fe0ff" />],
};
export default art;
