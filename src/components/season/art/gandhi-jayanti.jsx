import { tone } from "../tone";
const Dove = ({ c }) => <g><path d="M8 17Q0 17-2 22q6 1 12-1z" fill={tone(c)} /><path d="M6 18q8-8 18-6 5 0 8 3l-4 1q-6 8-15 7-5-1-7-5z" fill={tone(c)} /><path d="M14 14Q8 2 14-6q10 6 12 18z" fill={tone(c)} /><path d="M15 12Q13 4 15-2M19 12Q18 5 19 1" stroke="#a9b4c8" strokeWidth=".8" fill="none" /><circle cx="27" cy="13.8" r=".8" fill="#2a2a35" /><path d="M31 14.5l4 .8-4 1z" fill="#f2a53c" /></g>;
const art = {
  // his spectacles
  Load: () => (
    <g>
      <path d="M60 0L20 48M60 0L100 48" stroke="#3d2f1c" strokeWidth="1.2" />
      <g fill="#fffaf0" fillOpacity=".55" stroke="#3d2f1c" strokeWidth="4.5"><circle cx="32" cy="70" r="24" /><circle cx="88" cy="70" r="24" /></g>
      <path d="M55 64q5-6 10 0" fill="none" stroke="#3d2f1c" strokeWidth="4.5" /><path d="M9 62L2 54M111 62l7-8" stroke="#3d2f1c" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M19 66q3-9 11-11M75 66q3-9 11-11" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </g>
  ),
  sprites: [<Dove key="a" c="#ffffff" />, <Dove key="b" c="#fff8ea" />],
};
export default art;
