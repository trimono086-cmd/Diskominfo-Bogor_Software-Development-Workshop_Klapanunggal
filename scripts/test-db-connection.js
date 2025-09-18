const { Sequelize, DataTypes } = require("sequelize");
const path = require("path");

async function testDatabaseConnection() {
  try {
    console.log("🧪 Testing database connection...");

    // Create Sequelize instance
    let sequelize;
    
    if (process.env.DATABASE_URL) {
      console.log("📊 Using PostgreSQL from DATABASE_URL");
      sequelize = new Sequelize(process.env.DATABASE_URL, {
        dialect: "postgres",
        logging: console.log,
      });
    } else {
      console.log("📊 Using SQLite fallback");
      const dbPath = path.join(__dirname, "..", "database.sqlite");
      sequelize = new Sequelize({
        dialect: "sqlite",
        storage: dbPath,
        logging: console.log,
      });
    }

    // Test connection
    await sequelize.authenticate();
    console.log("✅ Database connection established successfully.");

    // Test query
    const [results] = await sequelize.query("SELECT 1 as test");
    console.log("✅ Test query successful:", results);

    console.log("🎉 Database connection test passed!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Database connection test failed:", error.message);
    console.error("Full error:", error);
    process.exit(1);
  }
}

testDatabaseConnection();
