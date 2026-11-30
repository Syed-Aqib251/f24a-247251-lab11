// Roll 247251 ends in 1: project 1, green, and 80 + 1 per box.
module.exports = {
  ROLL: "247251",
  PRICE: 81,
  DB: process.env.MONGO_DB || "boltshop",
  COLLECTION: "bolts",
  PATH: "/bolts",
  KEY: "boxes",
  MISSING: "That name is not on the counter.",
  URI: process.env.MONGO_URI || "mongodb://127.0.0.1:27017",
  PORT: Number(process.env.PORT || 3000)
};
