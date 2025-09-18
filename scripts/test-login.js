const bcrypt = require("bcryptjs");
const { Sequelize, DataTypes } = require("sequelize");
const path = require("path");

async function testLogin() {
  try {
    console.log("🧪 Testing login system with admin data from database...");

    // Create Sequelize instance
    let sequelize;
    
    if (process.env.DATABASE_URL) {
      sequelize = new Sequelize(process.env.DATABASE_URL, {
        dialect: "postgres",
        logging: false,
      });
    } else {
      const dbPath = path.join(__dirname, "..", "database.sqlite");
      sequelize = new Sequelize({
        dialect: "sqlite",
        storage: dbPath,
        logging: false,
      });
    }

    // Define Admin model
    const Admin = sequelize.define(
      "Admin",
      {
        id: {
          type: DataTypes.UUID,
          defaultValue: DataTypes.UUIDV4,
          primaryKey: true,
        },
        username: {
          type: DataTypes.STRING,
          allowNull: false,
          unique: true,
        },
        password: {
          type: DataTypes.STRING,
          allowNull: false,
        },
        role: {
          type: DataTypes.ENUM("SUPER_ADMIN", "ADMIN"),
          defaultValue: "ADMIN",
          allowNull: false,
        },
        is_active: {
          type: DataTypes.BOOLEAN,
          defaultValue: true,
          allowNull: false,
        },
      },
      {
        tableName: "admins",
        timestamps: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
      }
    );

    // Test connection
    await sequelize.authenticate();
    console.log("✅ Database connection established successfully.");

    // Test 1: Check if admin exists
    console.log("\n📋 Test 1: Checking admin data in database...");
    const admin = await Admin.findOne({
      where: { username: "admin" },
    });

    if (admin) {
      console.log("✅ Admin found in database:");
      console.log(`   - ID: ${admin.id}`);
      console.log(`   - Username: ${admin.username}`);
      console.log(`   - Role: ${admin.role}`);
      console.log(`   - Is Active: ${admin.is_active}`);
      console.log(`   - Password Hash: ${admin.password.substring(0, 20)}...`);
    } else {
      console.log("❌ Admin not found in database");
      process.exit(1);
    }

    // Test 2: Test password verification
    console.log("\n🔐 Test 2: Testing password verification...");
    const testPassword = "admin123";
    const isPasswordValid = await bcrypt.compare(testPassword, admin.password);
    
    if (isPasswordValid) {
      console.log("✅ Password verification successful");
    } else {
      console.log("❌ Password verification failed");
      process.exit(1);
    }

    // Test 3: Test login simulation
    console.log("\n🚀 Test 3: Simulating login process...");
    
    // Simulate the login API logic
    const loginUsername = "admin";
    const loginPassword = "admin123";
    
    const foundAdmin = await Admin.findOne({
      where: {
        username: loginUsername,
        is_active: true,
      },
    });

    if (!foundAdmin) {
      console.log("❌ Admin not found during login simulation");
      process.exit(1);
    }

    const isLoginPasswordValid = await bcrypt.compare(loginPassword, foundAdmin.password);
    if (!isLoginPasswordValid) {
      console.log("❌ Password verification failed during login simulation");
      process.exit(1);
    }

    console.log("✅ Login simulation successful");
    console.log("   - Admin authenticated successfully");
    console.log("   - Would return admin data:", {
      id: foundAdmin.id,
      username: foundAdmin.username,
      role: foundAdmin.role,
    });

    // Test 4: Test wrong password
    console.log("\n❌ Test 4: Testing wrong password...");
    const wrongPassword = "wrongpassword";
    const isWrongPasswordValid = await bcrypt.compare(wrongPassword, admin.password);
    
    if (!isWrongPasswordValid) {
      console.log("✅ Wrong password correctly rejected");
    } else {
      console.log("❌ Wrong password was accepted (security issue!)");
      process.exit(1);
    }

    console.log("\n🎉 All login tests passed! System is using admin data from database correctly.");
    process.exit(0);
  } catch (error) {
    console.error("❌ Test failed:", error.message);
    process.exit(1);
  }
}

testLogin();
