// The browser reads an attached file again when the form is sent. If it was saved again, moved or
// locked after it was picked (Excel does this), the browser stops the request itself and only says
// "Failed to fetch": nothing reaches the server.

const MAX_UPLOAD_MB = 50; // Nginx refuses more (client_max_body_size), in a way the browser cannot read

/** A copy of the picked file held in memory, so later changes on the disk do not matter. */
export async function holdInMemory(file) {
  return new File([await file.arrayBuffer()], file.name, { type: file.type, lastModified: file.lastModified });
}

/** Why a request got no answer at all, in words for the user. `data` is what was being sent, if anything. */
export async function noAnswerMessage(method, data) {
  const files = data instanceof FormData ? [...data.values()].filter((v) => v instanceof File) : [];
  for (const file of files) {
    try {
      await file.slice(0, 1).arrayBuffer();
    } catch {
      return `"${file.name}" was changed, moved or locked after you attached it. Close it, attach it again and save.`;
    }
  }
  const mb = files.reduce((sum, f) => sum + f.size, 0) / (1024 * 1024);
  if (mb >= MAX_UPLOAD_MB) return `The attachment is too large (${mb.toFixed(0)} MB). The limit is ${MAX_UPLOAD_MB} MB.`;
  return "The server did not answer. Check your internet connection and try again."
    // submit, approve and delete send no data, but may have gone through as well
    + (method !== "GET" ? " Look in the list first: it may already be saved." : "");
}
