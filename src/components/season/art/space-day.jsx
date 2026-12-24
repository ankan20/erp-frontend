import { tone } from "../tone";
const Star = ({ c }) => <path d="M16 6q1.3 8.7 10 10-8.7 1.3-10 10-1.3-8.7-10-10 8.7-1.3 10-10z" fill={tone(c)} />;
const art = {
  // the lander, coming down on its cable
  Load: () => (
    <g>
      <path d="M60 0L40 30M60 0L80 30" stroke="#ffc46b" strokeWidth="1.3" />
      <path d="M38 84L18 110M82 84l20 26M52 86l-8 24M68 86l8 24" stroke="#cfd6e8" strokeWidth="4" strokeLinecap="round" /><path d="M8 111h20M92 111h20M37 111h14M69 111h14" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path className="ev-a-glow" d="M50 88h20l-10 24z" fill={tone("#7fd3ff")} /><path d="M2 40l24 6v28L2 68zM118 40l-24 6v28l24-6z" fill={tone("#2f4bb0")} stroke="#cfd6e8" strokeWidth="1.5" /><path d="M2 54l24 6M14 43v28M118 54l-24 6M106 43v28" stroke="#cfd6e8" strokeWidth="1" />
      <path d="M34 34h52l8 14v30l-10 10H36L26 78V48z" fill={tone("#ffb347")} /><path d="M34 34h52l8 14H26z" fill={tone("#ffd38a")} /><path d="M26 62h68M46 48v40M74 48v40" stroke="#c9791a" strokeWidth="1.5" /><path d="M50 66h20v4.5H50z" fill={tone("#ff8a1f")} /><path d="M50 70.5h20V75H50z" fill={tone("#fff")} /><path d="M50 75h20v4.5H50z" fill={tone("#138808")} /><circle cx="60" cy="55" r="5" fill={tone("#141b45")} /><path d="M60 34V22" stroke="#fff" strokeWidth="2" />
    </g>
  ),
  sprites: [<Star key="a" c="#fff" />, <Star key="b" c="#ffc46b" />, <Star key="c" c="#a9b7ff" />],
};
export default art;
