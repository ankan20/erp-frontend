"use client";

import AuthImage from "@/components/common/AuthImage";
import { userFileUrl } from "@/lib/userFiles";

/** The person in the circle: their photo, else a plain figure in the department's colour. Grey = vacant. */
export function Avatar({ person, color, size }) {
  const figure = (
    <svg viewBox="0 0 84 84" className="w-full h-full" aria-hidden="true">
      <rect width="84" height="84" fill={person ? "#dcebf5" : "#e3e8ec"} />
      <path d="M10 84V72c0-15 14-23 32-23s32 8 32 23v12z" fill={person ? color : "#b4bec6"} />
      <path d="M35 42h14v9a7 7 0 0 1-14 0z" fill={person ? "#f4f7f9" : "#cdd5db"} />
      <circle cx="42" cy="29" r="15" fill={person ? "#ffffff" : "#cdd5db"} />
    </svg>
  );
  return (
    <span className="block shrink-0 rounded-full overflow-hidden bg-white border-2 border-white shadow-[0_1px_3px_rgb(11_42_99/0.35)]" style={{ width: size, height: size }}>
      {person?.photo
        ? <AuthImage src={userFileUrl(person.userId, "profile", person.photo)} alt="" className="w-full h-full object-cover" fallback={figure} />
        : figure}
    </span>
  );
}

/** Up to three people side by side, or one grey figure. */
export function Avatars({ people, color, size, max = 3 }) {
  if (!people.length) return <Avatar color={color} size={size} />;
  return (
    <span className="flex shrink-0">
      {people.slice(0, max).map((x, i) => (
        <span key={x.userId} style={i ? { marginLeft: -size * 0.45 } : undefined}><Avatar person={x} color={color} size={size} /></span>
      ))}
    </span>
  );
}
