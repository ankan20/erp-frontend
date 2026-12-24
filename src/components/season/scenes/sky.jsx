import { Cloud, Hero, Outburst } from "./parts";

/** Up among the clouds: they pass at three speeds while the day's drawing climbs through. */
export default function Sky({ art }) {
  return (
    <>
      <Cloud x="-4%" y="12%" w="30vh" slow /><Cloud x="78%" y="20%" w="26vh" slow /><Cloud x="66%" y="6%" w="13vh" /><Cloud x="16%" y="36%" w="11vh" />
      <Outburst art={art} count={12} fx="mo-swirl" />
      <Hero art={art} enter="ascend" idle="hover" />
      <div className="sc-cloudbank"><Cloud x="-12%" y="24%" w="62vh" /><Cloud x="22%" y="44%" w="54vh" slow /><Cloud x="58%" y="20%" w="66vh" /></div>
      {/* straight through the cloud, at the camera */}
      {[["l", "4%"], ["r", "46%"], ["l", "24%"], ["r", "8%"]].map(([side, top], i) => <div key={i} className={`mo-through mo-${side}`} style={{ top, animationDelay: `${i * 0.12}s` }}><Cloud x="0" y="0" w="100%" /></div>)}
    </>
  );
}
