import Image from "next/image";
import { HEROES } from "@/config/heroes.config";
import Jet from "../figures/Jet";
import { Cloud, GroundFill, Hero } from "./parts";

const Fighter = ({ smoke, n }) => (
  <div className={`mo-jet mo-j${n}`}><i style={{ background: `linear-gradient(90deg, transparent, ${smoke} 55%)` }} /><Jet id={`j${n}`} /></div>
);

const RedFort = () => <path d="M0 300V196h70v-26h10v-12h12v12h10v26h150v-60h14v-10h12v10h10v-10h12v10h14v-34q0-22 26-34 26 12 26 34v34h150v-30q0-26 30-40 30 14 30 40v30h150v-34q0-22 26-34 26 12 26 34v34h14v-10h12v10h10v-10h12v10h14v60h150v-26h10v-12h12v12h10v26h180v104zM598 0h4v96h-4z" />;
const IndiaGate = () => <path d="M0 300v-26h400v-34h22V96h-12V78h20V60h28V44h284v16h28v18h20v18h-12v144h22v34h400v26zM540 274V170q0-60 60-66 60 6 60 66v104zM462 274V190h30v84zM708 274V190h30v84z" fillRule="evenodd" />;
const GateLines = () => <g stroke="#fff" opacity=".3" strokeWidth="2" fill="none"><path d="M456 78h288M470 60h260M456 96h288M462 188h32M706 188h32M530 160q6-66 70-70 64 4 70 70M434 240h96M670 240h96" /><path d="M498 110v120M702 110v120" strokeDasharray="8 6" /></g>;
const FortLines = () => <g stroke="#fff" opacity=".26" strokeWidth="2" fill="none"><path d="M0 210h1200M260 124h690M262 150h690" /><path d="M280 170v90M330 170v90M380 170v90M430 170v90M480 170v90M720 170v90M770 170v90M820 170v90M870 170v90M920 170v90" strokeDasharray="22 10" /></g>;

/** A national day: the monument rises, three ribbons sweep the sky, and the people it is owed to are named. */
export default function Monument({ event, art }) {
  const people = (event.heroes || []).map((k) => ({ k, ...HEROES[k] })).filter((h) => h.name);
  const solo = people.length === 1;
  return (
    <>
      {!solo && <><Cloud x="4%" y="30%" w="15vh" /><Cloud x="80%" y="26%" w="17vh" slow /></>}
      {event.building && <><Fighter smoke="#ff8a1f" n={0} /><Fighter smoke="#ffffff" n={1} /><Fighter smoke="#138808" n={2} /></>}
      {!event.building && Array.from({ length: 18 }, (_, i) => <i key={i} className="mo-petal" style={{ left: `${(i * 37) % 100}%`, "--x": `${((i * 29) % 13) - 6}vw`, "--t": `${200 + i * 40}deg`, background: ["#ff8a1f", "#ffc21f", "#ff6a2b"][i % 3], animationDelay: `${(0.7 + ((i * i * 5) % 13) * 0.11).toFixed(2)}s` }} />)}
      {event.ribbons !== false && !event.building && <div className="sc-ribbons"><i style={{ background: "#ff8a1f" }} /><i style={{ background: "#fff" }} /><i style={{ background: "#138808" }} /></div>}
      {solo && (
        <div className="sc-hero"><div className="sc-halo" /><div className="sc-in-pop"><figure className="sc-portrait"><Image src={people[0].src} alt="" width={300} height={300} unoptimized priority /></figure></div></div>
      )}
      {people.length > 1 && (
        <div className="sc-people">
          {people.map((h, i) => (
            <figure key={h.k} style={{ "--i": Math.abs(i - (people.length - 1) / 2), animationDelay: `${0.35 + i * 0.12}s` }}>
              <Image src={h.src} alt="" width={150} height={150} unoptimized priority /><figcaption>{h.name}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {!people.length && <Hero art={art} enter="pop" idle="none" halo />}
      <svg className="sc-land sc-monu sc-up sc-d1" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax meet" overflow="visible" fill="url(#gn)"><GroundFill id="gn" lift={38} />{event.building === "gate" ? <><IndiaGate /><GateLines /></> : event.building === "fort" ? <><RedFort /><FortLines /></> : <path d="M-2400 310v-60q1500-90 3000-30t3000-10v100z" />}<path d="M-2400 270h6000v40h-6000z" /></svg>
    </>
  );
}
