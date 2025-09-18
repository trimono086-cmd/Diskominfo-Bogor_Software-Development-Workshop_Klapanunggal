const bcrypt = require("bcryptjs");
const { Sequelize, DataTypes } = require("sequelize");
const path = require("path");

async function createDefaultAdmin() {
  try {
    console.log("🚀 Creating default admin user...");

    // Create Sequelize instance with SQLite fallback
    let sequelize;
    
    if (process.env.DATABASE_URL) {
      sequelize = new Sequelize(process.env.DATABASE_URL, {
        dialect: "postgres",
        logging: false,
      });
    } else {
      // Use SQLite as fallback
      const dbPath = path.join(__dirname, "..", "database.sqlite");
      sequelize = new Sequelize({
        dialect: "sqlite",
        storage: dbPath,
        logging: false,
      });
    }

    // Define Admin model (with email)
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
        email: {
          type: DataTypes.STRING,
          allowNull: false,
          unique: true,
          validate: {
            isEmail: true,
          },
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

    // Sync models to create tables if they don't exist
    await sequelize.sync({ alter: true });
    console.log("✅ Database models synchronized.");

    const DEFAULT_USERNAME = process.env.SEED_ADMIN_USERNAME || "admin";
    const DEFAULT_EMAIL = process.env.SEED_ADMIN_EMAIL || "admin@example.com";
    const DEFAULT_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "admin123";

    // Check if admin already exists (by email)
    const existingAdmin = await Admin.findOne({
      where: { email: DEFAULT_EMAIL },
    });

    if (existingAdmin) {
      console.log("✅ Admin user already exists");
      process.exit(0);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 10);

    // Create admin user
    const admin = await Admin.create({
      username: DEFAULT_USERNAME,
      email: DEFAULT_EMAIL,
      password: hashedPassword,
      role: "SUPER_ADMIN",
      is_active: true,
    });

    console.log("✅ Default admin user created successfully!");
    console.log(`📝 Username: ${DEFAULT_USERNAME}`);
    console.log(`📧 Email: ${DEFAULT_EMAIL}`);
    console.log(`🔑 Password: ${DEFAULT_PASSWORD}`);
    console.log("👤 Role: SUPER_ADMIN");

    process.exit(0);
  } catch (error) {
    console.error("❌ Failed to create admin user:", error.message);
    process.exit(1);
  }
}

createDefaultAdmin();
