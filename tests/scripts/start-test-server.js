process.env.NODE_ENV = "test";
process.env.PORT = process.env.TEST_PORT || process.env.PORT || "4300";
process.env.MONGO_URI = process.env.TEST_MONGO_URI || process.env.MONGO_URI || "mongodb://127.0.0.1:27017/travel_glow_e2e";
process.env.JWT_SECRET = process.env.JWT_SECRET || "travel-glow-playwright-secret";

const { seedDatabase } = require("../../seed");
const { startServer } = require("../../server");

(async () => {
  await seedDatabase();
  await startServer({ port: Number(process.env.PORT) });
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
