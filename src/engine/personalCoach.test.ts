import { describe, expect, it } from "vitest";
import { lastPerformance, nextTarget } from "./progression";
import { buildSession, weekTemplate } from "./program";
import { sampleProfile } from "./store";
import type { Profile, SessionLog, WorkItem } from "./types";

const exercise: WorkItem = { id:"main0",name:"Back squat",kind:"main",sets:3,reps:"3-5",logLoad:true };
const log: SessionLog = { date:"2026-12-21", title:"Strength",kind:"strength",completed:true,rpe:7,sets:{ main0:Array.from({length:3},()=>({done:true,movement:"Back squat",load:"100",reps:"5"})) }};
describe("Personal Coach",()=>{
  it("raises load only following completed top-rep sets and moderate session effort",()=>{
    const prior=lastPerformance({ [log.date]:log },"2026-12-28",exercise.name);
    expect(nextTarget(exercise,prior)).toMatchObject({load:"105",reps:"3"});
    expect(nextTarget(exercise,{...prior!,rpe:9})).toMatchObject({load:"100",reps:"5"});
  });
  it("never transfers history between different movements or unfinished workouts",()=>{
    expect(lastPerformance({[log.date]:log},"2026-12-28","Goblet squat")).toBeUndefined();
    expect(lastPerformance({[log.date]:{...log,completed:false}},"2026-12-28","Back squat")).toBeUndefined();
    expect(lastPerformance({[log.date]:log},log.date,"Back squat")).toBeUndefined();
  });
  it("keeps garage strength on three adjacent days and outdoors days open",()=>{
    const profile:Profile={...sampleProfile(),trainingStyle:"garage",goal:"build",sportId:"general_fitness",season:"off",trainingDays:[0,1,2],sessionMinutes:75,startDate:"2026-12-28"};
    expect(weekTemplate(profile)).toEqual(["U","L","FC"]);
    const tue=buildSession(profile,"2026-12-29",{tier:2});
    expect(tue.blocks.flatMap(b=>b.items.map(i=>i.name))).toContain("Deadlift");
    expect(buildSession(profile,"2026-12-31",{tier:2}).kind).toBe("recovery");
  });
});
