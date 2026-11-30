const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");
const { checkLine } = require("./check");
const { ROLL, PRICE, DB, COLLECTION, PATH, KEY, MISSING, URI, PORT } = require("./config");

async function main() {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const collection = client.db(DB).collection(COLLECTION);
  // A customer has one document. Change updates that document without inserting.
  await collection.createIndex({ name: 1 }, { unique: true });

  async function book() {
    const rows = await collection.find({}).sort({ _id: 1 }).toArray();
    const sum = rows.reduce((total, row) => total + row.money, 0);
    return { roll: ROLL, rows, sum };
  }

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use((req, res, next) => {
    console.log(req.method + " " + req.path);
    next();
  });

  app.get(PATH, async (req, res) => {
    res.json(await book());
  });

  app.post(PATH, async (req, res) => {
    if (!req.is("application/json")) {
      return res.status(400).json({ roll: ROLL, error: "Send JSON." });
    }
    const body = req.body || {};
    const checked = checkLine(body.name, body[KEY], PRICE, KEY);
    if (checked.error) {
      return res.status(400).json({ roll: ROLL, error: checked.error });
    }
    await collection.insertOne(checked.line);
    res.status(201).json(await book());
  });

  app.put(PATH, async (req, res) => {
    if (!req.is("application/json")) {
      return res.status(400).json({ roll: ROLL, error: "Send JSON." });
    }
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return res.status(400).json({ roll: ROLL, error: "Type a name." });
    if (!await collection.findOne({ name })) {
      return res.status(404).json({ roll: ROLL, error: MISSING });
    }
    const checked = checkLine(name, body[KEY], PRICE, KEY);
    if (checked.error) {
      return res.status(400).json({ roll: ROLL, error: checked.error });
    }
    const result = await collection.updateOne({ name }, { $set: checked.line });
    if (!result.matchedCount) {
      return res.status(404).json({ roll: ROLL, error: MISSING });
    }
    res.json(await book());
  });

  app.delete(PATH, async (req, res) => {
    if (!req.is("application/json")) {
      return res.status(400).json({ roll: ROLL, error: "Send JSON." });
    }
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) return res.status(400).json({ roll: ROLL, error: "Type a name." });
    const result = await collection.deleteOne({ name });
    if (!result.deletedCount) return res.status(404).json({ roll: ROLL, error: MISSING });
    res.json(await book());
  });

  app.use((req, res) => {
    res.status(404).json({ roll: ROLL, error: "That path is not on this server." });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ roll: ROLL, error: "Send JSON." });
    }
    if (err.code === 11000) {
      return res.status(409).json({ roll: ROLL, error: "That name is already on the counter. Use Change." });
    }
    console.error(err.message);
    res.status(500).json({ roll: ROLL, error: "The server could not finish this request." });
  });

  const server = app.listen(PORT, "127.0.0.1", () => {
    console.log(`Listening on http://127.0.0.1:${PORT}${PATH}`);
  });
  server.on("error", async (err) => {
    console.error(err.message);
    await client.close();
    process.exit(1);
  });
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      server.close(async () => {
        await client.close();
        process.exit(0);
      });
    });
  }
}

main().catch((err) => {
  console.error("Could not start the bolt counter: " + err.message);
  console.error("Start MongoDB first with npm run database, or set MONGO_URI.");
  process.exit(1);
});
