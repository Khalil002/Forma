"""Builds src/data/exercises.json from free-exercise-db (https://github.com/yuhonas/free-exercise-db, Unlicense).

Usage: python3 scripts/build-exercises.py path/to/dist/exercises.json src/data/exercises.json

Stretches are left out. Each exercise gets a tracking type, a unilateral flag (from its name) and
equipment codes that match the app's filters.
"""
import json
import re
import sys

UNILATERAL = re.compile(r"\b(one[- ]arm(ed)?|single[- ]arm|one[- ]leg(ged)?|single[- ]leg|unilateral)\b", re.I)

EQUIPMENT = {
    "body only": "body_weight", "barbell": "barbell", "other": "other", "dumbbell": "dumbbell", "cable": "cable",
    "machine": "machine", "kettlebells": "kettlebell", "bands": "band", "medicine ball": "medicine_ball",
    "exercise ball": "exercise_ball", "foam roll": "foam_roll", "e-z curl bar": "ez_bar", None: "none",
}


def tracking_type(item, equipment):
    if item["category"] == "cardio" or item.get("force") == "static":
        return "duration"
    if equipment in ("body_weight", "none"):
        return "bodyweight_reps"
    return "weight_reps"


def convert(item):
    equipment = EQUIPMENT.get(item.get("equipment"), "other")
    muscles = item["primaryMuscles"]
    return {
        "id": "fedb:" + item["id"],
        "name": item["name"],
        "trackingType": tracking_type(item, equipment),
        "unilateral": bool(UNILATERAL.search(item["name"])),
        "primaryMuscle": muscles[0].replace(" ", "_") if muscles else "other",
        "secondaryMuscles": [m.replace(" ", "_") for m in item["secondaryMuscles"]],
        "equipment": equipment,
        "category": item["category"].replace(" ", "_"),
        "instructions": "\n".join(item["instructions"]),
        "images": item["images"][:2],
    }


def main(src, dst):
    with open(src, encoding="utf-8") as f:
        data = json.load(f)
    out = sorted((convert(x) for x in data if x["category"] != "stretching"), key=lambda e: e["name"].lower())
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(out)} exercises written to {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
