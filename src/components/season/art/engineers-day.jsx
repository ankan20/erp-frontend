import { tone } from "../tone";
const Gear = ({ c }) => <g fill="none" stroke={c} strokeWidth="1.5"><circle cx="16" cy="16" r="9" /><circle cx="16" cy="16" r="3.5" />{Array.from({ length: 8 }, (_, i) => <path key={i} d="M13.5 7.5V3h5v4.5" transform={`rotate(${i * 45} 16 16)`} />)}</g>;
const Square = ({ c }) => <g fill="none" stroke={c} strokeWidth="1.5"><path d="M4 28V4l24 24z" /><path d="M9 23v-7l7 7z" /><path d="M4 9h2M4 14h2M4 19h2" /></g>;
const Truss = ({ c }) => <path d="M2 24L9 10h14l7 14zM9 10l7 14 7-14" fill="none" stroke={c} strokeWidth="1.5" strokeLinejoin="round" />;
const art = {
  // a drawing sheet: the bridge before the bridge
  Load: () => (
    <g>
      <path d="M60 0L10 30M60 0L110 30" stroke="#fff" strokeWidth="1.3" />
      <path d="M6 30h108v74H6z" fill={tone("#1558c0")} stroke="#a8dcff" strokeWidth="1.5" /><path d="M2 26h116v7H2zM2 101h116v7H2z" fill={tone("#dff1ff")} />
      <path d="M16 33v68M26 33v68M36 33v68M46 33v68M56 33v68M66 33v68M76 33v68M86 33v68M96 33v68M106 33v68M6 43h108M6 53h108M6 63h108M6 73h108M6 83h108M6 93h108" stroke="#a8dcff" strokeWidth=".4" opacity=".6" />
      <g fill="none" stroke="#fff" strokeWidth="1.8"><path d="M12 78h96M34 90V46M86 90V46M34 46Q60 88 86 46M34 46L12 76M86 46l22 30" /><path d="M42 57v21M50 65v13M60 67v11M70 65v13M78 57v21" strokeWidth="1" /></g>
      <path d="M34 95h52M34 93v4M86 93v4" stroke="#ffb13d" strokeWidth="1.3" /><text x="60" y="42" textAnchor="middle" fontSize="6.5" fill="#ffb13d">SPAN 52.00 m</text>
    </g>
  ),
  sprites: [<Gear key="a" c="#ffffff" />, <Square key="b" c="#a8dcff" />, <Truss key="c" c="#ffffff" />, <Gear key="d" c="#ffb13d" />],
};
export default art;
