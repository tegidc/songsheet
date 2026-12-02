import { useEffect, useState } from "react";
import { ChordRowGrid } from "../components/chords/ChordRowGrid";
import { FretboardIdentifier } from "../components/chords/FretboardIdentifier";
import { KeyTools, PanelTools } from "../components/chords/SelectorTools";
import { ChordSelectorPanel } from "../components/chords/swiss";
import { NotebookSection } from "../components/create/NotebookSection";
import { ProductionSection } from "../components/create/ProductionSection";
import { StoryAndBigIdea } from "../components/create/StoryAndBigIdea";
import { VoiceNotesSection } from "../components/create/VoiceNotesSection";
import { FinalSectionView } from "../components/final/FinalSectionView";
import { LyricBlock } from "../components/lyrics/LyricBlock";
import { ObjectWritingSection } from "../components/ow/ObjectWritingSection";
import { OWPillRow } from "../components/ow/OWPillRow";
import { RhymePanel } from "../components/tools/RhymePanel";
import { ThesaurusPanel } from "../components/tools/ThesaurusPanel";
import { SDEFS, isEditorialBar } from "../data/constants";
import { TSIGS } from "../data/music";
import { usePlay } from "../lib/audio/PlayContext";
import type { Section, Tab } from "../types";
import { barSlots, chordsMissing, lyricsMissing, realBars, type SongRow } from "./data";
import type { JournalAppProps } from "./JournalApp";

/**
 * The song, in the same shape as a month in the Journal. Its title stands
 * where the month would, ‹ › to the song before or after. The line across the
 * top is the song's sections instead of days — ink dot for words, grey for
 * chords, a red ring where one is missing. Under it, the chosen section's work
 * where the photo would be, the whole song's bars as the cells, and the tools
 * for that section in the side column.
 *
 * Create · lyrics · chords · final are the scale under the header, where
 * Photo Journal has month · entries.
 */
const STAGES: { t: Tab; l: string }[] = [
  { t: "notes", l: "create" }, { t: "lyrics", l: "lyrics" }, { t: "chords", l: "chords" }, { t: "final", l: "final" },
];
const TYPE_MARK: Record<string, string> = {
  intro: "I", verse: "V", "pre-chorus": "P", chorus: "C", bridge: "B", hook: "H", outro: "O", custom: "·",
};

export function SongView(p: JournalAppProps & { ordered: SongRow[]; onOpen: (r: SongRow, tab?: Tab) => void }) {
  const { song, tab } = p;
  const play = usePlay();
  const secs = song.sections;
  const [selId, setSelId] = useState<string | null>(secs[0]?.id ?? null);
  const [adding, setAdding] = useState(false);
  const sel: Section | undefined = secs.find(s => s.id === selId) ?? secs[0];
  const selIdx = sel ? secs.indexOf(sel) : -1;
  useEffect(() => { setSelId(song.sections[0]?.id ?? null); }, [p.currentProjectId]); // eslint-disable-line react-hooks/exhaustive-deps

  // A section added from the line becomes the one you're on
  const [want, setWant] = useState<number | null>(null);
  useEffect(() => {
    if (want !== null && secs.length > want) { setSelId(secs[secs.length - 1].id); setWant(null); }
  }, [secs, want]);
  const add = (t: Section["type"]) => { setWant(secs.length); p.addSection(t); setAdding(false); };

  // ‹ older · newer ›
  const at = p.ordered.findIndex(r => r.id === p.currentProjectId);
  const older = at >= 0 ? p.ordered[at + 1] : undefined;
  const newer = at > 0 ? p.ordered[at - 1] : undefined;

  const ts = (dir: 1 | -1) => {
    const i = TSIGS.indexOf(song.timeSignature);
    p.updateSong({ timeSignature: TSIGS[(i + dir + TSIGS.length) % TSIGS.length] });
  };

  // ── The section line ─────────────────────────────────────────────────────
  const line = (
    <>
      <div className="jn-line" style={{ gridTemplateColumns: `${secs.map(s => `minmax(0, ${Math.max(3, barSlots(s).length)}fr)`).join(" ")} 44px` }}>
        {secs.map(s => {
          const ly = !!(s.lyrics ?? "").trim(), ch = realBars(s).length > 0;
          const missing = lyricsMissing(s) || chordsMissing(s);
          return (
            <div key={s.id} className={`jn-dl sec has ${s.id === sel?.id ? "cur" : ""}`} onClick={() => setSelId(s.id)}
              title={`${s.label}${missing ? " — " + [lyricsMissing(s) && "no words", chordsMissing(s) && "bars to fill"].filter(Boolean).join(", ") : ""}`}>
              <span className="wd">{TYPE_MARK[s.type] ?? "·"} · {barSlots(s).length}</span>
              <span className="n">{s.shortLabel || s.label}</span>
              <span className="dots">{ly && <i className="dot w" />}{ch && <i className="dot" />}{missing && <i className="dot r" />}</span>
            </div>
          );
        })}
        <button className={`jn-dl sec add ${adding ? "cur" : ""}`} onClick={() => setAdding(a => !a)} title="Add a section" aria-expanded={adding}>+</button>
      </div>
      {adding && (
        <div className="jn-add">
          {SDEFS.map(d => <button key={d.v} onClick={() => add(d.v)}>{d.l.toLowerCase()}</button>)}
        </div>
      )}
    </>
  );

  const cells = (
    <div className="jn-cells" aria-hidden>
      {secs.map(s => (
        <span key={s.id} style={{ display: "contents" }}>
          {barSlots(s).map((b, i) => <i key={i} className={s.id === sel?.id ? "cur" : b.trim() ? "d" : ""} onClick={() => setSelId(s.id)} />)}
          <i className="gap" />
        </span>
      ))}
    </div>
  );

  // Bars counted through the song, for "BARS 9–16"
  const startBar = secs.slice(0, Math.max(0, selIdx)).reduce((a, s) => a + barSlots(s).length, 0) + 1;
  const selBars = sel ? barSlots(sel).length : 0;
  const foot = (top: string, title: string) => (
    <>
      <div className="jn-spacer" />
      <div className="jn-date">{top}</div>
      <div className="jn-album"><span>{title}</span></div>
    </>
  );
  const sectionFoot = sel ? foot(selBars ? `bars ${startBar}–${startBar + selBars - 1} · ${selBars} bars` : "no bars yet", sel.label) : null;

  const sectionOps = (s: Section, i: number) => ({
    idx: i, total: secs.length,
    onDelete: () => { const next = secs[i + 1] ?? secs[i - 1]; setSelId(next?.id ?? null); p.delSection(s.id); },
    onMove: (dir: -1 | 1) => p.moveSection(s.id, dir),
    onDuplicate: () => p.dupSection(s.id),
    onToggleNaming: () => p.toggleNaming(s.type),
    namingStyle: song.sectionNaming[s.type] ?? "number" as const,
  });

  // ── The four stages ──────────────────────────────────────────────────────
  let left: React.ReactNode = null, side: React.ReactNode = null, wide = false, showLine = true;

  if (tab === "notes") {
    showLine = false;
    const st = song.story ?? { beginning: "", middle: "", end: "" };
    left = <>
      <StoryAndBigIdea story={st} bigIdea={song.bigIdea ?? ""} isMobile={false}
        onStoryChange={ns => p.updateSong({ story: ns })} onBigIdeaChange={v => p.updateSong({ bigIdea: v })} />
      <NotebookSection value={song.generalNotes} onChange={v => p.updateSong({ generalNotes: v })}
        nbSections={song.notebookSections ?? []} isMobile={false}
        onDeleteNbSection={id => p.updateSong({ notebookSections: (song.notebookSections ?? []).filter(s => s.id !== id) })} />
      <ProductionSection value={song.productionNotes ?? ""} onChange={v => p.updateSong({ productionNotes: v })} isMobile={false} />
    </>;
    side = <>
      <div className="jn-kv"><span>artist</span>
        <input className="jn-inline" value={song.artist} onChange={e => p.updateSong({ artist: e.target.value })} placeholder="—" /></div>
      <div className="jn-kv"><span>feel</span>
        <input className="jn-inline" value={song.feel} onChange={e => p.updateSong({ feel: e.target.value })} placeholder="slow burn, late night…" /></div>
      <div className="jn-lab">writing</div>
      <div className="jn-tool">
        <OWPillRow entries={song.objectWritings ?? []} isMobile={false} onDelete={p.deleteOWEntry}
          onOpen={id => { const e = (song.objectWritings ?? []).find(x => x.id === id); if (e) p.openOW(e); }} />
        <ObjectWritingSection onNew={p.newObjectWriting} onOpenPicker={p.user ? p.openOWPicker : undefined} isMobile={false} />
      </div>
      <div className="jn-lab">voice</div>
      <div className="jn-tool">
        <VoiceNotesSection notes={song.audioNotes ?? []} userId={p.user?.id ?? null} projectId={p.currentProjectId}
          isMobile={false} onUpdate={audioNotes => p.updateSong({ audioNotes })} />
      </div>
      {foot(p.prefix ? `started ${p.prefix} · ${secs.length} sections` : `${secs.length} sections`, song.title || "Untitled")}
    </>;
  }

  if (tab === "lyrics") {
    left = sel ? <>
      {p.lyricSelection && (
        <button className="jn-ghost" style={{ alignSelf: "flex-start" }} onClick={() => p.handleObjectWrite(p.lyricSelection!.word)}>
          object write “{p.lyricSelection.word}”
        </button>
      )}
      <LyricBlock key={sel.id} section={sel} {...sectionOps(sel, selIdx)}
        onChange={ns => p.updateSection(sel.id, ns)}
        onWordSelect={p.selectWord}
        onSplitSections={parts => p.splitSection(sel.id, parts)} />
      {cells}
    </> : <p className="jn-empty">Add a section with + on the line above.</p>;
    side = <>
      <div className="jn-tool"><RhymePanel song={song} selectionWord={p.lyricSelection} /></div>
      <div className="jn-tool"><ThesaurusPanel song={song} selectionWord={p.lyricSelection} onObjectWrite={p.handleObjectWrite} /></div>
      {sectionFoot}
    </>;
  }

  if (tab === "chords") {
    const nash = p.nashville && !!p.activeKeyName;
    left = sel ? <>
      <div className="jn-grid">
        <ChordRowGrid key={sel.id} section={sel} {...sectionOps(sel, selIdx)}
          onBarsChange={bars => p.updateSection(sel.id, { chordBars: bars })}
          onShortLabelChange={v => p.updateSection(sel.id, { shortLabel: v })}
          activeKey={p.activeKey}
          warnFirst={p.sameFirst && (sel.type === "verse" || sel.type === "chorus")}
          nashville={nash} songKey={p.activeKeyName}
          suggestions={p.pickerSuggestions} showSuggest
          onActivate={g => { p.activeGridRef.current = g; }}
          onCopyBars={() => p.setChordsClipboard([...sel.chordBars])}
          onPasteBars={p.chordsClipboard ? () => p.updateSection(sel.id, { chordBars: [...p.chordsClipboard!] }) : null}
          onRepeatBars={() => {
            const ne = sel.chordBars.filter(b => !isEditorialBar(b) && b.trim());
            if (ne.length) p.updateSection(sel.id, { chordBars: [...sel.chordBars, ...ne] });
          }} />
      </div>
      {(sel.lyrics ?? "").trim() && (
        <p className="jn-note" style={{ color: "var(--rebate)" }}>
          {sel.lyrics.split("\n").filter(l => l.trim()).slice(0, 2).join(" / ")} …
        </p>
      )}
      {cells}
      <p className="jn-empty">click a bar, then a chord — or its key · tab adds a bar · ← → move</p>
    </> : <p className="jn-empty">Add a section with + on the line above.</p>;
    side = <>
      <div className="jn-selector">
        <ChordSelectorPanel suggestions={p.pickerSuggestions} chordRow={p.chordRow} onCycleChordRow={p.cycleRow}
          activeKey={p.activeKey} onRemoveFretboardChord={p.removeFretboardChord} showKeys nashville={nash}
          onPick={chord => p.activeGridRef.current?.apply(chord)}
          rowTools={{
            inKey: <KeyTools {...p.analysisProps} />,
            fretboard: (
              <PanelTools className="col-span-2 -mx-5 mt-1">
                <FretboardIdentifier embedded initialTuning={song.fretboardTuning}
                  onSaveTuning={t => p.updateSong({ fretboardTuning: t })}
                  onAddChord={p.addFretboardChord} canSave={!!p.user} />
              </PanelTools>
            ),
          }} />
      </div>
      {sectionFoot}
    </>;
  }

  if (tab === "final") {
    showLine = false; wide = true;
    const bars = secs.reduce((a, s) => a + barSlots(s).length, 0);
    const missing = secs.filter(s => lyricsMissing(s) || chordsMissing(s));
    left = <div className="jn-paper jn-final">
      {secs.length === 0
        ? <p className="jn-empty">Add sections in lyrics or chords first.</p>
        : secs.map(s => (
          <FinalSectionView key={s.id} section={s} charWidth={p.charWidth} isMobile={false}
            onUpdate={patch => p.onFinalUpdate(s.id, patch)} />
        ))}
    </div>;
    side = <>
      <div className="jn-kv"><span>key</span><span className="v">{song.key || p.activeKeyName || "—"}</span></div>
      <div className="jn-kv"><span>tempo</span><span className="v">{song.tempo ? `${song.tempo} bpm` : "—"}</span></div>
      <div className="jn-kv"><span>missing</span>
        <span>{missing.length ? <>{missing.map(s => s.shortLabel || s.label).join(", ")} <span className="red">{missing.length}</span></> : "—"}</span></div>
      <p className="jn-empty" style={{ marginTop: 12, lineHeight: 1.6 }}>
        click the chord line to place · ← → move · ↵ edit · del remove · click a lyric to edit
      </p>
      {foot(`${secs.length} sections · ${bars} bars`, song.title || "Untitled")}
    </>;
  }

  return (
    <>
      <div className="jn-sub">
        {STAGES.map(s => <button key={s.t} className={tab === s.t ? "on" : ""} onClick={() => p.switchTab(s.t)}>{s.l}</button>)}
        <span className="jn-icons">
          {play.on && (play.status === "loading" || play.status === "fallback") && (
            <span style={{ color: "var(--rebate)", fontSize: 11 }}>{play.status === "loading" ? "loading…" : play.note}</span>
          )}
          <button className={`jn-ib ${play.on ? "on" : ""}`} onClick={() => play.setOn(!play.on)} aria-pressed={play.on}
            title={play.on ? "Playing — chords sound when tapped (Caps Lock)" : "Play — tap chords to hear them (Caps Lock)"} aria-label="Play">
            <svg viewBox="0 0 16 16"><path d="M3 6h2.5L9 3v10l-3.5-3H3z" /><path d="M11 5.5c1 1.2 1 3.8 0 5" /></svg>
          </button>
          <button className={`jn-ib ${p.nashville ? "on" : ""}`} onClick={() => p.setNashville(!p.nashville)} aria-pressed={p.nashville}
            title="Nashville numbers" aria-label="Nashville numbers"><span style={{ fontSize: 10.5 }}>1·5</span></button>
        </span>
      </div>
      <div className="jn-page">
        <div className="jn-heading">
          <button className="arr" disabled={!older} onClick={() => older && p.onOpen(older, tab)} aria-label="Older song" title={older ? older.data?.title || older.name : undefined}>‹</button>
          <input className="title" value={song.title} onChange={e => p.updateSong({ title: e.target.value })}
            placeholder="Untitled" size={Math.max(8, song.title.length + 1)} aria-label="Song title" />
          <button className="arr" disabled={!newer} onClick={() => newer && p.onOpen(newer, tab)} aria-label="Newer song" title={newer ? newer.data?.title || newer.name : undefined}>›</button>
          <span className="jn-facts">
            {p.prefix && <span>{p.prefix}</span>}
            <span>key <input value={song.key} onChange={e => p.updateSong({ key: e.target.value })} placeholder={p.activeKeyName || "—"} size={3} aria-label="Key" /></span>
            <span><input value={song.tempo} onChange={e => p.updateSong({ tempo: e.target.value })} placeholder="—" size={3} aria-label="Tempo" /> bpm</span>
            <span>
              <button onClick={() => ts(-1)} aria-label="Previous time signature">‹</button>
              <span style={{ color: "var(--ink)", margin: "0 4px" }}>{song.timeSignature}</span>
              <button onClick={() => ts(1)} aria-label="Next time signature">›</button>
            </span>
          </span>
        </div>
        {showLine && line}
        <div className="jn-block">
          <div className={`jn-left ${wide ? "wide" : ""}`}>{left}</div>
          <div className="jn-side">{side}</div>
        </div>
      </div>
    </>
  );
}


