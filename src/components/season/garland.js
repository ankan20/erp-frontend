// The string under the navbar, as a small repeating picture in the colours of the day.
const SHAPES = {
  flag: (x, y, c) => `<path d='M${x - 7} ${y}h14l-7 11z' fill='${c}'/>`,
  bulb: (x, y, c) => `<circle cx='${x}' cy='${y + 6}' r='7' fill='${c}' opacity='.2'/><circle cx='${x}' cy='${y + 6}' r='5' fill='${c}' opacity='.3'/><path d='M${x - 1.8} ${y - 1.5}h3.6v3h-3.6z' fill='#3a4152'/><ellipse cx='${x}' cy='${y + 5.5}' rx='3.2' ry='4.4' fill='${c}'/>`,
  heart: (x, y, c) => `<path d='M${x} ${y + 11}q-7-5-6-9 3-4 6 0 3-4 6 0 1 4-6 9z' fill='${c}'/>`,
  leaf: (x, y, c) => `<path d='M${x} ${y}q8 5 0 12-8-7 0-12z' fill='${c}'/>`,
  star: (x, y, c) => `<path d='M${x} ${y}l1.7 3.6 4 .5-3 2.7.8 4L${x} ${y + 8.8}l-3.5 2 .8-4-3-2.7 4-.5z' fill='${c}'/>`,
  dot: (x, y, c) => `<circle cx='${x}' cy='${y + 4}' r='4' fill='${c}'/>`,
  kite: (x, y, c) => `<path d='M${x} ${y}l5 5-5 7-5-7z' fill='${c}'/>`,
  stripe: (x, y, c) => `<path d='M${x - 8} ${y}h12l4 8h-12z' fill='${c}'/>`,
  bat: (x, y, c) => `<path d='M${x} ${y + 3}l-1-2-1 2q-4-3-8-1 3 2 2 5 4-2 5 1 1-1 3 2 2-3 3-2 1-3 5-1-1-3 2-5-4-2-8 1l-1-2z' fill='${c}'/>`,
};

export function garland({ garland: shape, colors, ground }) {
  const n = colors.length * 2;
  const step = 30;
  const w = n * step;
  let line = "M0 2";
  let items = "";
  for (let i = 0; i < n; i++) {
    const x = i * step + step / 2;
    line += `Q${x} 7 ${(i + 1) * step} 2`;
    const shine = shape === "flag" || shape === "stripe" ? `<path d='M${x - 5} 5.5h3l1 5z' fill='#fff' opacity='.4'/>` : `<ellipse cx='${x - 1.4}' cy='8' rx='1.1' ry='1.7' fill='#fff' opacity='.7'/>`;
    items += SHAPES[shape](x, 4.5, colors[i % colors.length]) + shine;
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='18'><path d='${line}' transform='translate(0 1.6)' fill='none' stroke='#000' stroke-opacity='.18' stroke-width='2'/><g stroke='${ground}' stroke-opacity='.45' stroke-width='.7'>${items}</g><path d='${line}' fill='none' stroke='${ground}' stroke-width='1.2'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
