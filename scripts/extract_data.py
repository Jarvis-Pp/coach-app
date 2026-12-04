"""Slim the Coach research JSON (coach-research/data) into the subset the app needs.
Run: python3 -I scripts/extract_data.py [path-to-research-data-dir]"""
import json, sys, os
SRC = sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files/coach-research/data"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "coach-data.json")
L = lambda f: json.load(open(os.path.join(SRC, f + ".json")))
sp, st, mob, inj, chk, diets, nut = (L(x) for x in ["sports", "session_templates", "mobility_routines", "injuries", "checkin", "diets", "nutrition"])

families = [{k: f.get(k) for k in ["id", "letter", "name", "key_qualities", "prehab_strength", "in_season_notes", "off_season_notes", "main_injury_areas"]} for f in sp["families"]]
sports = []
for s in sp["sports"]:
    d = {k: s.get(k) for k in ["id", "name", "family_id", "prevention_program", "in_season_notes", "off_season_notes", "prehab_extra", "mobility_routines", "positions"] if s.get(k) is not None}
    sports.append(d)

warmups = {}
for fam, flow in st["family_session_flows"].items():
    w = flow["warmup"]
    warmups[fam] = {
        "total_min": w["total_min"],
        "components": [{"phase": c["phase"], "minutes": c["minutes"], "purpose": c["purpose"], "examples": c["examples"]} for c in w["components"]],
        "prevention": ({k: w["prevention_warmup"].get(k) for k in ["name", "minutes", "minimum_sessions_per_week", "structure"]} if "prevention_warmup" in w else None),
        "practice_day_rule": flow.get("practice_day_rule"),
    }

routines = [{k: r.get(k) for k in ["id", "name", "type", "mode", "minutes", "moves"]} for r in mob["routines"]]

restrictions = [{k: r.get(k) for k in ["id", "name", "tier", "description", "food_swaps", "nutrients_at_risk", "fixes", "safety"]} for r in diets["restrictions"]]

templates = []
for t in diets["calorie_templates"]:
    templates.append({"kcal_target": t["kcal_target"], "structure": t["structure"], "meals": t["meals"], "approx_macros": t["approx_macros"]})

out = {
    "source_version": sp["meta"].get("version"),
    "families": families,
    "sports": sports,
    "warmups": warmups,
    "routines": routines,
    "family_routine_map": mob["family_routine_map"],
    "red_flags": [{k: r.get(k) for k in ["id", "tier", "category", "trigger", "user_message", "action"]} for r in inj["red_flags"]],
    "body_areas": [{"area": b["area"], "labels": [c["user_label"] for c in b["conditions"]]} for b in inj["body_areas"]],
    "checkin_items": chk["pre_session"]["items"],
    "restrictions": restrictions,
    "meal_templates": templates,
    "meal_prep": diets["meal_prep"],
    "athletes_plate": diets["athletes_plate"],
    "energy_availability": nut["energy_availability"],
}
json.dump(out, open(OUT, "w"), separators=(",", ":"))
print("wrote", OUT, os.path.getsize(OUT), "bytes")
