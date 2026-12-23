"use client";

// The chart. Head office departments stand together in one framed panel, the line of command runs
// through it to the site. Under every department its designations hang on a line at the left, with
// the people who hold them. Cards can be dragged (see orgDrop.js for what a drop means).

import { useLayoutEffect, useRef, useState } from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import { Highlight } from "@/components/common/SearchCombobox";
import { FOUND } from "@/components/settings/role-designation/search";
import { Avatars } from "./Avatar";
import { HeadOfficeIcon, NAVY, isDepartment, paint, peopleIn, typeOf } from "./orgModel";
import css from "./chart.module.css";

const MIN = 0.4;

export default function OrgChart({ model, projectId, words, hits, selectedId, onSelect, dnd }) {
  const box = useRef(null);
  const inner = useRef(null);
  const [zoom, setZoom] = useState(null);      // null = fit the width
  const [fit, setFit] = useState(1);
  const scale = zoom ?? fit;

  useLayoutEffect(() => {
    const measure = () => {
      if (!box.current || !inner.current) return;
      const now = Number(inner.current.style.zoom) || 1;
      const widest = [...inner.current.querySelectorAll("[data-org-row]")]
        .reduce((w, el) => Math.max(w, el.getBoundingClientRect().width / now), 1);
      setFit(Math.max(MIN, Math.min(1, (box.current.clientWidth - 32) / widest)));
    };
    measure();
    const ob = new ResizeObserver(measure);
    ob.observe(box.current);
    return () => ob.disconnect();
  }, [model]);

  const shared = { model, projectId, words, hits, selectedId, onSelect, dnd };
  const zoomTo = (f) => setZoom(Math.max(MIN, Math.min(1.5, Math.round(scale * f * 100) / 100)));

  return (
    <div className="relative flex-1 min-w-0 border border-[#b5b5b5] bg-white">
      <div ref={box} className="h-full overflow-auto">
        <div ref={inner} style={{ zoom: scale }}>
          <div className={`${css.chart} px-3 py-5`}>
            <div className={css.row} data-org-row>
              {model.children(null).map((p) => <div key={p.id} className="px-2"><Branch p={p} {...shared} /></div>)}
            </div>
          </div>
        </div>
      </div>
      {dnd.over && (
        <p role="status" className="absolute left-1/2 -translate-x-1/2 bottom-4 px-3 py-1.5 rounded-sm bg-[#1c3a5e] text-white text-[13px] pointer-events-none shadow-md">
          {dnd.over.plan.text}
        </p>
      )}
      <div className="absolute right-3 bottom-3 flex items-center bg-white border border-[#b9c6d3] rounded-sm shadow-sm text-[12px]">
        <Tool label="Zoom out" onClick={() => zoomTo(1 / 1.15)}><Minus size={14} /></Tool>
        <span className="w-11 text-center tabular-nums">{Math.round(scale * 100)}%</span>
        <Tool label="Zoom in" onClick={() => zoomTo(1.15)}><Plus size={14} /></Tool>
        <Tool label="Fit the width" onClick={() => setZoom(null)}><Maximize size={13} /></Tool>
      </div>
    </div>
  );
}

function Tool({ label, children, onClick }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="w-8 h-8 flex items-center justify-center hover:bg-[#eaf2fa]">
      {children}
    </button>
  );
}

function Branch({ p, ...rest }) {
  const { model } = rest;
  const dept = isDepartment(p);
  // the designations of a department hang under its card (Jobs), they are not branches
  const kids = model.children(p.id).filter((k) => !dept || isDepartment(k));
  const offices = dept ? [] : kids.filter((k) => isDepartment(k) && k.teamId !== model.siteTeamId);
  const line = kids.filter((k) => !offices.includes(k));
  return (
    <div className={css.branch}>
      {dept ? <Department p={p} {...rest} /> : <Post p={p} {...rest} />}
      {offices.length > 0 && (
        <>
          <span className={css.arrow} />
          <div className={css.panel} data-org-row>
            <div className="flex items-center gap-2 px-5 h-8 rounded-md text-white text-[14px] font-semibold" style={{ background: NAVY }}>
              <HeadOfficeIcon size={16} /> Head office departments
            </div>
            {offices.length > 1 && <span className={css.stem} />}
            <Row items={offices} {...rest} />
          </div>
        </>
      )}
      {line.length > 0 && (
        <>
          {line.length > 1 && <span className={css.stem} />}
          <Row items={line} {...rest} />
        </>
      )}
    </div>
  );
}

function Row({ items, ...rest }) {
  if (items.length === 1) return <><span className={css.arrow} /><Branch p={items[0]} {...rest} /></>;
  return (
    <div className={css.row} data-org-row>
      {items.map((p) => (
        <div key={p.id} className={css.child}><span className={css.drop} /><Branch p={p} {...rest} /></div>
      ))}
    </div>
  );
}

const cardProps = ({ p, hits, selectedId, onSelect, dnd }, { open = p.id, upright = false } = {}) => ({
  type: "button",
  onClick: () => onSelect(open),
  "aria-pressed": open === selectedId,
  "data-org-card": p.id,
  ...dnd.card(p, upright),
  className: [
    css.card, open === selectedId && open === p.id && css.selected, hits && !hits.has(p.id) && css.dim,
    dnd.over?.id === p.id && css[`${dnd.over.zone}${upright && dnd.over.zone !== "into" ? "Row" : ""}`],
  ].filter(Boolean).join(" "),
});

const names = (people, max) => (people.length > max
  ? `${people.slice(0, max).map((x) => x.name).join(", ")} +${people.length - max}` : people.map((x) => x.name).join(", "));

/** A post on the line of command: the person, then the bar with the name of the post. */
function Post(props) {
  const { p, model, projectId, words } = props;
  const card = cardProps(props);
  const look = paint(p, model.siteTeamId);
  const people = peopleIn(p, projectId);
  return (
    <button {...card} title={people.map((x) => x.name).join(", ")} className={`${card.className} flex items-center min-w-[290px] max-w-[390px] min-h-[60px] pl-2 pr-3 py-1.5 gap-3 rounded-[30px] text-left cursor-pointer`} style={{ background: look.background, color: look.color }}>
      <Avatars people={people} color={look.solid} size={48} />
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] leading-tight font-bold"><Highlight text={p.title} words={words} markClassName={FOUND} /></span>
        <span className="block text-[12.5px] leading-snug">
          {people.length ? <Highlight text={names(people, 2)} words={words} markClassName={FOUND} /> : <span className="opacity-80">Vacant</span>}
        </span>
      </span>
      <span className="self-start pt-0.5 pr-1 text-[11px] tabular-nums opacity-85">{p.number}</span>
    </button>
  );
}

function Department(props) {
  const { p, model, words } = props;
  const card = cardProps(props);
  const { Icon } = typeOf(p);
  const look = paint(p, model.siteTeamId);
  const jobs = model.children(p.id).filter((k) => !isDepartment(k));
  return (
    <div className="w-[158px]">
      <button {...card} className={`${card.className} relative w-full h-[84px] px-1.5 pt-3.5 flex flex-col items-center justify-center gap-1 rounded-lg border text-center cursor-pointer`} style={{ background: look.background, color: look.color, borderColor: look.solid }}>
        <span className="absolute left-2 top-1 text-[10px] tabular-nums opacity-85">{p.number}</span>
        <Icon size={24} strokeWidth={1.7} style={look.color === "#fff" ? undefined : { color: look.solid }} />
        <span className="text-[12.5px] leading-[1.2] font-bold"><Highlight text={p.title} words={words} markClassName={FOUND} /></span>
      </button>
      {jobs.length
        ? <Jobs items={jobs} dept={p} color={look.solid} {...props} />
        : <p className="pt-1.5 text-center text-[11px] text-[#64748b]">No designations yet</p>}
    </div>
  );
}

/** Designations under a department or under each other, on a line at the left. */
function Jobs({ items, dept, color, ...rest }) {
  const { model, projectId, words } = rest;
  return (
    <ul className={css.jobs} style={{ "--job": color }}>
      {items.map((j) => {
        const people = peopleIn(j, projectId);
        const card = cardProps({ ...rest, p: j }, { open: dept.id, upright: true });
        const below = model.children(j.id).filter((k) => !isDepartment(k));
        return (
          <li key={j.id}>
            <button {...card} title={people.map((x) => x.name).join(", ")} className={`${card.className} w-full flex items-start gap-1.5 px-1 py-1 rounded-md text-left bg-white border cursor-pointer`} style={{ borderColor: `${color}66` }}>
              <Avatars people={people} color={color} size={30} max={2} />
              <span className="min-w-0 pt-0.5 text-[11px] leading-[1.25]">
                <span className="block font-bold text-[#14213a] break-words"><Highlight text={j.title} words={words} markClassName={FOUND} /></span>
                <span className={`block break-words ${people.length ? "text-[#475569]" : "text-[#9a5a12]"}`}>
                  {people.length ? <Highlight text={names(people, 2)} words={words} markClassName={FOUND} /> : "Vacant"}
                </span>
              </span>
            </button>
            {below.length > 0 && <Jobs items={below} dept={dept} color={color} {...rest} />}
          </li>
        );
      })}
    </ul>
  );
}
