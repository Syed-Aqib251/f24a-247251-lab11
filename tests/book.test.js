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
  } finally {
    if (server) await stopServer(server);
    if (client.topology?.isConnected()) await client.db(testDatabase).dropDatabase();
    await client.close();
  }
});
