import { tone } from "../tone";
const Star = ({ c }) => <path d="M16 1q1.8 13 14 15-12.2 2-14 15-1.8-13-14-15 12.2-2 14-15z" fill={tone(c)} />;
const art = {
  // the moon, with stars on strings
  Load: () => (
    <g>
      <path d="M60 0v24" stroke="#ffe08a" strokeWidth="1.4" />
      <path d="M72 22A42 42 0 1 0 100 88 34 34 0 1 1 72 22z" fill={tone("#ffe9ad")} /><path d="M72 22A42 42 0 0 0 40 95 40 40 0 0 1 72 22z" fill={tone("#ffd36b")} />
      <path d="M44 62q4 4 8 0M46 76q5 5 10 1" stroke="#a5681c" strokeWidth="2.2" fill="none" strokeLinecap="round" /><circle cx="42" cy="71" r="3.5" fill="#ff9ecb" opacity=".8" />
      <g className="ev-a-glow"><path d="M84 32v22M98 44v28" stroke="#fff" strokeWidth=".8" opacity=".7" /><g transform="translate(73 50) scale(.7)"><Star c="#fff" /></g><g transform="translate(90 69) scale(.52)"><Star c="#ff9ecb" /></g></g>
      <g transform="translate(70 74) scale(.5)" className="ev-a-glow ev-a-late"><Star c="#c9a6ff" /></g>
    </g>
  ),
  sprites: [<Star key="a" c="#ffe08a" />, <Star key="b" c="#fff" />, <Star key="c" c="#ff9ecb" />, <Star key="d" c="#c9a6ff" />],
};
export default art;
