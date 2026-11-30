const { MongoClient } = require("mongodb");
const { ROLL, PRICE, DB, COLLECTION, URI } = require("./config");

async function main() {
  const client = new MongoClient(URI, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const collection = client.db(DB).collection(COLLECTION);
    // Run explicitly to reset the book. The server never calls this file.
    await collection.deleteMany({});
    await collection.createIndex({ name: 1 }, { unique: true });
    await collection.insertMany([
      { name: "Raza", boxes: 2, money: 2 * PRICE },
      { name: "Noor", boxes: 1, money: PRICE },
      { name: "Bilal", boxes: 4, money: 4 * PRICE }
    ]);
    console.log(`Roll ${ROLL}: seeded ${DB}.${COLLECTION}. Money ${7 * PRICE}`);
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("Seeding failed: " + err.message);
  process.exitCode = 1;
});
