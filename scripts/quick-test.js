console.log("🧪 Quick test...");

// Test 1: Check if database file exists
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, "..", "database.sqlite");
console.log("📁 Database path:", dbPath);
console.log("📁 Database exists:", fs.existsSync(dbPath));

// Test 2: Check environment variables
console.log("🔧 DATABASE_URL:", process.env.DATABASE_URL ? "Set" : "Not set");
console.log("🔧 NODE_ENV:", process.env.NODE_ENV);

// Test 3: Check if bcrypt is available
try {
  const bcrypt = require("bcryptjs");
  console.log("✅ bcrypt available");
} catch (error) {
  console.log("❌ bcrypt not available:", error.message);
}

// Test 4: Check if sequelize is available
try {
  const { Sequelize } = require("sequelize");
  console.log("✅ sequelize available");
} catch (error) {
  console.log("❌ sequelize not available:", error.message);
}

console.log("🎉 Quick test completed!");
