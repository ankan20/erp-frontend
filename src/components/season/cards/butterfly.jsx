import { tone } from "../tone";
import art from "../art/birthday-butterfly";
import { Bit } from "./parts";

const OUT = [[-150, -250, 2.3], [-70, -310, 2.9], [30, -330, 2.2], [120, -280, 2.8], [170, -190, 2.1], [-180, -140, 1.9], [80, -200, 1.8]];
const card = {
  action: "Open the present", done: "They were waiting for you all morning.",
  Scene: () => (
    <>
      <Bit>
  <defs><linearGradient id="gb"><stop offset="0" stopColor="#1f8f82" /><stop offset=".3" stopColor="#49cdbd" /><stop offset="1" stopColor="#1c7a70" /></linearGradient><linearGradient id="gr"><stop offset="0" stopColor="#e0951a" /><stop offset=".4" stopColor="#ffe08a" /><stop offset="1" stopColor="#d98912" /></linearGradient></defs>
      <path d="M0 430q240-50 480 0v90H0z" fill="#fff" opacity=".45" /><ellipse cx="240" cy="452" rx="150" ry="20" fill="#2c1f5e" opacity=".2" />
      </Bit>
      <Bit box={[90, 140, 300, 300]} className="cs-glow"><circle cx="240" cy="290" r="150" fill={tone("#fff8d0")} /></Bit>
      {OUT.map(([x, y, s], i) => (
        <div key={x} className="wc-group cs-out" style={{ "--x": x, "--y": y, transitionDelay: `${0.12 + i * 0.09}s` }}>
          <Bit box={[240 - 16 * s, 330 - 16 * s, 32 * s, 32 * s]} className="cs-flap" style={{ animationDelay: `${-i * 0.07}s` }}><g transform={`translate(${240 - 16 * s} ${330 - 16 * s}) scale(${s})`} className="cs-still">{art.sprites[i % 4]}</g></Bit>
        </div>
      ))}
      <Bit>
      <path d="M136 296h208v138q0 14-14 14H150q-14 0-14-14z" fill="url(#gb)" /><path d="M218 296h44v152h-44z" fill="url(#gr)" /><path d="M136 296h208v14H136z" fill="#000" opacity=".14" />
      </Bit>
      <Bit box={[122, 160, 236, 140]} className="cs-lid"><rect x="122" y="252" width="236" height="48" rx="8" fill="url(#gb)" /><path d="M122 290h236v4q0 6-6 6H128q-6 0-6-6z" fill="#000" opacity=".12" /><path d="M218 252h44v48h-44z" fill="url(#gr)" /><path d="M240 252q-70-10-84-46 6-28 40-18 32 14 44 64zM240 252q70-10 84-46-6-28-40-18-32 14-44 64z" fill="url(#gr)" stroke="#c97c0e" strokeWidth="2" /><path d="M234 246q-36-14-52-38M246 246q36-14 52-38" stroke="#b56a08" strokeWidth="3" fill="none" opacity=".6" /><rect x="224" y="232" width="32" height="26" rx="8" fill={tone("#f2b53c")} stroke="#c97c0e" strokeWidth="2" /></Bit>
    </>
  ),
};
export default card;
