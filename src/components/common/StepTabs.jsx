"use client";

// Tabs on one stepped line (styles: .step-tabs / .step-tab in globals.css): the line runs over one tab
// and under the next, and the open tab is highlighted. Hand-made tab rows use the same two classes.

export default function StepTabs({ tabs, value, onChange, label = "Views", className = "" }) {
  const active = tabs.findIndex((t) => t.value === value);
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (Math.max(active, 0) + step + tabs.length) % tabs.length;
    onChange(tabs[next].value);
    e.currentTarget.querySelectorAll("[role=tab]")[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className={`step-tabs overflow-x-auto ${className}`}>
      {tabs.map((t, i) => (
        <button key={t.value} type="button" role="tab" aria-selected={i === active}
          tabIndex={i === active || (active < 0 && i === 0) ? 0 : -1} onClick={() => onChange(t.value)} className="step-tab">
          {t.label}
          {!!t.count && <span className="step-count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
