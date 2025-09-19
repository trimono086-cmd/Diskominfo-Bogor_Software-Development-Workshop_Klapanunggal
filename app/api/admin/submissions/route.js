import { NextResponse } from "next/server";
import { Submission, initializeDatabase } from "@/lib/sequelize";
import { Op } from "sequelize";

// Force dynamic rendering for this route
export const dynamic = 'force-dynamic';

// Initialize database on first request
let dbInitialized = false;
const initDB = async () => {
  if (!dbInitialized) {
    await initializeDatabase();
    dbInitialized = true;
  }
};

export async function GET(request) {
  try {
    await initDB();

    // In a real application, you would verify admin authentication here
    // For workshop purposes, we'll skip authentication

    // Parse query parameters (search and sorting)
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim() || "";
    const sort = (url.searchParams.get("sort") || "createdAt").toString();
    const dirParam = (url.searchParams.get("dir") || "desc").toLowerCase();
    const dir = dirParam === "asc" ? "ASC" : "DESC";

    // Legacy cache-busting params (kept for compatibility)
    const queryTimestamp = url.searchParams.get("t");
    const queryRandom = url.searchParams.get("r");
    const queryForce = url.searchParams.get("force");
    const queryCacheBuster = url.searchParams.get("cb");

    // Force fresh data dengan multiple strategies
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    const forceRefresh = Date.now();

    console.log(
      `[${new Date().toISOString()}] Fetching submissions with force refresh: ${timestamp}-${random}-${forceRefresh}`
    );
    console.log(
      `[${new Date().toISOString()}] Query params: t=${queryTimestamp}, r=${queryRandom}, force=${queryForce}, cb=${queryCacheBuster}`
    );

    // Inspect actual table columns to maintain compatibility with existing schemas
    const qi = Submission.sequelize.getQueryInterface();
    const columns = await qi.describeTable("submissions");
    const hasEmailColumn = !!columns.email;
    const hasCreatedAtSnake = !!columns.created_at;
    const hasCreatedAtCamel = !!columns.createdAt;
    const createdAtColumn = hasCreatedAtSnake ? "created_at" : (hasCreatedAtCamel ? "createdAt" : "created_at");

    // Build WHERE clause for search
    const where = {};
    const dialect = Submission.sequelize.getDialect();
    const likeOp = dialect === "postgres" ? Op.iLike : Op.like;
    if (q) {
      const likeValue = `%${q}%`;
      const orConds = [
        { nama: { [likeOp]: likeValue } },
        { tracking_code: { [likeOp]: likeValue } },
      ];
      if (hasEmailColumn) {
        orConds.push({ email: { [likeOp]: likeValue } });
      }
      where[Op.or] = orConds;
    }

    // Map sort fields
    let orderField = createdAtColumn;
    if (sort === "status") {
      orderField = "status";
    } else if (sort === "createdAt") {
      orderField = createdAtColumn;
    }

    const submissions = await Submission.findAll({
      where,
      order: [[orderField, dir]],
      // Return plain objects to ensure JSON serialization works
      raw: true,
      logging: console.log,
    });

    console.log(
      `[${new Date().toISOString()}] Found ${submissions.length} submissions`
    );
    if (submissions.length > 0) {
      console.log(
        `[${new Date().toISOString()}] Latest submission: ${
          submissions[0].tracking_code
        } (${submissions[0].status})`
      );
    }

    // Vercel-specific no-cache headers
    const response = NextResponse.json(submissions);

    // Ultra-aggressive cache control
    response.headers.set(
      "Cache-Control",
      "no-cache, no-store, must-revalidate, private, max-age=0, s-maxage=0, stale-while-revalidate=0"
    );
    response.headers.set("Pragma", "no-cache");
    response.headers.set("Expires", "0");
    response.headers.set("Clear-Site-Data", '"cache"');

    // Vercel-specific headers
    response.headers.set("Surrogate-Control", "no-store");
    response.headers.set("CDN-Cache-Control", "no-cache");
    response.headers.set("Vercel-CDN-Cache-Control", "no-cache");
    response.headers.set("X-Vercel-Cache", "MISS");

    // Force fresh response dengan dynamic values dan query params
    response.headers.set("Last-Modified", new Date().toUTCString());
    response.headers.set(
      "ETag",
      `"${timestamp}-${random}-${forceRefresh}-${queryTimestamp}-${queryRandom}"`
    );
    response.headers.set("X-Response-Time", `${Date.now()}`);
    response.headers.set(
      "X-Cache-Buster",
      `${timestamp}-${random}-${queryCacheBuster}`
    );
    response.headers.set("X-Force-Refresh", "true");
    response.headers.set(
      "X-Query-Params",
      `${queryTimestamp}-${queryRandom}-${queryForce}`
    );

    return response;
  } catch (error) {
    console.error("Error fetching submissions:", error?.message || error, error?.stack || "");

    const errorResponse = NextResponse.json(
      { message: "Terjadi kesalahan internal server" },
      { status: 500 }
    );

    // Same headers for errors
    errorResponse.headers.set(
      "Cache-Control",
      "no-cache, no-store, must-revalidate, private"
    );
    errorResponse.headers.set("Pragma", "no-cache");
    errorResponse.headers.set("Expires", "0");
    errorResponse.headers.set("Surrogate-Control", "no-store");
    errorResponse.headers.set("CDN-Cache-Control", "no-cache");

    return errorResponse;
  }
}
