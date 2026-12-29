import { useState } from "react";
import { useApp, HoldTimer, Locked } from "./bits";
import { ROUTINES, routineById, routinesFor, formatDose, holdSeconds, routineMinutes, sportById } from "../engine/data";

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
  const [area,setArea] = useState("all");
  const [side,setSide] = useState<"front"|"back">("front");
  const mine = routinesFor(state.profile.sportId);
  const sport = sportById(state.profile.sportId);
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
  const regions = [
    {id:"all",label:"Whole body",match:/.*/},
    {id:"shoulders",label:"Shoulders",match:/shoulder|wall slide|arm circle|scapular|thoracic/i},
    {id:"chest",label:"Chest",match:/chest|pec|doorway|thoracic/i},
    {id:"back",label:"Back",match:/back|thoracic|cat.cow|rotation/i},
    {id:"hips",label:"Hips",match:/hip|glute|pigeon|90.90/i},
    {id:"legs",label:"Thighs / knees",match:/quad|hamstring|knee|lunge/i},
    {id:"calves",label:"Tight calves",match:/calf|soleus|ankle/i},
    {id:"feet",label:"Foot / plantar area",match:/foot|plantar|ankle|calf/i},
  ];
  const filter = regions.find(r => r.id === area)?.match ?? /.*/;
  const ordered = [...ROUTINES].filter(r => area === "all" || filter.test(r.name) || r.moves.some(m => filter.test(m.move))).sort((a,b) => score(b.id) - score(a.id));
  const markers = side === "front" ? [{id:"shoulders",x:56,y:62},{id:"chest",x:80,y:84},{id:"hips",x:80,y:133},{id:"legs",x:60,y:182},{id:"calves",x:100,y:235},{id:"feet",x:80,y:270}] : [{id:"shoulders",x:103,y:62},{id:"back",x:80,y:105},{id:"hips",x:80,y:143},{id:"legs",x:60,y:182},{id:"calves",x:100,y:235},{id:"feet",x:80,y:270}];
  function score(id: string) { return id === mine.pre || id === mine.post ? 2 : id === "everyday_10" ? 1 : 0; }
  return (
    <>
      <header className="hero">
        <div className="stack"><span className="eyebrow">Mobility</span><h1>Stretch library</h1><p className="muted">{ROUTINES.length} routines. The two built for {sport.name.toLowerCase()} are first.</p></div>
      </header>
      <div className="card pc-mobility"><div className="row between"><h2>Choose an area</h2><div className="row"><button className="pill" aria-pressed={side==="front"} onClick={()=>setSide("front")}>Front</button><button className="pill" aria-pressed={side==="back"} onClick={()=>setSide("back")}>Back</button></div></div><div className="grid2"><div className="pc-body-map"><svg viewBox="0 0 160 300" role="img" aria-label={side+" body outline"}><g fill="var(--surface-2)" stroke="var(--muted)" strokeWidth="1.5"><ellipse cx="80" cy="24" rx="18" ry="22"/><path d="M70 44 L68 52 Q50 52 43 65 L29 113 L20 160 Q24 169 30 164 L46 118 L52 92 L53 130 L62 154 L53 220 L56 261 L47 274 Q48 282 70 279 L77 225 L80 176 L83 225 L90 279 Q112 282 113 274 L104 261 L107 220 L98 154 L107 130 L108 92 L114 118 L130 164 Q136 169 140 160 L131 113 L117 65 Q110 52 92 52 L90 44 Z"/></g></svg>{markers.map(m=><button key={m.id} className="pc-body-pin" style={{left:(m.x/160*100)+"%",top:(m.y/300*100)+"%"}} aria-pressed={area===m.id} aria-label={regions.find(r=>r.id===m.id)?.label} onClick={()=>setArea(m.id)}>+</button>)}</div><div className="stack"><label className="field"><span className="label">Body area or concern</span><select className="input" value={area} onChange={e=>setArea(e.target.value)}>{regions.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select></label><p className="muted small">Filter the existing mobility library by body area. These routines support general movement; they are not a diagnosis or injury treatment.</p><span className="chip">{ordered.length} matching routines</span>{area!=="all" && <button className="btn" onClick={()=>setArea("all")}>Show all routines</button>}</div></div></div>
      <div className="notice small">Before training: moving stretches only, short holds. After training and on rest days: 20-30 second holds, about a minute per muscle in total. Mild tension, never pain.</div>
      <div className="stack">
        {ordered.length === 0 && <p className="muted">No matching routine. Try another area or view all.</p>}
        {ordered.map((r) => (
          <details key={r.id} className="card tight" open={r.id === mine.post}>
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
