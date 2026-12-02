/**
 * The journal layout — Songsheet in Photo Journal's shape (Design/Songsheet
 * Journal.html) — is opt-in while it is being built: `?journal=1` switches it
 * on for this device and `?journal=0` switches it off again. The choice is
 * remembered in localStorage, never in a song, so it cannot save anything.
 *
 * Desktop only: on a narrow screen the classic layout carries on regardless.
 */
const KEY = "songsheet-journal";

function read(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const p = new URLSearchParams(window.location.search).get("journal");
    if (p === "1") localStorage.setItem(KEY, "1");
    if (p === "0") localStorage.removeItem(KEY);
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Read once, at load: switching layout is a reload, not a re-render. */
export const JOURNAL: boolean = read();

/** Wide enough for the journal layout — the same 768px line as useIsMobile. */
export const journalWide = () => typeof window !== "undefined" && window.innerWidth >= 768;

/** Leave (or enter) the journal layout: remember it and reload without the parameter. */
export function setJournal(on: boolean) {
  try { if (on) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* private mode */ }
  const url = new URL(window.location.href);
  url.searchParams.delete("journal");
  window.location.replace(url.toString());
}
