import { tone } from "../tone";
const Plane = ({ c, s }) => <g><path d="M2 17L30 6 20 27l-5-7z" fill={tone(c)} /><path d="M30 6L15 20l-1 7 3.5-4.5z" fill={tone(s)} /></g>;
const art = {
  // a torch
  Load: () => (
    <g>
      <path d="M60 0L46 62M60 0L74 62" stroke="#7a1f00" strokeWidth="1.3" />
      <path className="ev-a-glow" d="M60 12q20 18 14 34-3 11-14 13-11-2-14-13 0-9 7-14-1 8 4 9 6-13 3-29z" fill={tone("#e8420c")} />
      <path d="M60 32q10 10 6 19-2 5-6 6-5-1-6-7 0-4 3-6 0 4 2 4 3-7 1-16z" fill={tone("#ffe07a")} />
      <path d="M42 60h36l-5 10H47z" fill={tone("#7a1f00")} /><path d="M49 70h22l-7 44h-8z" fill={tone("#b3360b")} /><path d="M51.5 84h17l-.8 5H52.3z" fill={tone("#ffd166")} />
    </g>
  ),
  sprites: [<Plane key="a" c="#fff" s="#ffd9b0" />, <Plane key="b" c="#ffe9b8" s="#e8590c" />, <Plane key="c" c="#fff3dc" s="#b3360b" />],
};
export default art;
