import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { isEditorialBar } from "../data/constants";
import { parseProjectPrefix, prefixFromDate } from "../format";
import type { ProjectStatus, Section, Song, StandaloneOW } from "../types";

/**
 * Reads for the journal layout. Every one is a SELECT: the journal shows what
 * the classic layout already stores (projects, standalone_ow) and adds no
 * table, column or write of its own.
 */

export interface SongRow {
  id: string; name: string; status: ProjectStatus | null;
  updated_at: string; created_at: string | null; data: Song;
}

/** Every song with its content — the list needs sections to say where each one stands. */
export function useSongRows(signedIn: boolean, refresh: unknown): { rows: SongRow[]; loading: boolean } {
  const [rows, setRows] = useState<SongRow[]>([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!signedIn) { setRows([]); return; }
    let cancelled = false;
    setLoading(true);
    supabase.from("projects").select("id, name, status, updated_at, created_at, data")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) console.error("Fetch songs failed:", error.message);
        setRows((data as SongRow[]) ?? []);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [signedIn, refresh]);
  return { rows, loading };
}

/** One month's object writing, oldest first. */
export function useMonthWritings(signedIn: boolean, year: number, month: number, refresh: unknown): StandaloneOW[] {
  const [rows, setRows] = useState<StandaloneOW[]>([]);
  useEffect(() => {
    if (!signedIn) { setRows([]); return; }
    let cancelled = false;
    const from = new Date(year, month, 1), to = new Date(year, month + 1, 1);
    supabase.from("standalone_ow").select("id, seed_word, body, written_at, origin_song_id")
      .gte("written_at", from.toISOString()).lt("written_at", to.toISOString())
      .order("written_at", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) console.error("Fetch writings failed:", error.message);
        setRows((data as StandaloneOW[]) ?? []);
      });
    return () => { cancelled = true; };
  }, [signedIn, year, month, refresh]);
  return rows;
}

/** Whether anything has been written today — the bottom line's `write 1`. */
export function useWroteToday(signedIn: boolean, refresh: unknown): boolean | null {
  const [wrote, setWrote] = useState<boolean | null>(null);
  useEffect(() => {
    if (!signedIn) { setWrote(null); return; }
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    void supabase.from("standalone_ow").select("id", { count: "exact", head: true })
      .gte("written_at", midnight.toISOString())
      .then(({ count, error }) => { if (!error) setWrote(!!count); });
  }, [signedIn, refresh]);
  return wrote;
}

// ── Reading a song ─────────────────────────────────────────────────────────

export const realBars = (s: Section) => (s.chordBars ?? []).filter(b => b.trim() && !isEditorialBar(b));
export const barSlots = (s: Section) => (s.chordBars ?? []).filter(b => !isEditorialBar(b));
const WORDED = new Set(["verse", "pre-chorus", "chorus", "bridge", "hook"]);
/** A section that ought to have words and has none. */
export const lyricsMissing = (s: Section) => WORDED.has(s.type) && !(s.lyrics ?? "").trim();
/** A section with no chords, or with empty bars among them. */
export const chordsMissing = (s: Section) => {
  const slots = barSlots(s);
  return !slots.length || slots.some(b => !b.trim());
};

/** One word for where a song stands, red when it asks for something. */
export function songState(status: ProjectStatus | null, song: Song): { word: string; todo: boolean } {
  if (status === "finished") return { word: "done", todo: false };
  if (status === "archived") return { word: "archived", todo: false };
  const secs = song.sections ?? [];
  if (!secs.some(s => realBars(s).length || (s.lyrics ?? "").trim())) return { word: "new", todo: false };
  if (secs.some(lyricsMissing)) return { word: "lyrics", todo: true };
  if (secs.some(chordsMissing)) return { word: "chords", todo: true };
  return { word: "writing", todo: false };
}

/** YYMMDD — the day the song was started. */
export const songCode = (r: { name: string; created_at: string | null }) =>
  parseProjectPrefix(r.name) || (r.created_at ? prefixFromDate(r.created_at) : "");

export const songTitle = (r: { name: string; data: Song }) =>
  (r.data?.title ?? "").trim() || r.name.replace(/^\d{6}\s*/, "") || "Untitled";

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const wordCount = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MO = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
export const dayLabel = (d: Date) => `${WD[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()]} ${d.getFullYear()}`;
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** YYMMDD for a timestamp, empty when it doesn't parse. */
export const prefixFromDateSafe = (iso: string) => prefixFromDate(iso);
