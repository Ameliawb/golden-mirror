// Saving files. Inside Claude the page asks Claude's downloads capability.
// On your own site it offers the phone's share sheet (so you can send it
// straight to Instagram), and otherwise a normal download.

let claudeDownloads = null;
(async () => {
  try { claudeDownloads = await window.claude?.use?.('downloads'); } catch { claudeDownloads = null; }
})();

export async function saveFile(filename, blob) {
  if (claudeDownloads) {
    try { await claudeDownloads.save({ filename, data: blob }); return 'Saved. Post it from your camera roll.'; }
    catch (e) {
      const code = e && e.code;
      if (code === 'declined') return 'Not saved.';
      if (code === 'rate_limited') return 'A save is already waiting.';
      if (code === 'host_unavailable') return 'This app cannot save files; open the page in a browser.';
      return 'Could not save here.';
    }
  }
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'Shared.'; }
    catch (e) { if (e.name === 'AbortError') return ''; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return 'Downloaded.';
}
