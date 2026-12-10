# Shopping list

A small shared grocery list. Everyone who opens the page sees the same list and can add, edit, check off or remove items. The list is saved in `groceries.json`.

## Run it

Needs Node.js 18 or later. There are no packages to install.

```bash
node server.js
```

Then open http://localhost:3000. Other people on your network can use `http://<your-ip>:3000`.

- Click an item's name to edit it. Press Enter to save or Esc to cancel.
- Tick the checkbox once you've bought something.
- Click ✕ to remove an item.
- "Clear bought items" removes everything that is ticked.

The page checks for other people's changes every 5 seconds.

## Settings

- `PORT`: the port to listen on (default `3000`)
- `DATA_FILE`: where to save the list (default `groceries.json`)

## The JSON file

```json
[
  { "id": "…", "name": "Milk", "quantity": "2 L", "bought": false }
]
```

You can edit this file by hand while the server is running; the server reads it fresh on every request.
