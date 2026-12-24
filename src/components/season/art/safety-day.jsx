import { tone } from "../tone";
const Tick = ({ c, m }) => <g><path d="M16 2l12 4v9q0 10-12 15Q4 25 4 15V6z" fill={tone(c)} /><path d="M10 16l4.5 4.5L22.5 11" stroke={m} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>;
const Cone = () => <g><path d="M13.5 4h5L25 26H7z" fill={tone("#ff6a00")} /><path d="M11.2 12h9.6l1.3 4.5H9.9z" fill={tone("#fff")} /><rect x="3" y="25.5" width="26" height="3.5" rx="1" fill={tone("#1c1c1c")} /></g>;
const art = {
  Load: () => (
    <g>
      <path d="M60 0L26 66M60 0L94 66" stroke="#1c1c1c" strokeWidth="1.5" />
      <path d="M18 84q0-46 42-46t42 46z" fill={tone("#fff")} /><path d="M18 84q0-46 42-46-28 6-30 46z" fill={tone("#e6e9ec")} />
      <path d="M51 84V37q0-4 9-4t9 4v47z" fill={tone("#ff7a00")} /><path d="M57 84V38h6v46z" fill={tone("#ffa24d")} />
      <path d="M10 84h100q4 0 4 5t-6 5H12q-6 0-6-5t4-5z" fill={tone("#1c1c1c")} />
      <path d="M30 95q4 19 30 19t30-19" fill="none" stroke="#1c1c1c" strokeWidth="2.5" /><rect x="53" y="110" width="14" height="6" rx="2" fill={tone("#ff7a00")} />
    </g>
  ),
  sprites: [<Tick key="a" c="#1c1c1c" m="#ffd400" />, <Cone key="b" />, <Tick key="c" c="#168a4a" m="#fff" />],
};
export default art;
