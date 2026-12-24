import { tone } from "../tone";
import { Arm, Eyes, Mouth } from "./rig";
/** The same caped hero for Women's Day, the Day of the Girl and Men's Day. */
const make = (her) => ({
  name: "hero", hello: her ? "Ready when you are." : "Tea first. Then the world.",
  say: { approve: "Mission approved!", reject: "Regroup. We go again.", delete: "Cleared the area.", save: "Saved! All in a day's work.", fail: "Hm. A worthy opponent." },
  exit: "blast", ouch: ["Is that your best?", "Cape. Hands off."], last: "Duty calls!", back: "Superhero landing. Bad for the knees.", wheee: "Up, up and… oh.",
  Draw: () => (
    <g>
      <path className="bd-cape" d="M38 84Q18 112 12 134h96q-6-22-26-50z" fill={her ? "#ffd43b" : "#e39a4f"} />
      {her && <path d="M34 54q-10 30-4 44 10 4 14-6zM86 54q10 30 4 44-10 4-14-6z" fill={tone("#2a1420")} />}
      <path d="M36 134q0-50 24-50t24 50z" fill={her ? "#7b2fa0" : "#1e5364"} /><path d="M60 94l4.5 9 10 1.3-7.3 6.7 1.9 9.8-9.1-4.9-9.1 4.9 1.9-9.8-7.3-6.7 10-1.3z" fill={tone("#fff")} />
      <Arm side={-1} sleeve={her ? "#7b2fa0" : "#1e5364"} hand="#c48361" /><Arm side={1} sleeve={her ? "#7b2fa0" : "#1e5364"} hand="#c48361" />
      <circle cx="60" cy="56" r="25" fill={tone("#c48361")} /><path d="M34 52q26-9 52 0v5q-10 11-22 3-4-3-8 0-12 8-22-3z" fill={her ? "#2f9e64" : "#0c2434"} />
      <Eyes y={54} gap={11} r={6} /><Mouth y={69} />
      {her ? <path d="M34 54Q30 26 60 26t26 28Q76 48 66 38 54 52 34 54z" fill={tone("#2a1420")} /> : <><path d="M35 48Q34 26 60 26t25 22q-8-10-25-10t-25 10z" fill={tone("#20160f")} /><path d="M46 65q7-5 14 0 7-5 14 0-6 6-14 2-8 4-14-2z" fill={tone("#20160f")} /></>}
    </g>
  ),
});
export const her = make(true);
export const him = make(false);
