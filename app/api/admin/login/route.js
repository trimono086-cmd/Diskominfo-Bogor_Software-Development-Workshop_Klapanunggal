import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Admin, initializeDatabase } from "@/lib/sequelize";

// Ensure DB is initialized once per runtime
let dbInitialized = false;
const initDB = async () => {
  if (!dbInitialized) {
    await initializeDatabase();
    dbInitialized = true;
  }
};

export async function POST(request) {
  try {
    await initDB();
    const { email, password } = await request.json();
    
    console.log("🔐 Login attempt:", { email, password: password ? "***" : "empty" });

    // Validate input
    if (!email || !password) {
      console.log("❌ Validation failed: missing username or password");
      return NextResponse.json(
        { error: "Email dan password wajib diisi" },
        { status: 400 }
      );
    }

    // Find admin by email (restrict attributes to avoid missing columns like username/role)
    console.log("🔍 Searching for admin with email:", email);
    const admin = await Admin.findOne({
      where: { email },
      attributes: ["id", "email", "password"],
    });

    if (!admin) {
      console.log("❌ Admin not found for username:", username);
      return NextResponse.json(
        { error: "Email atau password salah" },
        { status: 401 }
      );
    }

    console.log("✅ Admin found:", { id: admin.id, email: admin.email });

    // Verify password
    console.log("🔐 Verifying password...");
    const isPasswordValid = await bcrypt.compare(password, admin.password);
    console.log("🔐 Password verification result:", isPasswordValid);
    
    if (!isPasswordValid) {
      console.log("❌ Password verification failed");
      return NextResponse.json(
        { error: "Email atau password salah" },
        { status: 401 }
      );
    }

    // Return success response (in production, you'd set a proper JWT token)
    console.log("✅ Login successful for admin:", admin.email);
    return NextResponse.json({
      success: true,
      message: "Login berhasil",
      admin: {
        id: admin.id,
        username: String(admin.email || "").split("@")[0] || undefined,
        email: admin.email,
        role: "ADMIN",
      },
    });
  } catch (error) {
    console.error("Login error:", error?.message || error, error?.stack || "");
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server" },
      { status: 500 }
    );
  }
}
