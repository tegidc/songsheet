import { useEffect, useMemo, useState } from "react";
import { devDemo } from "../dev/demo";
import { owLabel } from "../lib/text/owLabel";
import type { StandaloneOW } from "../types";
import { MONTHS, dayLabel, prefixFromDateSafe, sameDay, songTitle, useMonthWritings, wordCount, type SongRow } from "./data";

/**
 * The Journal tab, as Photo Journal's: a month line — an ink dot for a day's
 * object writing, grey for a day a song was started or last worked on — and
 * under it the chosen day. The day's writing stands where the photo would; the
 * songs touched that day are the cells beneath it.
 *
 * Read only. A writing opens in its own window, where it can be edited.
 */
type Scale = "month" | "entries";

const DEMO_TEXT = [
  ["Kettle", "The kettle clicks off before it boils, the way it has since the spring. Steam across the glass and the garden goes soft behind it, the shed, the line with nothing on it.\n\nYour coat is still on the hook. I move it to get to mine and put it back exactly, the sleeve over the collar, like a hand on a shoulder."],
  ["Station", "Platform two at ten past six, nobody on it but a man with a bicycle and a paper he isn't reading."],
  ["Radio", "Sunday on the radio, the hymn half-heard through the wall, somebody's choir a long way off."],
] as const;

function demoWritings(year: number, month: number): StandaloneOW[] {
  if (!devDemo()) return [];
  const now = new Date();
  const thisMonth = year === now.getFullYear() && month === now.getMonth();
  const last = thisMonth ? now.getDate() - 1 : 28;
  return [3, 9, 12, 16, 19, 23, last].filter(d => d >= 1 && d <= last).map((d, i) => ({
    id: `demo-${d}`, seed_word: DEMO_TEXT[i % 3][0], body: DEMO_TEXT[i % 3][1],
    written_at: new Date(year, month, d, 8, 40).toISOString(), origin_song_id: null,
  }));
}

export function DiaryView({ signedIn, rows, refresh, onOpenWriting, onOpenSong, onWrite }: {
  signedIn: boolean; rows: SongRow[]; refresh: unknown;
  onOpenWriting: (w: StandaloneOW) => void; onOpenSong: (r: SongRow) => void; onWrite: () => void;
}) {
  const today = new Date();
  const [scale, setScale] = useState<Scale>("month");
  const [ym, setYm] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const live = useMonthWritings(signedIn, ym.y, ym.m, refresh);
  const writings = signedIn ? live : demoWritings(ym.y, ym.m);
  const days = new Date(ym.y, ym.m + 1, 0).getDate();
  const at = (d: number) => new Date(ym.y, ym.m, d);

  const writtenOn = (d: number) => writings.filter(w => sameDay(new Date(w.written_at), at(d)));
  const songsOn = (d: number) => {
    const day = at(d);
    const fromWriting = new Set(writtenOn(d).map(w => w.origin_song_id).filter(Boolean));
    return rows.filter(r => sameDay(new Date(r.updated_at), day) || (r.created_at && sameDay(new Date(r.created_at), day)) || fromWriting.has(r.id));
  };

  // Open on today in this month, else the last day anything happened
  const lastActive = useMemo(() => {
    for (let d = days; d >= 1; d--) if (writtenOn(d).length || songsOn(d).length) return d;
    return 1;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writings, rows, ym.y, ym.m]);
  const isThisMonth = ym.y === today.getFullYear() && ym.m === today.getMonth();
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => { setDay(null); }, [ym.y, ym.m]);
  const cur = day ?? (isThisMonth ? today.getDate() : lastActive);

  const step = (dir: -1 | 1) => setYm(({ y, m }) => {
    const n = new Date(y, m + dir, 1); return { y: n.getFullYear(), m: n.getMonth() };
  });
  const atEnd = isThisMonth;

  const sub = (
    <div className="jn-sub">
      {(["month", "entries"] as Scale[]).map(s => <button key={s} className={scale === s ? "on" : ""} onClick={() => setScale(s)}>{s}</button>)}
      <span className="jn-icons">
        <button className="jn-ib" title="Write" aria-label="Write" onClick={onWrite}>
          <svg viewBox="0 0 16 16"><path d="M3 2.5h7l3 3V13.5H3z" /><path d="M5.5 7h5M5.5 9.5h5" /></svg>
        </button>
      </span>
    </div>
  );
  const heading = (
    <div className="jn-heading">
      <button className="arr" onClick={() => step(-1)} aria-label="Previous month">‹</button>
      <span className="title">{MONTHS[ym.m]} {ym.y}</span>
      <button className="arr" onClick={() => step(1)} disabled={atEnd} aria-label="Next month">›</button>
    </div>
  );

  if (scale === "entries") {
    const list = [...writings].reverse();
    return (
      <>
        {sub}
        <div className="jn-page">
          {heading}
          <div style={{ borderTop: "1px solid var(--ink)" }}>
            {!list.length && <p className="jn-empty" style={{ marginTop: 14 }}>No writing this month.</p>}
            {list.map(w => {
              const song = rows.find(r => r.id === w.origin_song_id);
              return (
                <div key={w.id} className="jn-erow" onClick={() => onOpenWriting(w)}>
                  <span className="d">{prefixFromDateSafe(w.written_at)}</span>
                  <span className="p">{w.seed_word?.trim() || owLabel(null, w.body) || "—"}</span>
                  <span className="x">{w.body}</span>
                  <span className="u">{song ? songTitle(song) : "—"}</span>
                </div>
              );
            })}
          </div>
        </div>
      </>
    );
  }

  const ws = writtenOn(cur);
  const ss = songsOn(cur);
  const words = ws.reduce((a, w) => a + wordCount(w.body), 0);
  return (
    <>
      {sub}
      <div className="jn-page">
        {heading}
        <div className="jn-line" style={{ gridTemplateColumns: "repeat(31, minmax(0, 1fr))" }}>
          {Array.from({ length: 31 }, (_, i) => {
            const d = i + 1;
            if (d > days) return <div key={d} />;
            const w = writtenOn(d).length > 0, s = songsOn(d).length > 0;
            const future = isThisMonth && d > today.getDate();
            return (
              <div key={d} className={`jn-dl ${w || s ? "has" : ""} ${d === cur ? "cur" : ""} ${future ? "future" : ""}`}
                onClick={() => !future && setDay(d)}>
                <span className="wd">{"SMTWTFS"[at(d).getDay()]}</span>
                <span className="n">{d}</span>
                {w && <i className="dot w" />}
                {s && <i className="dot" />}
              </div>
            );
          })}
        </div>

        <div className="jn-block">
          <div className="jn-left">
            {ws.length ? (
              <div className="jn-paper">
                {ws.map(w => (
                  <div key={w.id} className="entry" onClick={() => onOpenWriting(w)} title="Open this writing">
                    <div className="prompt">{w.seed_word?.trim() || owLabel(null, w.body) || "Object writing"}</div>
                    <div className="when">{new Date(w.written_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {wordCount(w.body)} words</div>
                    {w.body.split(/\n\s*\n/).map((para, i) => <p key={i}>{para}</p>)}
                  </div>
                ))}
              </div>
            ) : (
              <div className="jn-paper none">
                {isThisMonth && cur === today.getDate()
                  ? <button className="jn-link" onClick={onWrite}>write today's</button>
                  : "no writing this day"}
              </div>
            )}
            {ss.length > 0 && (
              <div className="jn-cells">
                {ss.map(r => <i key={r.id} className="d" title={songTitle(r)} onClick={() => onOpenSong(r)} />)}
              </div>
            )}
          </div>

          <div className="jn-side">
            <div className="jn-kv"><span>writing</span><span className="v">{ws.length || "—"}</span></div>
            <div className="jn-kv"><span>words</span><span className="v">{words || "—"}</span></div>
            <div className="jn-kv"><span>songs</span>
              <span style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
                {ss.length ? ss.map(r => <a key={r.id} onClick={() => onOpenSong(r)}>{songTitle(r)}</a>) : "—"}
              </span>
            </div>
            <div className="jn-spacer" />
            <div className="jn-date">{dayLabel(at(cur))}</div>
            <div className="jn-album"><span>{ws[0]?.seed_word?.trim() || (ws.length ? owLabel(null, ws[0].body) : "Nothing written")}</span></div>
          </div>
        </div>
      </div>
    </>
  );
}
