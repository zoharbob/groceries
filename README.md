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

## Settings

- `PORT`: the port to listen on (default `3000`)
- `DATA_FILE`: where to save the list (default `groceries.json`)

## The JSON file

```json
[
  { "id": "…", "name": "Milk", "quantity": 2 }
]
```

`quantity` is a whole number from 1 to 999 (default 1).

You can edit this file by hand while the server is running; the server reads it fresh on every request.
