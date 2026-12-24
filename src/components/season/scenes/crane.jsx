import { Hoist } from "../EventScene";

const SITE = { viewBox: "0 0 1200 220", preserveAspectRatio: "xMidYMax slice" };

/** The building site: a tower crane lifts the day's load into place. */
export default function Crane({ art }) {
  return (
    <>
      <svg className="ev-site ev-rise-1" {...SITE} fill="var(--ev-ground)">
        <path opacity=".45" d="M0 220V120h70V84h84v50h60v-34h58v120zM780 220V96h74V66h66v64h84V92h76v44h120v84z" />
      </svg>
      <svg className="ev-site ev-rise-2" {...SITE} fill="var(--ev-ground)">
          <path d="M0 204h1200v16H0z" />
          {/* the open frame stands left of the words */}
          <path transform="translate(-75)" d="M300 204V96h8v108zM372 204V96h8v108zM444 204V60h8v144zM516 204V60h8v144zM292 92h240v6H292zM292 128h240v6H292zM292 166h240v6H292zM436 56h96v6h-96zM450 56V34h2v22zM470 56V30h2v26zM492 56V34h2v22zM514 56V30h2v26z" />
          <path transform="translate(40)" d="M700 204v-86h8v86zM776 204v-86h8v86zM852 204v-86h8v86zM690 114h180v6H690zM690 158h180v6H690zM920 204l24-44h52l22 44zM1060 204v-34h60v34z" />
      </svg>
      <div className="ev-mast" />
      <div className="ev-jib" />
      <svg className="ev-cab" viewBox="0 0 60 60" fill="var(--ev-ground)"><path d="M26 0h8l8 40H18z" /><path d="M20 36h34v20q0 4-4 4H20z" /><path d="M38 41h11v10H38z" fill="var(--ev-accent)" /></svg>
      {/* a prefabricated floor comes down on the open frame: dust, sparks, done */}
      <svg {...SITE} className="ev-site mo-floor" fill="var(--ev-ground)"><g transform="translate(-75)"><path d="M432 10h104v6H432zM432 50h104v8H432zM436 14h6v40h-6zM466 14h5v40h-5zM497 14h5v40h-5zM526 14h6v40h-6z" /><path d="M445 22h18v24h-18zM475 22h18v24h-18zM505 22h18v24h-18z" fill="var(--ev-accent)" opacity=".85" /></g></svg>
      <div className="mo-floor-at" />
      <svg {...SITE} className="ev-site mo-weld" overflow="visible">{Array.from({ length: 14 }, (_, i) => <circle key={i} cx={i % 2 ? 365 : 455} cy="56" r="4" fill="#ffe58a" style={{ "--x": `${Math.round(Math.cos(i * 0.9) * (50 + (i % 3) * 30))}px`, "--y": `${-26 - ((i * 7) % 5) * 15}px`, animationDelay: `${1.72 + (i % 3) * 0.05}s` }} />)}</svg>
      {art && <Hoist art={art} />}
    </>
  );
}
