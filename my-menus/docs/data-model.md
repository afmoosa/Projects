# Data model

The artifact used a Firestore-like document store. Paths below are `collection/doc`.

## `restaurants/<id>` — one document per restaurant
```jsonc
{
  "name": "Blood Orange",          // display name
  "short": "Blood Orange",         // ≤22 chars + "…", for tight UI
  "island": "Hulhumalé",           // "" = not set
  "by": "<user id>",               // who added it ("" for older ones)
  "note": "Prices exclude 10% service charge and 8% GST.",
  "wa": "+960 7771234",            // WhatsApp number for orders ("" if unknown)
  "order": 3,                      // legacy manual order (UI now sorts by island + name)
  "updated": "2026-11-29",
  "tax": { "mode": "exclusive", "sc": 10, "gst": 8 },   // or { "mode": "inclusive" }
  "sections": [ Section ]
}
```

## Section
```jsonc
{
  "id": "pasta", "name": "Pasta",
  "k": "Pasta",                    // category, one of CATS below
  "note": "Served 12:00 – 3:30 PM",
  "hours": [720, 930],             // optional serving window, minutes after midnight
  "imgs": ["img/r1-las.jpg"],      // optional photos (paths in app/img)
  "items": [ Item ]
}
```

## Item
```jsonc
{
  "id": "pasta-lasagna",           // unique within the restaurant
  "n": "Lasagna",                  // name
  "p": 160,                        // base price (MVR)
  "d": "Beef bolognese, mozzarella…",
  "ing": ["lasagna sheets", "beef mince"],
  "al": ["wheat", "gluten", "dairy", "egg"],   // allergens
  "dt": ["veg", "spicy"],          // diet tags
  "k": "",                         // optional category override
  "g": "new" | "best" | "",        // badge
  "net": false,                    // true = price already includes tax, skip SC/GST
  "v": [ { "n": "Chicken", "p": 130, "al": [], "veg": false } ],   // variants (price per option)
  "s": { "t": "Side", "o": [ { "n": "Garlic rice", "al": [] } ] }, // pick-one choice, no price
  "a": [ { "n": "Add cheese", "p": 35, "al": ["dairy"] } ]         // paid add-ons, pick many
}
```
Effective allergens for an ordered line = item `al` ∪ chosen variant/side/add-on `al`.

## CATS (fixed category list)
Breakfast · Rice, noodles & bowls · Pasta · Grills & mains · Burgers & sandwiches · Pizza · Soups ·
Salads · Short eats · Sides & extras · Desserts & pastries · Gelato · Coffee & matcha · Tea ·
Juices, shakes & iced drinks · Water & soft drinks · Kids menu · Other

## Settings
- `settings/app` → `{ skin: { s: "navy"|"noir"|…|"custom", c: { h: header, g: gold/accent, a: text } } }` (owner-only write)
- `settings/tags` → `{ tags: [ { k: "c-coconut", l: "Coconut", c: "#hex" } ] }` (custom "contains" tags)

## Per-user and shared ordering data (not in the snapshot)
- `data/users/<uid>/prefs` (private per person): `{ avoid:[keys], veg, mild, fav:["<rid>/<itemId>"], hist:[Order], at }`
- `groups/<CODE>`: `{ by, at, closed, closedBy, closedAt }` — 5-char code from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`
- `groups/<CODE>/people/<uid>`: `{ lines: [ { rid, k, id, o, q } ], at }`
- Cart line (device localStorage `carts[rid]`): `{ k, id, o: { v?, s?, a?: [] }, q }` where `k` is a key of id+options.
- Order history entry: `{ no, rid, date, t, total, lines:[{id,o,q}] }`

## Access rules used in the artifact
Everyone signed in can read; contributors (edit access) can write; `settings/app` owner-only;
`data/users/<uid>/` private to that user.
