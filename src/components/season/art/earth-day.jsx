import Earth from "../figures/Earth";
import { tone } from "../tone";
const Leaf = ({ c }) => <g><path d="M4 28Q2 6 28 4 28 28 4 28z" fill={tone(c)} /><path d="M4 28L20 12" stroke="#fff" strokeWidth="1.2" opacity=".7" /></g>;
const EarthDisc = () => <svg width="200" height="200" overflow="visible"><Earth /></svg>;
const art = {
  Load: () => <g><path d="M60 0L38 30M60 0L82 30" stroke="#ffffff" strokeWidth="1.4" /><g transform="translate(4 16) scale(.56)"><EarthDisc /></g></g>,
  sprites: [<Leaf key="a" c="#2f9e64" />, <Leaf key="b" c="#8cc152" />, <Leaf key="c" c="#1f7a56" />],
};
export default art;
