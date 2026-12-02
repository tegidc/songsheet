import type { User } from "@supabase/supabase-js";
import { setUiPrefs, useUiPrefs, type Instrument } from "../lib/prefs";
import { setJournal } from "./flag";

/**
 * Settings, as a sheet under the header (⌘,). Per-device preferences only —
 * the same store as the classic sidebar's Settings, so nothing here can save
 * a song. No theme: the journal layout is light only, like Photo Journal.
 */
export function SettingsSheet({ user, onClose, onSignOut, onSignIn }: {
  user: User | null; onClose: () => void; onSignOut: () => void; onSignIn: () => void;
}) {
  const prefs = useUiPrefs();
  const words = <T extends string>(opts: T[], on: T, set: (v: T) => void) => (
    <span className="jn-words">
      {opts.map(o => <button key={o} className={o === on ? "on" : ""} onClick={() => set(o)}>{o}</button>)}
    </span>
  );
  return (
    <>
      <div className="jn-veil" onClick={onClose} />
      <div className="jn-sheet" role="dialog" aria-label="Settings">
        <div className="t"><b>Settings</b><span className="hint">⌘,</span></div>
        <div className="line"><span className="l">play sound</span>
          {words<Instrument>(["piano", "guitar", "ambient"], prefs.instrument, v => setUiPrefs({ instrument: v }))}</div>
        <div className="line"><span className="l">fretboard sound</span>
          {words(["on", "off"], prefs.fretSound ? "on" : "off", v => setUiPrefs({ fretSound: v === "on" }))}</div>
        <div className="line"><span className="l">chord function</span>
          {words(["show", "hide"], prefs.showFunction ? "show" : "hide", v => setUiPrefs({ showFunction: v === "show" }))}
          <span className="hint">
            <span style={{ color: "var(--fn-home)" }}>●</span> home{" "}
            <span style={{ color: "var(--fn-lift)" }}>■</span> lift{" "}
            <span style={{ color: "var(--fn-pull)" }}>▲</span> pull ◆ borrowed
          </span></div>
        <div className="line"><span className="l">numerals</span>
          {words(["show", "hide"], prefs.showNumerals ? "show" : "hide", v => setUiPrefs({ showNumerals: v === "show" }))}</div>
        <div className="line"><span className="l">account</span>
          {user
            ? <><span>signed in</span><button className="jn-ghost" onClick={() => { onClose(); onSignOut(); }}>sign out</button></>
            : <button className="jn-ghost" onClick={() => { onClose(); onSignIn(); }}>sign in</button>}</div>
        <div className="line"><span className="l">layout</span>
          {words(["journal", "classic"], "journal", v => { if (v === "classic") setJournal(false); })}</div>
        <div className="btns"><button className="jn-go" onClick={onClose}>done</button></div>
      </div>
    </>
  );
}
