// Detailed drawings are made of a few flat layers: a layer that does not move costs nothing after it is drawn once,
// so the detail is the same on every device and only whole layers are ever moved.

/** Stacked drawings with one coordinate system. */
export const Figure = ({ box, className = "", children }) => {
  const [, , w, h] = box.split(" ").map(Number);
  return <div className={`fg ${className}`} style={{ aspectRatio: `${w} / ${h}` }}>{children}</div>;
};
export const Layer = ({ box, className = "", origin, style, children }) => (
  <svg viewBox={box} overflow="visible" className={`fg-layer ${className}`} style={origin ? { transformOrigin: origin, ...style } : style}>{children}</svg>
);
/** gradient helpers: stops = [[offset, colour, opacity?], …] */
export const Lin = ({ id, x1 = 0, y1 = 0, x2 = 0, y2 = 1, stops, ...rest }) => (
  <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2} {...rest}>{stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}</linearGradient>
);
export const Rad = ({ id, cx = 0.36, cy = 0.3, r = 0.8, stops, ...rest }) => (
  <radialGradient id={id} cx={cx} cy={cy} r={r} {...rest}>{stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}</radialGradient>
);
/** steady pseudo-random numbers, the same on every device */
export const seeded = (n) => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
