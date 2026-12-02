import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import "./journal.css";
import { useOWCloudVersion } from "../lib/owCloud";
import { StandaloneOWWindow } from "../components/ow/StandaloneOWWindow";
import { TIMER_OPTS } from "../data/constants";
import type { ActiveGrid } from "../components/chords/ChordRowGrid";
import type { AnalysisProps } from "../components/chords/SelectorTools";
import type { ChordRow, ChordSuggestionSets } from "../lib/theory/chords";
import type { OWEntry, Section, SectionType, Song, StandaloneOW, Tab, Tuning } from "../types";
import { useSongRows, useWroteToday, type SongRow } from "./data";
import { SettingsSheet } from "./SettingsSheet";
import { SongsView } from "./SongsView";
import { DiaryView } from "./DiaryView";
import { SongView } from "./SongView";

/**
 * Songsheet in Photo Journal's shape (Design/Songsheet Journal.html): a
 * running header — SONGSHEET · SONGS · JOURNAL · SONG — over one of three
 * views, and a bottom line carrying the save state and `write`.
 *
 * Everything the song does still lives in App.tsx — its state, autosave and
 * every edit. This is another way of laying the same thing out, so it takes
 * App's handlers as props and holds only where you are looking.
 */
export interface JournalAppProps {
  song: Song;
  user: User | null;
  currentProjectId: string | null;
  prefix: string | null;
  autoSaveState: "idle" | "saving" | "saved" | "error";
  tab: Tab;
  switchTab: (t: Tab) => void;
  updateSong: (p: Partial<Song>) => void;
  updateSection: (id: string, p: Partial<Section>) => void;
  addSection: (t: SectionType) => void;
  dupSection: (id: string) => void;
  delSection: (id: string) => void;
  moveSection: (id: string, dir: -1 | 1) => void;
  toggleNaming: (t: SectionType) => void;
  splitSection: (id: string, parts: Array<{ type: SectionType; label: string; lyrics: string }>) => void;
  loadProject: (id: string, song: Song, name: string, createdAt?: string | null) => void;
  newSong: () => void;
  signOut: () => void;
  openAuth: () => void;
  // Chords
  analysisProps: AnalysisProps;
  pickerSuggestions: ChordSuggestionSets;
  chordRow: ChordRow;
  cycleRow: () => void;
  activeKey: { key: string; mode: "major" | "minor" } | null;
  activeKeyName: string;
  nashville: boolean;
  setNashville: (v: boolean) => void;
  sameFirst: boolean;
  activeGridRef: React.MutableRefObject<ActiveGrid | null>;
  addFretboardChord: (name: string, frets: (number | null)[], tuning: Tuning) => void;
  removeFretboardChord: (name: string) => void;
  chordsClipboard: string[] | null;
  setChordsClipboard: (b: string[] | null) => void;
  // Lyrics
  lyricSelection: { word: string; seq: number } | null;
  selectWord: (w: string) => void;
  handleObjectWrite: (w: string) => void;
  // Final
  charWidth: number;
  onFinalUpdate: (sectionId: string, patch: Partial<Section>) => void;
  // Writing
  openOW: (entry: OWEntry) => void;
  newObjectWriting: () => void;
  deleteOWEntry: (id: string) => void;
  openOWPicker: () => void;
  showGlobalOW: boolean;
  setShowGlobalOW: (v: boolean) => void;
  createSongFromOW: (seedWord: string, body: string) => void;
  importOW: (seedWord: string | null, body: string, sourceId: string) => void;
  deleteCloudOW: (id: string, alsoFromSongs: boolean) => Promise<void> | void;
  /** App's own windows and dialogs (the in-song writing window, sign in, confirms). */
  modals: ReactNode;
}

export type View = "songs" | "journal" | "song";

export function JournalApp(p: JournalAppProps) {
  const signedIn = !!p.user;
  const [view, setView] = useState<View>("song");
  const [settings, setSettings] = useState(false);
  const [owEntry, setOwEntry] = useState<StandaloneOW | null>(null);
  const cloud = useOWCloudVersion();

  // The list re-reads when you come back to it, and when the open song changes
  const [listTick, setListTick] = useState(0);
  useEffect(() => { setListTick(t => t + 1); }, [view, p.currentProjectId]);
  const { rows, loading } = useSongRows(signedIn, listTick);
  const wroteToday = useWroteToday(signedIn, `${cloud}:${p.showGlobalOW}:${!!owEntry}`);

  // ⌘, — settings, as in a Mac app. Escape puts a sheet away.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ",") { e.preventDefault(); setSettings(s => !s); }
      else if (e.key === "Escape" && settings) setSettings(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settings]);

  const openSong = async (row: SongRow, tab?: Tab) => {
    // "local" is the unsaved song on screen, standing in for the list when signed out
    if (row.id !== "local" && row.id !== p.currentProjectId) p.loadProject(row.id, row.data, row.name, row.created_at);
    if (tab) p.switchTab(tab);
    setView("song");
  };

  // Songs in the order they were started, newest first — ‹ › on a song walks this
  const ordered = useMemo(() => [...rows].sort((a, b) =>
    (b.created_at ?? b.updated_at).localeCompare(a.created_at ?? a.updated_at)), [rows]);

  const write = () => p.setShowGlobalOW(true);

  return (
    <div className="jn">
      <header className="jn-hdr">
        <span>Songsheet</span>
        <nav className="tabs">
          {(["songs", "journal", "song"] as View[]).map(v => (
            <button key={v} className={view === v ? "on" : ""} onClick={() => setView(v)}>{v}</button>
          ))}
        </nav>
        <span className="lib">Song Book</span>
      </header>

      <div className="jn-body">
        {view === "songs" && (
          <SongsView rows={rows} loading={loading} signedIn={signedIn} currentId={p.currentProjectId}
            onOpen={openSong} onNew={() => { p.newSong(); p.switchTab("notes"); setView("song"); }}
            onSignIn={p.openAuth} onStatusChanged={() => setListTick(t => t + 1)} demoSong={signedIn ? null : p.song} />
        )}
        {view === "journal" && (
          <DiaryView signedIn={signedIn} rows={rows} refresh={`${cloud}:${p.showGlobalOW}:${!!owEntry}`}
            onOpenWriting={setOwEntry} onOpenSong={r => openSong(r)} onWrite={write} />
        )}
        {view === "song" && <SongView {...p} ordered={ordered} onOpen={openSong} />}
      </div>

      <footer className="jn-status">
        <span className="lead">
          {!signedIn && <button className="jn-link" onClick={p.openAuth}>sign in to save</button>}
          {p.autoSaveState === "saving" && <span>saving…</span>}
          {p.autoSaveState === "saved" && <span>saved</span>}
          {p.autoSaveState === "error" && <span className="red">save failed</span>}
        </span>
        {signedIn && (
          <button className="box" onClick={write} title={wroteToday ? "Object writing" : "Today's object writing isn't done yet"}>
            write{wroteToday === false && <> <span className="red">1</span></>}
          </button>
        )}
        <button className="jn-ghost" onClick={() => setSettings(true)} title="Settings (⌘,)">settings</button>
      </footer>

      {settings && <SettingsSheet user={p.user} onClose={() => setSettings(false)} onSignOut={p.signOut} onSignIn={p.openAuth} />}

      {owEntry && (
        <StandaloneOWWindow key={owEntry.id} entry={owEntry} timerStart={null}
          onClose={() => setOwEntry(null)}
          onCreateSong={(seed, body) => { setOwEntry(null); p.createSongFromOW(seed, body); setView("song"); }}
          onAddToSong={(seed, body, id) => { p.importOW(seed, body, id); setOwEntry(null); p.switchTab("notes"); setView("song"); }}
          onDelete={async (id, also) => { setOwEntry(null); await p.deleteCloudOW(id, also); }} />
      )}
      {p.showGlobalOW && <StandaloneOWWindow timerStart={TIMER_OPTS[3]} onClose={() => p.setShowGlobalOW(false)} />}
      {p.modals}
    </div>
  );
}
