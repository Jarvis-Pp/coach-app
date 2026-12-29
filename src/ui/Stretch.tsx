import { useState } from "react";
import { useApp, HoldTimer, Locked } from "./bits";
import { ROUTINES, routineById, routinesFor, formatDose, holdSeconds, routineMinutes } from "../engine/data";

export function RoutineList({ id }: { id: string }) {
  const r = routineById(id);
  if (!r) return <p className="muted">Routine not found.</p>;
  return (
    <div>
      {r.moves.map((m, i) => {
        const sec = holdSeconds(m);
        return (
          <div key={i} className="move">
            <div className="stack" style={{ gap: 0 }}>
              <span>{m.move}</span>
              {m.note && <span className="muted small">{m.note}</span>}
            </div>
            <span className="num small">{formatDose(m)}</span>
            {sec ? <HoldTimer seconds={sec} /> : <span />}
          </div>
        );
      })}
    </div>
  );
}

const TYPE_LABEL: Record<string, string> = { pre: "Before training", post_or_rest: "After training or rest days", rest_day_or_any: "Any day" };

export function Stretch() {
  const { state } = useApp();
  const [region, setRegion] = useState("all");
  const mine = routinesFor(state.profile.sportId);

  if (state.tier < 2) {
    return (
      <>
        <header className="hero"><div className="stack"><span className="eyebrow">Mobility</span><h1>Stretch library</h1></div></header>
        <Locked need={2} what="The stretch library" />
        <div className="card">
          <h3>What's inside</h3>
          <div className="pills">{ROUTINES.map((r) => <span key={r.id} className="chip">{r.name}</span>)}</div>
        </div>
      </>
    );
  }
  const areas: Record<string,string[]> = {
    all: [], morning: ["everyday_10"], shoulders: ["arm_ready","shoulder_reset"],
    calves_feet: ["everyday_10","runners_cooldown","bounce_back_stretch"],
    hips: ["lift_ready","lifters_reset","groin_hamstring_cooldown"],
    back: ["everyday_10","swing_reset","off_the_bike_unwind"],
  };
  const ordered = [...ROUTINES].filter(r=>region==="all"||areas[region]?.includes(r.id)).sort((a,b)=>score(b.id)-score(a.id));
  function score(id: string) { return id === mine.pre || id === mine.post ? 2 : id === "everyday_10" ? 1 : 0; }
  return (
    <>
      <header className="hero">
        <div className="stack"><span className="eyebrow">Mobility</span><h1>Mobility &amp; recovery</h1><p className="muted">General movement, a morning routine, or mobility by body area.</p></div>
      </header>
      <div className="card tight"><label htmlFor="region">Choose a body area or routine</label>
        <select className="input" id="region" value={region} onChange={e=>setRegion(e.target.value)}>
          <option value="all">All routines</option><option value="morning">Morning whole-body mobility</option>
          <option value="shoulders">Shoulders</option><option value="calves_feet">Calves and feet</option>
          <option value="hips">Hips and hamstrings</option><option value="back">Back and upper body</option>
        </select><p className="small muted">General mobility, not diagnosis or injury treatment. Skip any movement that causes pain.</p>
      </div>
      <div className="notice small">Before training: moving stretches only, short holds. After training and on rest days: 20-30 second holds, about a minute per muscle in total. Mild tension, never pain.</div>
      <div className="stack">
        {ordered.map((r) => (
          <details key={r.id} className="card tight" open={region==="morning" || r.id === mine.post}>
            <summary className="row between">
              <div className="stack" style={{ gap: 2 }}>
                <h3>{r.name}</h3>
                <span className="muted small">{TYPE_LABEL[r.type] ?? r.type} · {r.moves.length} moves</span>
              </div>
              <div className="row">
                {(r.id === mine.pre || r.id === mine.post) && <span className="chip turf">For your sport</span>}
                <span className="chip num">{routineMinutes(r)} min</span>
              </div>
            </summary>
            <RoutineList id={r.id} />
          </details>
        ))}
      </div>
    </>
  );
}

