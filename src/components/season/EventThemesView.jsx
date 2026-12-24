"use client";

import { useState } from "react";
import { Play, Square } from "lucide-react";
import SearchableSelect from "@/components/common/SearchableSelect";
import { BIRTHDAYS, EVENTS } from "@/config/events.config";
import { announceAction } from "@/lib/dataSync";
import { birthdayPreview, openCard, setPreview } from "@/lib/eventDay";
import { fxQuality, getFxTest, setFxTest } from "@/lib/fxQuality";
import ThemeSample from "./ThemeSample";
import { useArt, useEvent } from "./useEvent";
import "./scenes/scenes.css";

const order = (d) => { const [m, n] = d.split("-").map(Number); return m * 100 + n; };
const label = (d) => new Date(2024, d.split("-")[0] - 1, d.split("-")[1]).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
const CHRISTMAS = [{ d: "12-10", e: { id: "c10", name: "Christmas season", sub: "Other days in December and January", sky: ["#14251f", "#2f6b52"], ink: "#f0e6cc" } }, { d: "12-24", e: { id: "c24", name: "Christmas Eve", sky: ["#0a1c3b", "#2f5a86"], ink: "#fff" } }, { d: "12-25", e: { id: "c25", name: "Christmas", sky: ["#0a1c3b", "#1d5a45"], ink: "#fff" } }];
const DAYS = [...EVENTS.flatMap((e) => [e.on].flat().map((d) => ({ d, e }))), ...CHRISTMAS].sort((a, b) => order(a.d) - order(b.d));
const VIEWERS = [{ label: "Anyone", value: "" }, { label: "A woman", value: "Female" }, { label: "A man", value: "Male" }];
const EFFECTS = [{ label: "Automatic", value: "" }, { label: "Full (strong device)", value: "rich" }, { label: "Light (weak device)", value: "lite" }];
const REACTIONS = [["Approve", "POST", "approve", true], ["Reject", "POST", "reject", true], ["Delete", "DELETE", "delete", true], ["Save", "POST", "save", true], ["Failed save", "POST", "save", false]];
const button = "inline-flex min-h-8 cursor-pointer items-center gap-1.5 border border-[#8ea3bf] bg-white px-3 text-sm text-[#1f3864] hover:bg-[#ddebf7] disabled:cursor-not-allowed disabled:opacity-50";

function Poster({ e, title, sub, active, onPlay }) {
  const art = useArt(e.scene ? e : null);
  return (
    <button type="button" onClick={onPlay} aria-pressed={active} aria-label={`Play ${title}, ${sub}`}
      className={`group relative flex h-[132px] cursor-pointer overflow-hidden border text-left [contain-intrinsic-size:132px] [content-visibility:auto] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f3864] ${active ? "border-[#1f3864] ring-2 ring-[#1f3864]" : "border-[#8ea3bf]"}`}>
      <span data-keep-colors="art" className="absolute inset-0" style={{ background: `linear-gradient(${e.sky.join(",")})` }} />
      <span data-keep-colors="art" className="relative flex w-full items-end justify-between gap-2 p-2.5" style={{ color: e.ink }}>
        <span className="min-w-0">
          <span className="block text-[15px] font-bold leading-tight">{title}</span>
          <span className="mt-0.5 block text-[12.5px]">{sub}</span>
        </span>
        <Play size={18} className="shrink-0 opacity-70 group-hover:opacity-100" />
      </span>
      {art && <svg data-keep-colors="art" viewBox="0 0 120 120" overflow="visible" className="sc-free absolute right-3 top-2 h-[74px] w-[74px]"><art.Load /></svg>}
    </button>
  );
}
const Choice = ({ title, note, children }) => (
  <div className="min-w-0">
    <p className="mb-1 text-[13px] font-medium text-[#1c3a5e]">{title}</p>
    {children}
    <p className="mt-1 text-[12px] text-gray-600">{note}</p>
  </div>
);
const Section = ({ title, note, children }) => (
  <section>
    <h2 className="text-[15px] font-bold text-[#1c3a5e]">{title}</h2>
    <p className="mb-2 text-[13px] text-gray-600">{note}</p>
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{children}</div>
  </section>
);

/**
 * Every theme on one page. Playing one reloads this tab on that day: loading screen, colours, pieces, card and
 * character, exactly as people will see them. It ends with Stop or when the tab is closed.
 */
export default function EventThemesView() {
  const { preview, available, card, buddy } = useEvent();
  const [as, setAs] = useState(preview?.b ? "" : preview?.g || "");
  const [fx, setFx] = useState(getFxTest);
  const playing = preview && (preview.b ? `Birthday: ${available?.theme || ""}` : available?.name || label(preview.d));
  return (
    <div className="space-y-5 p-3">
      <div className="erp-panel space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-[14px] text-[#1c3a5e] lg:max-w-[70ch]">
            {playing ? <><b>{playing}</b> is playing in this tab only. Open any other page to see it there.</> : "Pick a day to play it here. Only this browser tab changes; nobody else sees it and nothing is saved."}
          </p>
          {preview && (
            <div className="flex shrink-0 flex-wrap gap-2">
              <button type="button" className={button} onClick={() => setPreview(preview)}><Play size={14} /> Play again</button>
              {card && <button type="button" className={button} onClick={openCard}>Open the card</button>}
              <button type="button" className={button} onClick={() => setPreview(null)}><Square size={13} /> Stop</button>
            </div>
          )}
        </div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:max-w-[760px]">
          <Choice title="See days as" note="For Women's Day and Men's Day"><SearchableSelect options={VIEWERS} value={as} onChange={(v) => setAs(v || "")} aria-label="See days as" className="w-full" /></Choice>
          <Choice title="Effects" note={fx ? "Chosen for this tab. Press Play again to see it." : `This device gets the ${fxQuality() === "rich" ? "full" : "light"} effects by itself.`}><SearchableSelect options={EFFECTS} value={fx} onChange={(v) => { setFx(v || ""); setFxTest(v || ""); }} aria-label="Effects" className="w-full" /></Choice>
        </div>
      </div>

      {preview && available?.buddy && (
        <div className="erp-panel space-y-2">
          <p className="text-[13px] text-[#1c3a5e]">{buddy ? "The character is at the bottom right. Click it, throw it or double-click it, or test what it says when somebody does this:" : "The character is switched off. Switch it on with the smiley in the top bar."}</p>
          {buddy && <div className="flex flex-wrap gap-2">{REACTIONS.map(([text, method, action, ok]) => <button key={text} type="button" className={button} onClick={() => announceAction(method, `/theme-test/${action}`, ok)}>{text}</button>)}</div>}
        </div>
      )}

      <ThemeSample />

      <Section title="Birthdays" note="Each person gets one theme of their group. It stays the same all day and can change next year.">
        {BIRTHDAYS.map((b) => (
          <Poster key={b.id} e={b} title={b.theme} sub={b.for === "Female" ? "For women" : b.for === "Male" ? "For men" : "For everyone else"}
            active={!!preview?.b && preview.t === b.key} onPlay={() => setPreview(birthdayPreview(b))} />
        ))}
      </Section>
      <Section title="Days of the year" note="Women's Day and Men's Day also show a card. Choose a woman or a man under 'See days as' before playing them.">
        {DAYS.map(({ d, e }) => (
          <Poster key={d} e={e} title={e.name} sub={e.sub || label(d)} active={!!preview && !preview.b && preview.d === d} onPlay={() => setPreview({ d, g: as || undefined })} />
        ))}
      </Section>
    </div>
  );
}
