import { NextResponse } from "next/server";
import {
  Submission,
  NotificationLog,
  initializeDatabase,
} from "@/lib/sequelize";
import { sendStatusUpdateNotification } from "@/lib/notify/sicuba";
import { sendStatusUpdateEmail } from "@/lib/notify/email";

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

// Handle CORS preflight
export async function OPTIONS() {
  console.log("🔍 OPTIONS request received for status update");
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

// Handle PATCH - Update submission status
export async function PATCH(request, { params }) {
  console.log("🔍 PATCH request received for status update");
  console.log("🔍 Request method:", request.method);
  console.log("🔍 Request URL:", request.url);
  console.log("🔍 Params:", params);

  try {
    await initDB();

    const { id } = params;

    // Validate ID format (UUID v4-like) early
    if (!id || !/^[0-9a-fA-F-]{36}$/.test(id)) {
      return NextResponse.json(
        { message: "ID tidak valid" },
        { status: 400 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return NextResponse.json(
        { message: "Body request tidak valid (JSON)" },
        { status: 400 }
      );
    }

    const { status } = body || {};

    console.log("Updating submission:", id, "to status:", status);

    // Validation
    if (
      !status ||
      !["PENGAJUAN_BARU", "DIPROSES", "SELESAI", "DITOLAK"].includes(status)
    ) {
      return NextResponse.json(
        { message: "Status tidak valid" },
        { status: 400 }
      );
    }

    // Find submission
    const submission = await Submission.findByPk(id);
    if (!submission) {
      return NextResponse.json(
        { message: "Pengajuan tidak ditemukan" },
        { status: 404 }
      );
    }

    // Enforce forward-only status transitions
    const oldStatus = submission.status;
    const forwardMap = {
      PENGAJUAN_BARU: ["DIPROSES"],
      DIPROSES: ["SELESAI"],
      SELESAI: [],
      DITOLAK: [],
    };

    if (oldStatus === status) {
      return NextResponse.json(
        { message: "Status sudah sama" },
        { status: 400 }
      );
    }

    const allowedNext = forwardMap[oldStatus] || [];
    if (!allowedNext.includes(status)) {
      return NextResponse.json(
        {
          message: "Perubahan status tidak diperbolehkan (hanya maju)",
          current_status: oldStatus,
          requested_status: status,
          allowed_next: allowedNext,
        },
        { status: 400 }
      );
    }

    // Update status
    await submission.update({ status });

    console.log("Status updated successfully:", oldStatus, "->", status);

    // Send notifications (do not fail the request if notifications fail)
    const notificationPromises = [];

    try {
      const waResult = await sendStatusUpdateNotification(submission, status);
      notificationPromises.push(
        NotificationLog.create({
          submission_id: submission.id,
          channel: "WHATSAPP",
          send_status: waResult.success ? "SUCCESS" : "FAILED",
          payload: {
            to: submission.no_wa,
            status: status,
            result: waResult,
          },
        })
      );
    } catch (waErr) {
      console.error("Error sending WhatsApp notification:", waErr);
      notificationPromises.push(
        NotificationLog.create({
          submission_id: submission.id,
          channel: "WHATSAPP",
          send_status: "FAILED",
          payload: { error: String(waErr), status },
        })
      );
    }

    // Send email notification if email exists
    console.log(
      "📧 Checking email notification for submission:",
      submission.id
    );
    console.log("📧 Submission email:", submission.email);

    if (submission.email) {
      try {
        console.log("📧 Sending email notification to:", submission.email);
        const emailResult = await sendStatusUpdateEmail(submission, status);
        console.log("📧 Email result:", emailResult);

        notificationPromises.push(
          NotificationLog.create({
            submission_id: submission.id,
            channel: "EMAIL",
            send_status: emailResult.success ? "SUCCESS" : "FAILED",
            payload: {
              to: submission.email,
              status: status,
              result: emailResult,
            },
          })
        );
      } catch (emailErr) {
        console.error("Error sending email notification:", emailErr);
        notificationPromises.push(
          NotificationLog.create({
            submission_id: submission.id,
            channel: "EMAIL",
            send_status: "FAILED",
            payload: { error: String(emailErr), status },
          })
        );
      }
    } else {
      console.log("📧 No email address found for submission:", submission.id);
    }

    // Wait for all notification logs to be created
    await Promise.all(notificationPromises);

    console.log("All notifications processed successfully");

    return NextResponse.json({
      message: "Status berhasil diupdate",
      old_status: oldStatus,
      new_status: status,
      submission_id: submission.id,
    });
  } catch (error) {
    console.error("Error updating submission status:", error?.message || error, error?.stack || "");

    return NextResponse.json(
      {
        message: "Terjadi kesalahan internal server",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

// Handle GET - Not allowed
export async function GET() {
  console.log("🔍 GET request received for status update");
  return NextResponse.json(
    {
      message: "Method GET not allowed. Use PATCH to update status.",
      allowed_methods: ["PATCH", "OPTIONS"],
    },
    { status: 405 }
  );
}

// Handle POST - Not allowed
export async function POST() {
  console.log("🔍 POST request received for status update");
  return NextResponse.json(
    {
      message: "Method POST not allowed. Use PATCH to update status.",
      allowed_methods: ["PATCH", "OPTIONS"],
    },
    { status: 405 }
  );
}

// Handle PUT - Not allowed
export async function PUT() {
  console.log("🔍 PUT request received for status update");
  return NextResponse.json(
    {
      message: "Method PUT not allowed. Use PATCH to update status.",
      allowed_methods: ["PATCH", "OPTIONS"],
    },
    { status: 405 }
  );
}

// Handle DELETE - Not allowed
export async function DELETE() {
  console.log("🔍 DELETE request received for status update");
  return NextResponse.json(
    {
      message: "Method DELETE not allowed. Use PATCH to update status.",
      allowed_methods: ["PATCH", "OPTIONS"],
    },
    { status: 405 }
  );
}
