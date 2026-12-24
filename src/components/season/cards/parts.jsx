// A card picture is 480 × 520 units. Everything that moves is its own small <svg> or <div>, so the
// graphics chip moves it and the rest of the picture is never drawn again (that is what makes old phones stutter).
const pc = (n, of) => `${(n / of) * 100}%`;

/** One piece, drawn in the picture's own units; `box` = [x, y, width, height] is the part it covers. */
export const Bit = ({ box: [x, y, w, h] = [0, 0, 480, 520], className, style, children }) => (
  <svg viewBox={`${x} ${y} ${w} ${h}`} className={className} overflow="visible" style={{ position: "absolute", left: pc(x, 480), top: pc(y, 520), width: pc(w, 480), height: pc(h, 520), ...style }}>{children}</svg>
);
/** Pieces that move together. */
export const Group = ({ className, children }) => <div className={`wc-group ${className}`}>{children}</div>;
