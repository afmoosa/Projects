# My Menus (simple)

A simple web page that lists restaurant menus for Malé & Hulhumalé and lets you add dishes.
It uses the same folder layout and data format as the full My Menus app.

## Run it
```bash
cd app && python3 -m http.server 8000
```
Then open http://localhost:8000. Opening `index.html` straight from the file system won't load
the menus, because browsers block reading `menus.json` that way.

## What it does
- Pick a restaurant (grouped by island, sorted by name ignoring a leading "The") and see its
  menu by section, with prices in MVR, descriptions, allergens and diet tags.
- Search the current menu.
- **+ Add dish**: name, price, description, ingredients, allergens, diet. Put it in an existing
  section or create a new one with a category. New dishes get the "new" badge (`g: "new"`).
- Dishes you added show "Added by you" and can be removed.
- Changes are saved in this browser only (localStorage). **Download JSON** exports everything
  in the `data/restaurants.json` format; **Reset to built-in menus** discards your changes.

## Folder layout
| Path | What it is |
|---|---|
| `app/index.html`, `app/style.css`, `app/app.js` | The page |
| `app/menus.json` | Built-in menus the page loads (35 restaurants, 495 dishes) |
| `app/img/` | Menu photos and the home-screen icon |
| `data/restaurants.json` | Data snapshot from 29 Nov 2026 |
| `scripts/menus_tool.py` | `validate`, `csv`, `stats`, `merge-backup` (Python standard library only) |
| `docs/data-model.md` | Schema of restaurants, sections and dishes |

## Check a download
```bash
python3 scripts/menus_tool.py validate ~/Downloads/my-menus-YYYY-MM-DD.json
```

Dish data came from another AI and is unverified: prices and allergens still need checking
against the real menus.
