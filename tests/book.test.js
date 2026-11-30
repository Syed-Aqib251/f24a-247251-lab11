const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const path = require("node:path");
const { MongoClient } = require("mongodb");
const { URI } = require("../config");

const root = path.join(__dirname, "..");
const testDatabase = `boltshop_test_${process.pid}`;
const port = 13111;
const base = `http://127.0.0.1:${port}`;
const env = { ...process.env, MONGO_DB: testDatabase, PORT: String(port) };

async function startServer() {
  const child = spawn(process.execPath, ["server.js"], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
  let output = "";
  child.stdout.on("data", (data) => { output += data; });
  child.stderr.on("data", (data) => { output += data; });
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Server did not start: " + output)), 10000);
    child.stdout.on("data", () => {
      if (output.includes("Listening on")) { clearTimeout(timeout); resolve(); }
    });
    child.once("error", (err) => { clearTimeout(timeout); reject(err); });
    child.once("exit", (code) => { clearTimeout(timeout); reject(new Error(`Server exited ${code}: ${output}`)); });
  }).catch((err) => { child.kill(); throw err; });
  return child;
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  await new Promise((resolve) => {
    child.once("exit", resolve);
    child.kill();
  });
}

async function request(method = "GET", body, route = "/bolts", raw = false) {
  const response = await fetch(base + route, {
    method,
    headers: body === undefined ? {} : { "Content-Type": raw ? "text/plain" : "application/json" },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body)
  });
  const data = await response.json();
  assert.equal(data.roll, "247251", "every JSON reply identifies the student");
  return { status: response.status, data };
}

test("Bolt counter against real MongoDB", async (t) => {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
  let server;
  try {
    await client.connect();
    const seeded = spawnSync(process.execPath, ["seed.js"], { cwd: root, env, encoding: "utf8" });
    assert.equal(seeded.status, 0, seeded.stderr);
    server = await startServer();

    await t.test("Morning book is 7 boxes and Money 567", async () => {
      const { status, data } = await request();
      assert.equal(status, 200);
      assert.equal(data.sum, 567);
      assert.deepEqual(data.rows.map(({ name, boxes, money }) => ({ name, boxes, money })), [
        { name: "Raza", boxes: 2, money: 162 },
        { name: "Noor", boxes: 1, money: 81 },
        { name: "Bilal", boxes: 4, money: 324 }
      ]);
    });

    await t.test("Empty name and a word are refused without changing Money 567", async () => {
      const before = (await request()).data;
      for (const [body, message] of [
        [{ name: "", boxes: 1 }, "Type a name."],
        [{ name: "  ", boxes: 1 }, "Type a name."],
        [{ name: "Ali", boxes: "two" }, "Type a number."],
        [{ name: "Ali", boxes: "" }, "Type a number."],
        [{ name: "Ali", boxes: "3" }, "Type a number."],
        [{ name: "Ali", boxes: 0 }, "Type a number."],
        [{ name: "Ali", boxes: -1 }, "Type a number."],
        [{ name: "Ali", boxes: 1.5 }, "Type a number."],
        [{ name: "Ali", boxes: Number.MAX_SAFE_INTEGER }, "Type a number."]
      ]) {
        const reply = await request("POST", body);
        assert.equal(reply.status, 400);
        assert.equal(reply.data.error, message);
      }
      assert.deepEqual((await request()).data, before);
    });

    await t.test("Unknown names, unknown paths and bad bodies include the roll", async () => {
      const missing = await request("PUT", { name: "Nida", boxes: 2 });
      assert.equal(missing.status, 404);
      assert.equal(missing.data.error, "That name is not on the counter.");
      assert.equal((await request("GET", undefined, "/nope")).status, 404);
      const text = await request("POST", "two", "/bolts", true);
      assert.equal(text.status, 400);
      assert.equal(text.data.error, "Send JSON.");
      const malformed = await fetch(base + "/bolts", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{broken"
      });
      assert.equal(malformed.status, 400);
      assert.deepEqual(await malformed.json(), { roll: "247251", error: "Send JSON." });
      assert.equal((await request()).data.sum, 567);
    });

    await t.test("Ali adds 3 boxes and Money becomes 810", async () => {
      const added = await request("POST", { name: "Ali", boxes: 3 });
      assert.equal(added.status, 201);
      assert.equal(added.data.sum, 810);
      assert.equal(added.data.rows.length, 4);
      assert.equal(added.data.rows.find((row) => row.name === "Ali").money, 243);
      const duplicate = await request("POST", { name: "Ali", boxes: 3 });
      assert.equal(duplicate.status, 409);
      assert.equal((await request()).data.sum, 810);
    });

    await t.test("The new sale survives a restart without seeding", async () => {
      const before = (await request()).data;
      await stopServer(server);
      server = await startServer();
      const after = (await request()).data;
      assert.deepEqual(after, before);
      assert.equal(after.sum, 810);
      assert.equal(after.rows.find((row) => row.name === "Ali").boxes, 3);
    });

    await t.test("Change sets Noor to 6 in the same document and Money becomes 1215", async () => {
      const noorId = (await request()).data.rows.find((row) => row.name === "Noor")._id;
      const changed = await request("PUT", { name: "Noor", boxes: 6 });
      assert.equal(changed.status, 200);
      assert.equal(changed.data.sum, 1215);
      const noor = changed.data.rows.filter((row) => row.name === "Noor");
      assert.equal(noor.length, 1);
      assert.equal(noor[0]._id, noorId);
      assert.equal(noor[0].boxes, 6);
      assert.equal(noor[0].money, 486);
      assert.equal(await client.db(testDatabase).collection("bolts").countDocuments({ name: "Noor" }), 1);
      const badChange = await request("PUT", { name: "Noor", boxes: "two" });
      assert.equal(badChange.status, 400);
      assert.equal((await request()).data.sum, 1215);
    });

    await t.test("Noor is 6 boxes after a restart", async () => {
      const before = (await request()).data;
      await stopServer(server);
      server = await startServer();
      const after = (await request()).data;
      assert.deepEqual(after, before);
      assert.equal(after.sum, 1215);
      assert.equal(after.rows.find((row) => row.name === "Noor").boxes, 6);
      assert.equal(after.rows.find((row) => row.name === "Ali").boxes, 3);
    });
  } finally {
    if (server) await stopServer(server);
    if (client.topology?.isConnected()) await client.db(testDatabase).dropDatabase();
    await client.close();
  }
});
