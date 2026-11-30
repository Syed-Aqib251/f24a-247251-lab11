# The bolt counter

Lab 11 — Express, MongoDB, and the shop page

**Student:** Syed Aqib Hassan Hashmi · **Roll:** 247251 · **Section:** BSCS-F24-A

Roll digit **1** gives project **1**, colour **green**, and a box price of **81** (80 + 1).
The React page reads the book from Express; MongoDB stores each customer's boxes and money.

![The bolt counter after restarting Express](docs/after-restart.jpg)

## Start on Windows

Requires Node.js 22.12+ (tested with Node 24) and npm.

```powershell
npm ci
npm run database
```

Keep the database terminal open. The helper downloads the official portable MongoDB Community
8.0.17 binary on its first run and uses WiredTiger storage in `.data/mongodb`. The initial download
is about 756 MiB. If MongoDB is already running on port 27017, use that instance instead.
The binary and database files stay out of Git and the submission ZIP.

In a second terminal in this project folder, seed **once**, then start Express:

```powershell
npm run seed
npm run server
```

In a third terminal:

```powershell
npm run client
```

Open **http://127.0.0.1:5173**. The API is **http://127.0.0.1:3000/bolts**.
To restart Express, press Ctrl+C in its terminal and run `npm run server` again.
Do **not** seed again when testing persistence: `npm run seed` deliberately resets the book.

You can also install MongoDB Community normally and omit `npm run database`.
The default connection is `mongodb://127.0.0.1:27017`, database `boltshop`, collection `bolts`.
`MONGO_URI`, `MONGO_DB`, and `PORT` can override server connection settings.
The frontend optionally accepts `VITE_API_URL`.

## Lab sequence

| Step | Book | Boxes | Money |
| --- | --- | ---: | ---: |
| Seed | Raza 2, Noor 1, Bilal 4 | 7 | 567 |
| Empty name, Add | Refused with `Type a name.` | 7 | 567 |
| Ali, `two`, Add | Refused with `Type a number.` | 7 | 567 |
| Ali, 3, Add | Ali is inserted | 10 | 810 |
| Noor, 6, Change | Existing Noor is updated | 15 | 1215 |
| Restart Express and reload | Ali 3 and one Noor 6 remain | 15 | 1215 |

An unknown customer on Change returns **404** and `That name is not on the counter.`.
The count input is text so `two` reaches the server and demonstrates server-side validation.
All JSON replies include `roll: "247251"`, including errors. A unique index prevents duplicate
customer documents; Change uses `updateOne` with `$set` and never inserts a missing customer.

## API

| Method | Path | JSON body | Success |
| --- | --- | --- | --- |
| GET | `/bolts` | — | 200, `{ roll, rows, sum }` |
| POST | `/bolts` | `{ "name": "Ali", "boxes": 3 }` | 201, updated book |
| PUT | `/bolts` | `{ "name": "Noor", "boxes": 6 }` | 200, updated book |
| DELETE | `/bolts` | `{ "name": "Ali" }` | 200, updated book |

The bolt counter page has the task's **Add** and **Change** buttons. DELETE is available at the
API as in the shared lab server. Invalid data returns 400, a missing customer or path 404,
and an existing name on Add 409. Invalid JSON or a non-JSON write returns `Send JSON.`.

## Files

- `server.js`: Express routes and MongoDB operations.
- `seed.js`: resets the morning three documents only when run explicitly.
- `check.js`: validates a name and a positive whole-number box count.
- `config.js`: roll, price, database, collection and path.
- `src/Shop.jsx`: React state, initial fetch, Add and Change requests.
- `src/styles.css`: green responsive layout.
- `scripts/database.ps1`: optional persistent portable MongoDB on Windows.

## Verification

```powershell
npm test
npm run build
```

MongoDB must be running for the integration checks. They use a separate temporary database,
never the normal `boltshop` book. The Vite production output is written to `dist`.

Verified on 30 November 2026: all 8 Node test results passed (7 scenario checks and their parent),
and the Vite production build passed. Browser checks confirmed the two validation messages,
Money 810 after Ali, and Money 1215 with one Noor document after restarting Express.
Screenshots of the morning, validation, Ali sale and final restart are in `docs/`.

Repository: https://github.com/Syed-Aqib251/f24a-247251-lab11
