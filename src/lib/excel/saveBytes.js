/** Hands a finished .xlsx to the browser as a download. */
export function saveBytes(bytes, file) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${String(file).replace(/\.xlsx$/i, "").replace(/[\\/:*?"<>|]+/g, "-")}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
