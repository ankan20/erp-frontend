import { Hero, Outburst } from "./parts";

const DOODLES = {
  "teachers-day": ["M20 60h70M55 25v70M30 34l50 52M80 34L30 86", "M14 92l40-66 40 66zM54 26v66", "M12 60q14-40 28 0t28 0 28 0"],
  "science-day": ["M54 20a34 34 0 1 1-.1 0M20 54h68M54 20q-24 34 0 68M54 20q24 34 0 68", "M12 92V20M12 92h84M16 84q30-4 40-34t38-34", "M24 54h60M24 54l14-12M24 54l14 12M84 34v40"],
  "ca-doctors-day": ["M4 60h26l8-26 14 52 12-38 6 12h32", "M28 22h52M28 42h52M28 22q36 0 36 20t-36 20l38 32", "M14 28l8 8 14-16M46 30h48M14 58l8 8 14-16M46 60h48M14 88l8 8 14-16M46 90h40"],
  "mother-language-day": ["M12 18h84v52H52L34 90V70H12z", "M54 14a38 34 0 1 1-20 62l-20 12 6-22a38 34 0 0 1 34-52z", "M12 18h84v52H74v20L56 70H12z"],
  other: ["M14 30h76M14 50h60M14 70h76M14 90h40", "M54 16l12 26 28 4-20 19 5 28-25-13-25 13 5-28-20-19 28-4z", "M20 86q-8-50 34-58 40 10 34 58z"],
};
const PLACES = [["5%", "14%"], ["80%", "12%"], ["7%", "60%"], ["80%", "58%"]];

/** A blackboard: the notes in the corners write themselves. */
export default function Board({ event, art }) {
  const lines = DOODLES[event.id] || DOODLES.other;
  return (
    <>
      <div className="sc-boardframe" />
      {PLACES.map(([left, top], i) => <svg key={left + top} className="sc-doodle" viewBox="0 0 108 108" style={{ left, top }}><path pathLength="1" d={lines[i % 3]} style={{ animationDelay: `${0.4 + i * 0.35}s` }} /></svg>)}
      <Outburst art={art} count={12} />
      <div className="mo-plane"><svg viewBox="0 0 64 40"><path d="M0 22L64 0 40 40 28 27z" fill="#fff" /><path d="M64 0L28 27l-1 11 8-7z" fill="#cfd8d3" /></svg></div>
      <Hero art={art} enter="pop" idle="breathe" />
      <div className="sc-ledge"><i /><i /><i /></div>
    </>
  );
}
