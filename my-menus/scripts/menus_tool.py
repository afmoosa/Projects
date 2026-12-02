#!/usr/bin/env python3
"""My Menus data helper.

  python3 scripts/menus_tool.py validate [data/restaurants.json]
  python3 scripts/menus_tool.py csv      [data/restaurants.json] > data/all-food.csv
  python3 scripts/menus_tool.py stats    [data/restaurants.json]
  python3 scripts/menus_tool.py merge-backup my-menus-backup-YYYY-MM-DD.json
        (replace the snapshot with a fresh "Full backup (JSON)" exported from the app)

No dependencies beyond the Python standard library.
"""
import csv, io, json, sys

ALLERGENS = ["wheat", "gluten", "dairy", "egg", "fish", "shellfish", "peanut",
             "nuts", "soy", "sesame", "mustard"]
DIETS = ["veg", "spicy"]
LABEL = {"wheat": "Wheat", "gluten": "Gluten", "dairy": "Dairy", "egg": "Egg",
         "fish": "Fish", "shellfish": "Shellfish", "peanut": "Peanuts",
         "nuts": "Tree nuts", "soy": "Soy", "sesame": "Sesame",
         "mustard": "Mustard", "veg": "Vegetarian", "spicy": "Spicy"}
CATS = ["Breakfast", "Rice, noodles & bowls", "Pasta", "Grills & mains",
        "Burgers & sandwiches", "Pizza", "Soups", "Salads", "Short eats",
        "Sides & extras", "Desserts & pastries", "Gelato", "Coffee & matcha",
        "Tea", "Juices, shakes & iced drinks", "Water & soft drinks",
        "Kids menu", "Other"]
DEFAULT = "data/restaurants.json"


def load(path):
    d = json.load(open(path, encoding="utf-8"))
    return d, (d["restaurants"] if isinstance(d, dict) else d)


def validate(rs, custom=()):
    ok_tags = set(ALLERGENS) | set(custom)
    errs, ids = [], set()
    for r in rs:
        where = r.get("name", r.get("id"))
        if not r.get("id"): errs.append(f"{where}: missing id")
        if r.get("id") in ids: errs.append(f"{where}: duplicate id {r['id']}")
        ids.add(r.get("id"))
        tax = r.get("tax") or {}
        if tax.get("mode") not in ("inclusive", "exclusive"):
            errs.append(f"{where}: tax.mode must be inclusive|exclusive")
        for s in r.get("sections", []):
            if s.get("k") not in CATS: errs.append(f"{where}/{s.get('name')}: unknown category {s.get('k')!r}")
            iids = set()
            for it in s.get("items", []):
                w = f"{where}/{s.get('name')}/{it.get('n')}"
                if it.get("id") in iids: errs.append(f"{w}: duplicate item id")
                iids.add(it.get("id"))
                if not isinstance(it.get("p"), (int, float)): errs.append(f"{w}: price p must be a number")
                for a in it.get("al", []):
                    if a not in ok_tags: errs.append(f"{w}: unknown allergen {a!r}")
                for t in it.get("dt", []):
                    if t not in DIETS: errs.append(f"{w}: unknown diet tag {t!r}")
                if it.get("k") and it["k"] not in CATS: errs.append(f"{w}: unknown item category {it['k']!r}")
    return errs


def with_tax(r, p, net):
    t = r.get("tax") or {}
    if net or t.get("mode") != "exclusive":
        return p
    sc = p * (t.get("sc") or 0) / 100
    return round((p + sc) * (1 + (t.get("gst") or 0) / 100), 2)


def to_csv(rs):
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["Restaurant", "Island", "Section", "Category", "Dish", "Option", "Price (MVR)",
                "Price incl. tax (MVR)", "Tax", "Contains", "Diet", "Ingredients", "Description", "Tag"])
    for r in rs:
        t = r.get("tax") or {}
        tax = "Includes taxes" if t.get("mode") != "exclusive" else f"Excl. {t.get('sc')}% SC + {t.get('gst')}% GST"
        for s in r["sections"]:
            for it in s["items"]:
                opts = it.get("v") or [None]
                for v in opts:
                    p = v["p"] if v else it["p"]
                    al = list(dict.fromkeys(it.get("al", []) + ((v or {}).get("al") or [])))
                    w.writerow([r["name"], r.get("island", ""), s["name"], it.get("k") or s["k"], it["n"],
                                v["n"] if v else "", p, with_tax(r, p, it.get("net")),
                                "Net (tax incl.)" if it.get("net") else tax,
                                "; ".join(LABEL.get(a, a) for a in al),
                                "; ".join(LABEL.get(a, a) for a in it.get("dt", [])),
                                ", ".join(it.get("ing", [])), it.get("d", ""),
                                {"new": "New", "best": "Best seller"}.get(it.get("g"), "")])
    return out.getvalue()


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "stats"
    if cmd == "merge-backup":
        bk = json.load(open(sys.argv[2], encoding="utf-8"))
        snap, _ = load(DEFAULT)
        snap["restaurants"] = bk["restaurants"]
        snap["settings"]["tags"] = bk.get("tags", [])
        snap["exported"] = bk.get("exported", snap.get("exported"))
        json.dump(snap, open(DEFAULT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(f"Snapshot replaced: {len(bk['restaurants'])} restaurants")
        return
    path = sys.argv[2] if len(sys.argv) > 2 else DEFAULT
    d, rs = load(path)
    custom = [t["k"] for t in (d.get("settings", {}).get("tags") or d.get("tags") or [])] if isinstance(d, dict) else []
    if cmd == "validate":
        errs = validate(rs, custom)
        print("\n".join(errs) or f"OK — {len(rs)} restaurants valid")
        sys.exit(1 if errs else 0)
    elif cmd == "csv":
        sys.stdout.write(to_csv(rs))
    else:
        n = sum(len(s["items"]) for r in rs for s in r["sections"])
        isl = {}
        for r in rs: isl[r.get("island") or "(not set)"] = isl.get(r.get("island") or "(not set)", 0) + 1
        print(f"{len(rs)} restaurants, {n} dishes; islands: {isl}")


if __name__ == "__main__":
    main()
