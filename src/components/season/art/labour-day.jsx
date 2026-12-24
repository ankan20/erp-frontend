import { tone } from "../tone";
const Spark = ({ c }) => <path d="M16 2q1.5 12.5 14 14-12.5 1.5-14 14Q14.5 17.5 2 16 14.5 14.5 16 2z" fill={tone(c)} />;
const Gear = ({ c }) => <g fill={tone(c)}>{[0, 45, 90, 135].map((r) => <rect key={r} x="13" y="3" width="6" height="26" rx="1.5" transform={`rotate(${r} 16 16)`} />)}<circle cx="16" cy="16" r="9.5" /><circle cx="16" cy="16" r="4" fill={tone("#8f1c16")} /></g>;
const Worker = ({ x, hat, shirt }) => (
  <g transform={`translate(${x} 0)`}><path d="M-9 84V69q0-9 9-9t9 9v15z" fill={tone(shirt)} /><circle cy="52" r="7.5" fill={tone("#b97a56")} /><path d="M-9 51q0-11 9-11t9 11z" fill={tone(hat)} /><path d="M-11 50.5h22" stroke={hat} strokeWidth="2.5" strokeLinecap="round" /><path d="M-4 90v14M4 90v14" stroke="#2c3e50" strokeWidth="6" strokeLinecap="round" /><path d="M-6 107h5M2 107h5" stroke="#1d1d1d" strokeWidth="4" strokeLinecap="round" /></g>
);
const art = {
  // lunch on the beam
  Load: () => (
    <g>
      <path d="M60 0L8 84M60 0L112 84" stroke="#ffe2a8" strokeWidth="1.4" />
      <Worker x="30" hat="#ffc53d" shirt="#2d7dd2" /><Worker x="60" hat="#ffffff" shirt="#f2a541" /><Worker x="90" hat="#ffc53d" shirt="#3a9d6e" />
      <path d="M0 83h120v4H0zM0 95h120v4H0z" fill={tone("#3b3f46")} /><path d="M0 87h120v8H0z" fill={tone("#5b616b")} />
      <rect x="41" y="76" width="9" height="7" rx="1.5" fill={tone("#c0c7cf")} /><rect x="72" y="75" width="6" height="8" rx="1" fill={tone("#e9eef2")} />
    </g>
  ),
  sprites: [<Spark key="a" c="#ffe2a8" />, <Gear key="b" c="#ffc53d" />, <Spark key="c" c="#ffffff" />],
};
export default art;
