import { Lin, Rad } from "./parts";
/** A sheet with somebody in it. */
export default function Ghost() {
  return (
    <svg viewBox="0 0 200 240" overflow="visible">
      <defs><Lin id="gh-b" stops={[[0, "#ffffff"], [0.5, "#dfe6ff", 0.94], [1, "#9aa6e0", 0]]} /><Rad id="gh-l" cx={0.35} cy={0.2} stops={[[0, "#fff", 0.95], [1, "#fff", 0]]} /><Rad id="gh-e" cx={0.5} cy={0.6} stops={[[0, "#ff7a1a"], [0.35, "#43104a"], [1, "#08030f"]]} /></defs>
      <path d="M100 6c44 0 62 34 62 76 14-4 30-16 34-30 10 26-8 52-32 58 2 50 6 82 24 118-20-10-30-2-40 8-10-14-22-14-32 2-10-16-24-16-34 2-10-16-24-14-34 0-6-14-18-18-36-8 18-38 24-72 24-122C14 104-2 80 6 52c6 16 18 26 32 30 0-42 18-76 62-76z" fill="url(#gh-b)" /><path d="M100 6c44 0 62 34 62 76 14-4 30-16 34-30 10 26-8 52-32 58 2 50 6 82 24 118-20-10-30-2-40 8-10-14-22-14-32 2" fill="none" stroke="#fff" strokeWidth="2.5" opacity=".7" />
      <ellipse cx="78" cy="60" rx="50" ry="50" fill="url(#gh-l)" /><path d="M66 130q-6 50-16 84M100 138q0 48-2 86M134 130q4 48 14 82" stroke="#8793d6" strokeWidth="5" opacity=".35" fill="none" strokeLinecap="round" />
      <path d="M62 66q12-14 24 0 6 20-8 28-16-4-16-28zM114 66q12-14 24 0 0 24-16 28-14-8-8-28z" fill="url(#gh-e)" /><circle cx="76" cy="78" r="4" fill="#fff6c9" /><circle cx="126" cy="78" r="4" fill="#fff6c9" /><path d="M76 112q24-16 48 0 4 34-24 40-28-6-24-40z" fill="url(#gh-e)" /><path d="M82 111l6 9 7-11 6 10 7-10 6 9 5-8" fill="none" stroke="#f4f6ff" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}
