import { useEffect, useRef, useState } from "react";
import { CLIPS, solve, sample, muscleShapes, GROUND, MUSCLE_NAMES, type Clip, type Prop, type Muscle, type Skeleton } from "../engine/figure";

type Pt = [number, number];
const ln = (a: Pt, b: Pt) => ({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });

export function ExerciseClip({ clip, prop, playing = true, speed = 1 }: { clip: Clip; prop: Prop; playing?: boolean; speed?: number }) {
  const [time, setTime] = useState(0.6);
  const raf = useRef<number>();
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) { last.current = null; return; }
    const tick = (now: number) => {
      if (last.current != null) setTime((t) => t + ((now - last.current!) / 1000) * speed);
      last.current = now;
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); last.current = null; };
  }, [playing, speed]);

  const { pose, effort } = sample(clip, time);
  const s = solve(pose, clip);
  const shapes = muscleShapes(s, clip.supine);
  const level = (m: Muscle) => clip.primary.includes(m) ? 0.55 + 0.45 * effort : clip.secondary.includes(m) ? 0.35 + 0.25 * effort : 0;
  const color = (m: Muscle) => clip.primary.includes(m) ? "var(--hot)" : "var(--warm)";

  return (
    <svg viewBox="40 4 250 232" className="clip-svg" role="img" aria-label={`${clip.name}: ${clip.primary.map((m) => MUSCLE_NAMES[m]).join(", ")} working`}>
      <line x1="20" x2="320" y1={GROUND} y2={GROUND} stroke="var(--line)" strokeWidth="2" />
      {prop === "bench" && <g><rect x="64" y="166" width="150" height="10" rx="3" fill="var(--prop)" /><rect x="80" y="176" width="8" height={GROUND - 176} fill="var(--prop)" /><rect x="190" y="176" width="8" height={GROUND - 176} fill="var(--prop)" /></g>}
      {prop === "pullbar" && <line x1="110" x2="210" y1={s.handN[1] - 2} y2={s.handN[1] - 2} stroke="var(--prop)" strokeWidth="5" strokeLinecap="round" />}
      <Body s={s} far />
      {shapes.filter((m) => m.far).map((m, i) => <MuscleLine key={`f${i}`} m={m} level={level(m.muscle)} color={color(m.muscle)} far />)}
      <Body s={s} />
      {shapes.filter((m) => !m.far).map((m, i) => <MuscleLine key={i} m={m} level={level(m.muscle)} color={color(m.muscle)} />)}
      <NearArm s={s} />
      {shapes.filter((m) => !m.far && ["biceps", "triceps", "forearms", "delts"].includes(m.muscle)).map((m, i) => <MuscleLine key={`a${i}`} m={m} level={level(m.muscle)} color={color(m.muscle)} />)}
      <Props s={s} prop={prop} />
    </svg>
  );
}

function Body({ s, far }: { s: Skeleton; far?: boolean }) {
  const c = far ? "var(--skin-far)" : "var(--skin)";
  if (far) {
    return (
      <g stroke={c} strokeLinecap="round" fill="none">
        <line {...ln(s.hip, s.kneeF)} strokeWidth="17" /><line {...ln(s.kneeF, s.ankleF)} strokeWidth="12" /><line {...ln(s.heelF, s.toeF)} strokeWidth="7" />
        <line {...ln(s.shoulder, s.elbowF)} strokeWidth="11" /><line {...ln(s.elbowF, s.handF)} strokeWidth="9" />
      </g>
    );
  }
  return (
    <g stroke={c} strokeLinecap="round" fill="none">
      <line {...ln(s.hip, s.shoulder)} strokeWidth="26" />
      <line {...ln(s.shoulder, s.neck)} strokeWidth="9" />
      <circle cx={s.head[0]} cy={s.head[1]} r="11" fill={c} stroke="none" />
      <line {...ln(s.hip, s.kneeN)} strokeWidth="18" /><line {...ln(s.kneeN, s.ankleN)} strokeWidth="13" /><line {...ln(s.heelN, s.toeN)} strokeWidth="7" />
    </g>
  );
}

function NearArm({ s }: { s: Skeleton }) {
  return (
    <g stroke="var(--skin)" strokeLinecap="round" fill="none">
      <line {...ln(s.shoulder, s.elbowN)} strokeWidth="12" /><line {...ln(s.elbowN, s.handN)} strokeWidth="10" />
      <circle cx={s.handN[0]} cy={s.handN[1]} r="5" fill="var(--skin)" stroke="none" />
    </g>
  );
}

function MuscleLine({ m, level, color, far }: { m: { a: Pt; b: Pt; w: number }; level: number; color: string; far?: boolean }) {
  return (
    <g strokeLinecap="round">
      <line {...ln(m.a, m.b)} strokeWidth={m.w} stroke="var(--muscle)" opacity={far ? 0.35 : 0.6} />
      {level > 0 && <line {...ln(m.a, m.b)} strokeWidth={m.w} stroke={color} opacity={far ? level * 0.5 : level} />}
    </g>
  );
}

function Props({ s, prop }: { s: Skeleton; prop: Prop }) {
  if (prop === "bar_back") {
    const p: Pt = [s.shoulder[0] - s.front[0] * 10, s.shoulder[1] - s.front[1] * 10 + 2];
    return <Plate p={p} r={17} />;
  }
  if (prop === "bar_hands") return <Plate p={s.handN} r={17} />;
  if (prop === "db") return <g><Plate p={s.handF} r={7} far /><Plate p={s.handN} r={7} /></g>;
  return null;
}

function Plate({ p, r, far }: { p: Pt; r: number; far?: boolean }) {
  return (
    <g opacity={far ? 0.6 : 1}>
      <circle cx={p[0]} cy={p[1]} r={r} fill="var(--plate)" />
      <circle cx={p[0]} cy={p[1]} r={Math.max(2, r * 0.25)} fill="var(--surface)" />
    </g>
  );
}

export function ClipGallery() {
  const ids = Object.keys(CLIPS);
  return (
    <>
      <header className="hero"><div className="stack"><span className="eyebrow">Exercise demos</span><h1>How each move works</h1><p className="muted">Red shows the muscles doing most of the work; orange shows the helpers. They light up hardest on the lifting part of each rep.</p></div></header>
      <div className="clip-grid">
        {ids.map((id) => (
          <div key={id} className="card tight">
            <div className="clip-stage small-stage"><ExerciseClip clip={CLIPS[id]} prop={CLIPS[id].prop} /></div>
            <h3>{CLIPS[id].name}</h3>
            <span className="small muted">{CLIPS[id].primary.map((m) => MUSCLE_NAMES[m]).join(", ")}</span>
          </div>
        ))}
      </div>
    </>
  );
}

export function ClipModal({ name, clip, prop, onClose }: { name: string; clip: Clip; prop: Prop; onClose: () => void }) {
  const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [playing, setPlaying] = useState(!reduce);
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label={`${name} demo`} onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h2>{name}</h2><button className="btn small ghost" onClick={onClose} aria-label="Close">Close</button></div>
        <div className="clip-stage"><ExerciseClip clip={clip} prop={prop} playing={playing} speed={speed} /></div>
        <div className="row between">
          <div className="row">
            <button className="btn small" onClick={() => setPlaying((p) => !p)}>{playing ? "Pause" : "Play"}</button>
            {[0.5, 1].map((v) => <button key={v} className="pill" aria-pressed={speed === v} onClick={() => setSpeed(v)}>{v === 1 ? "Normal" : "Slow"}</button>)}
          </div>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <div className="legend-row"><span className="swatch hot" /><span><strong>Working hardest:</strong> {clip.primary.map((m) => MUSCLE_NAMES[m]).join(", ")}</span></div>
          <div className="legend-row"><span className="swatch warm" /><span><strong>Helping:</strong> {clip.secondary.map((m) => MUSCLE_NAMES[m]).join(", ")}</span></div>
          <p className="small muted">{clip.cue}</p>
        </div>
      </div>
    </div>
  );
}
