import { tone } from "../tone";
const Star = ({ c }) => <path d="M16 3l3.8 8.2 9 1-6.7 6 1.9 8.8L16 22.5 8 27l1.9-8.8-6.7-6 9-1z" fill={tone(c)} />;
const art = {
  // the crane's best load: a swing
  Load: () => (
    <g>
      <path d="M60,0L30 90M60,0L90 90" stroke="#4a1030" strokeWidth="1.6" />
      <path d="M49 34q-13 4-20-3 4 13 17 13z" fill={tone("#3a1420")} /><path d="M47 38l-9-3 2 8z" fill={tone("#ffc53d")} />
      <path d="M52 54L38 63M68 54l14 10" stroke="#a9694a" strokeWidth="5" strokeLinecap="round" />
      <path d="M52 49h17l9 36H45z" fill={tone("#f0457e")} /><path d="M47 77l-2 8h33l-2-8z" fill={tone("#ffc53d")} />
      <circle cx="60" cy="37" r="12.5" fill={tone("#c48361")} /><path d="M47.5 38q-1-15 13-15 13 0 12 13-9 1-14-5-3 6-11 7z" fill={tone("#3a1420")} />
      <circle cx="62" cy="38" r="1.5" fill={tone("#3a1420")} /><circle cx="69" cy="37.5" r="1.5" fill={tone("#3a1420")} /><path d="M62 43q4 3 7-1" stroke="#3a1420" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <rect x="25" y="86" width="70" height="6" rx="2" fill={tone("#8a5a33")} />
      <path d="M70 90l16 15M60 90l15 18" stroke="#a9694a" strokeWidth="5.5" strokeLinecap="round" /><path d="M84 103l8 1-3 6-7-4zM73 106l8 1-3 6-7-4z" fill={tone("#35b6a5")} />
    </g>
  ),
  sprites: [<Star key="a" c="#fff" />, <Star key="b" c="#ffc53d" />, <Star key="c" c="#f0457e" />, <circle key="d" cx="16" cy="16" r="5" fill={tone("#35b6a5")} />],
};
export default art;
