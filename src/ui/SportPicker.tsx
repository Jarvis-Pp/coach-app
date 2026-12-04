import { useId, useMemo, useState } from "react";
import { SPORTS, FAMILIES, sportById, parseCustomSport, customSportId, guessFamily } from "../engine/data";

// Plain-language names for "trains most like", shown when the sport isn't listed.
const LIKE: Record<string, string> = {
  field_invasion: "Field team sport (soccer, rugby)",
  court_jumping: "Court sport with jumping (basketball, volleyball)",
  racket_striking: "Racket, bat or club sport",
  endurance_cyclic: "Endurance (running, cycling, rowing)",
  aquatic: "Water sport (swimming, surfing)",
  combat: "Combat sport (boxing, wrestling)",
  strength_power: "Strength and power (lifting, throwing)",
  winter_gravity: "Board, snow, ice or climbing",
  recreational_general: "General fitness / something else",
};
const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// Extra words people type for a listed sport.
const ALIASES: Record<string, string[]> = {
  mountain_biking: ["mtb", "mountain bike", "enduro", "downhill", "trail riding"],
  cycling: ["road bike", "road cycling", "bike racing", "gravel", "criterium"],
  american_football: ["football"], soccer: ["futbol"], baseball_softball: ["baseball", "softball"],
  running_road: ["running", "marathon", "5k", "10k", "half marathon"], bjj: ["jiu jitsu", "jiujitsu"],
  sprinting_track_field: ["track", "sprint"], general_fitness: ["gym", "fitness", "none"],
};
const words = (s: { id: string; name: string }) => [norm(s.name), ...(ALIASES[s.id] ?? [])];

export function SportPicker({ id, value, onChange }: { id: string; value: string; onChange: (sportId: string) => void }) {
  const custom = parseCustomSport(value);
  const [text, setText] = useState(sportById(value).name);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const listId = useId();

  const matches = useMemo(() => {
    const q = norm(text);
    if (!q) return SPORTS.slice(0, 8);
    const scored = SPORTS.map((s) => {
      const w = words(s);
      const score = w.some((x) => x.startsWith(q)) ? 0 : w.some((x) => x.split(" ").some((t) => t.startsWith(q))) ? 1 : w.some((x) => x.includes(q)) ? 2 : 9;
      return { s, score };
    }).filter((x) => x.score < 9).sort((a, b) => a.score - b.score);
    return scored.slice(0, 8).map((x) => x.s);
  }, [text]);

  const choose = (sid: string) => { onChange(sid); setText(sportById(sid).name); setOpen(false); };
  const typed = (t: string) => {
    setText(t); setOpen(true); setHi(0);
    const q = norm(t);
    const exact = SPORTS.find((s) => words(s).includes(q));
    if (exact) onChange(exact.id);
    else if (q) onChange(customSportId(guessFamily(t), t.trim()));
  };
  const showList = open && text.trim() !== "" && !(matches.length === 1 && norm(matches[0].name) === norm(text));

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="field combo"><label htmlFor={id}>Sport you play or train for</label>
        <input id={id} className="input" role="combobox" aria-expanded={showList} aria-controls={listId} aria-autocomplete="list" autoComplete="off"
          placeholder="Start typing, e.g. road cycling" value={text}
          onFocus={(e) => { e.target.select(); setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onChange={(e) => typed(e.target.value)}
          onKeyDown={(e) => {
            if (!showList) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, matches.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
            else if (e.key === "Enter" && matches[hi]) { e.preventDefault(); choose(matches[hi].id); }
            else if (e.key === "Escape") setOpen(false);
          }} />
        {showList && (
          <ul className="combo-list" id={listId} role="listbox">
            {matches.map((s, i) => <li key={s.id} role="option" aria-selected={i === hi} onMouseDown={(e) => { e.preventDefault(); choose(s.id); }} onMouseEnter={() => setHi(i)}>{s.name}</li>)}
            <li className="combo-custom" aria-disabled="true">{matches.length ? "Or keep typing to use your own sport" : `Use "${text.trim()}" as your sport`}</li>
          </ul>
        )}
      </div>
      {custom && custom.name.trim() && (
        <div className="custom-sport">
          <div className="field"><label htmlFor={`${id}-like`}>"{custom.name.trim()}" trains most like</label>
            <select id={`${id}-like`} className="input" value={custom.familyId} onChange={(e) => onChange(customSportId(e.target.value, custom.name))}>
              {FAMILIES.map((f) => <option key={f.id} value={f.id}>{LIKE[f.id] ?? f.name}</option>)}
            </select></div>
          <p className="small muted">Not in our list yet, so Coach plans around this style: its movement demands, common injury spots and season advice. Change it if the guess is off.</p>
        </div>
      )}
    </div>
  );
}
