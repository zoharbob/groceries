# Shopping list

A small shared grocery list. Everyone who opens the page sees the same list and can add, edit or remove items. The list is saved in `groceries.json`.

## Run it

Needs Node.js 18 or later. There are no packages to install.

```bash
node server.js
```

Then open http://localhost:3000. Other people on your network can use `http://<your-ip>:3000`.

- Click the pencil or an item's name to edit it. Press Enter to save or Esc to cancel.
- Click ✕ to remove an item.

The page checks for other people's changes every 5 seconds.

## Change log

The server prints one line for every change to the list:

```
2026-12-10 10:45:00 [ADDED]     "Milk" × 2
2026-12-10 10:46:00 [MODIFIED]  "Milk" × 2 -> "Oat milk" × 3
2026-12-10 10:47:00 [REMOVED]   "Oat milk" × 3
```

Times are in Israel time (`Asia/Jerusalem`), including daylight saving.

On Railway, these appear in the service's deploy logs.

## Settings

- `PORT`: the port to listen on (default `3000`)
- `DATA_FILE`: where to save the list (default `groceries.json`)
- `LOG_TIMEZONE`: time zone for the change log (default `Asia/Jerusalem`)
- `CLOSES_AT`: when the list closes for good, e.g. `2026-12-10T18:30:00+02:00`. The page shows a countdown, and after that time nobody can add, edit or remove items. Leave it unset to keep the list open.

## The JSON file

```json
[
  { "id": "…", "name": "Milk", "quantity": 2 }
]
```

`quantity` is a whole number from 1 to 999 (default 1).

To mark an item as missing, add `"missing": true` to it by hand. The page shows ⚠️ next to it:

```json
{ "id": "…", "name": "Milk", "quantity": 2, "missing": true }
```

Remove the field (or set it to `false`) to clear the warning. Editing the item on the page keeps the flag.

## Replace the whole list

`PUT /api/items` with a JSON array replaces the file. `id` is optional (one is generated), `missing` is kept.

```bash
curl -X PUT https://<your-app>/api/items -H 'Content-Type: application/json' \
  -d '[{ "name": "Milk", "quantity": 2 }, { "name": "Eggs", "missing": true }]'
```

The change log shows one line: `[REPLACED] 3 items -> 2 items`.

You can edit this file by hand while the server is running; the server reads it fresh on every request.
