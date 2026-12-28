"use client";

import { useState } from "react";

/** Our stored files over https: an https page refuses http pictures (older files were saved so). */
export const mediaUrl = (url) =>
  (typeof url === "string" && /^http:\/\/(?!localhost|127\.0\.0\.1)/.test(url) ? url.replace("http://", "https://") : url);

// name.jpg -> name_t.jpg, the small copy the server stores beside every photo (backend cloudinary_uploader.py)
const smallUrl = (url) => (/^https?:/.test(url) ? url.replace(/\.[a-z0-9]+$/i, "_t.jpg") : url);

/**
 * A stored photo in a list or chat: loads the small copy. Photos from before small copies existed load in
 * full instead. Link it to mediaUrl(src) so that a click opens the full picture.
 */
export default function MediaImage({ src, alt = "", className = "", fallback, ...rest }) {
  const full = mediaUrl(src);
  const [state, setState] = useState({ src, tries: 0 });
  const tries = state.src === src ? state.tries : 0; // a new picture starts again
  if (!full) return null;
  if (tries > 1) return fallback ?? <span className="text-[11px] text-gray-500">Photo not available</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- file server picture
    <img
      {...rest}
      src={tries === 0 ? smallUrl(full) : full}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => setState({ src, tries: tries === 0 && smallUrl(full) === full ? 2 : tries + 1 })}
    />
  );
}
