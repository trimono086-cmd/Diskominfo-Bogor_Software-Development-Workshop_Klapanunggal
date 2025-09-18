const bcrypt = require("bcryptjs");
const { Sequelize, DataTypes } = require("sequelize");
const path = require("path");

async function testLoginAPI() {
  try {
    console.log("🧪 Testing login API directly...");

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

    // Check all admins in database
    console.log("\n📋 All admins in database:");
    const allAdmins = await Admin.findAll();
    console.log(`Found ${allAdmins.length} admin(s):`);
    allAdmins.forEach((admin, index) => {
      console.log(`  ${index + 1}. Username: ${admin.username}, Role: ${admin.role}, Active: ${admin.is_active}`);
    });

    // Test login with admin
    console.log("\n🔐 Testing login with admin...");
    const admin = await Admin.findOne({
      where: { username: "admin" },
    });

    if (!admin) {
      console.log("❌ Admin not found! Creating new admin...");
      
      // Create new admin
      const hashedPassword = await bcrypt.hash("admin123", 10);
      const newAdmin = await Admin.create({
        username: "admin",
        password: hashedPassword,
        role: "SUPER_ADMIN",
        is_active: true,
      });
      console.log("✅ New admin created:", newAdmin.username);
    } else {
      console.log("✅ Admin found:", admin.username);
    }

    // Test password verification
    const testPassword = "admin123";
    const isPasswordValid = await bcrypt.compare(testPassword, admin.password);
    console.log(`Password verification: ${isPasswordValid ? '✅ Success' : '❌ Failed'}`);

    console.log("\n🎉 Login API test completed!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Test failed:", error.message);
    console.error("Full error:", error);
    process.exit(1);
  }
}

testLoginAPI();
