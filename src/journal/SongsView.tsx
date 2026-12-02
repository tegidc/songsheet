import { useState } from "react";
import { supabase } from "../lib/supabase";
import { formatRelativeTime } from "../format";
import type { ProjectStatus, Song, Tab } from "../types";
import { barSlots, songCode, songState, songTitle, type SongRow } from "./data";

/**
 * Songs, as Photo Journal's Archive: one line a song — the day it was
 * started, its title, its sections, one word for where it stands — grouped by
 * year. Red only where a word asks for something (`lyrics?`, `chords?`). The
 * (i) opens the row: the sections as cells, the facts, and the four ways in.
 */
type Filter = "all" | "working" | "finished" | "archived";
const FILTER_WORD: Record<Filter, string> = { all: "all", working: "writing", finished: "done", archived: "archived" };

export function SongsView({ rows, loading, signedIn, currentId, onOpen, onNew, onSignIn, onStatusChanged, demoSong }: {
  rows: SongRow[]; loading: boolean; signedIn: boolean; currentId: string | null;
  onOpen: (r: SongRow, tab?: Tab) => void; onNew: () => void; onSignIn: () => void;
  onStatusChanged: () => void;
  /** Signed out there is no list — the song on screen stands in for it. */
  demoSong: Song | null;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(currentId);

  const list: SongRow[] = signedIn ? rows : demoSong ? [{
    id: "local", name: demoSong.title, status: "working", updated_at: new Date().toISOString(),
    created_at: new Date().toISOString(), data: demoSong,
  }] : [];
  const statusOf = (r: SongRow): ProjectStatus => r.status ?? "working";
  const count = (f: Filter) => f === "all" ? list.length : list.filter(r => statusOf(r) === f).length;
  const shown = list
    .filter(r => filter === "all" || statusOf(r) === filter)
    .sort((a, b) => songCode(b).localeCompare(songCode(a)));

  const setStatus = async (id: string, next: ProjectStatus) => {
    await supabase.from("projects").update({ status: next }).eq("id", id);
    onStatusChanged();
  };

  let year = "";
  return (
    <>
      <div className="jn-sub">
        {(["all", "working", "finished", "archived"] as Filter[]).map(f => (
          <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>
            {FILTER_WORD[f]}<span className="n">{count(f)}</span>
          </button>
        ))}
        <span className="jn-icons">
          <button className="jn-ib" title="New song" aria-label="New song" onClick={onNew}>
            <svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10" /></svg>
          </button>
        </span>
      </div>
      <div className="jn-list">
        {!signedIn && (
          <p className="jn-empty" style={{ marginTop: 18 }}>
            Songs are kept when you're signed in. <button className="jn-link" onClick={onSignIn}>sign in</button>
          </p>
        )}
        {signedIn && loading && !rows.length && <p className="jn-empty" style={{ marginTop: 18 }}>reading songs…</p>}
        {shown.map(r => {
          const code = songCode(r);
          const y = code ? `20${code.slice(0, 2)}` : "—";
          const head = y !== year ? <div className="jn-yr">{(year = y)}</div> : null;
          const st = songState(r.status, r.data);
          const isOpen = open === r.id;
          const secs = r.data?.sections ?? [];
          const s = r.data;
          return (
            <div key={r.id}>
              {head}
              <div className={`jn-row ${isOpen ? "open" : ""} ${r.id === currentId ? "cur" : ""}`} onClick={() => onOpen(r)}>
                <span className="d">{code}</span>
                <span className="t">{songTitle(r)}</span>
                <span className="c">{secs.length}</span>
                <span className={`s ${st.todo ? "" : "muted"}`}>{st.word}{st.todo && <span className="red">?</span>}</span>
                <button className={`jn-ii ${isOpen ? "on" : ""}`} aria-label="Details" aria-expanded={isOpen}
                  onClick={e => { e.stopPropagation(); setOpen(isOpen ? null : r.id); }}>i</button>
              </div>
              {isOpen && (
                <div className="jn-opened">
                  <div className="secs">
                    {secs.map(sec => {
                      const n = Math.max(1, barSlots(sec).length);
                      return <i key={sec.id} className={barSlots(sec).some(b => b.trim()) ? "" : "e"} style={{ width: n * 7 }} title={sec.label} />;
                    })}
                  </div>
                  <div className="btnrow muted">
                    {[s.key, s.tempo && `${s.tempo} bpm`, s.timeSignature, `${secs.length} sections`, `edited ${formatRelativeTime(r.updated_at)}`].filter(Boolean).join(" · ")}
                  </div>
                  <div className="btnrow">
                    {(["notes", "lyrics", "chords", "final"] as Tab[]).map(t => (
                      <button key={t} className="b" onClick={() => onOpen(r, t)}>{t === "notes" ? "create" : t}</button>
                    ))}
                    {signedIn && (
                      <span className="jn-words" style={{ marginLeft: "auto" }}>
                        {(["working", "finished", "archived"] as ProjectStatus[]).map(x => (
                          <button key={x} className={statusOf(r) === x ? "on" : ""} onClick={() => setStatus(r.id, x)}>{FILTER_WORD[x]}</button>
                        ))}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {signedIn && !loading && !shown.length && <p className="jn-empty" style={{ marginTop: 18 }}>Nothing here.</p>}
      </div>
    </>
  );
}
