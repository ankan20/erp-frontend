import { tone } from "../tone";
const Bird = ({ c }) => <path d="M1 12Q9 6 15 15 21 5 31 9q-9 1-12 8l-4 6-3-6Q9 12 1 12z" fill={tone(c)} />;
const art = {
  // the cap
  Load: () => (
    <g>
      <path d="M12 74Q30 34 74 40q30 6 36 30l-14 10H18z" fill={tone("#7d7a4a")} /><path d="M12 74Q30 34 74 40q-34 6-46 40H18z" fill={tone("#6a673c")} /><path d="M10 76h96l4 12q-50 10-100 0z" fill={tone("#5c5932")} /><circle cx="62" cy="80" r="6" fill={tone("#e0b23c")} />
    </g>
  ),
  sprites: [<Bird key="a" c="#ff8a1f" />, <Bird key="b" c="#ffffff" />, <Bird key="c" c="#138808" />],
};
export default art;
