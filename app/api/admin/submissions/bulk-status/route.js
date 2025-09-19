import { NextResponse } from "next/server";
import {
  Submission,
  NotificationLog,
  initializeDatabase,
} from "@/lib/sequelize";
import { Op } from "sequelize";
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
  console.log("🔍 OPTIONS request received for bulk status update");
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

// Handle PATCH - Bulk update submission status
export async function PATCH(request) {
  console.log("🔍 PATCH request received for bulk status update");

  try {
    await initDB();

    let body;
    try {
      body = await request.json();
    } catch (e) {
      return NextResponse.json(
        { message: "Body request tidak valid (JSON)" },
        { status: 400 }
      );
    }

    const { submissionIds, status, filterCriteria } = body || {};

    console.log("Bulk updating submissions:", submissionIds, "to status:", status);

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

    // Determine which submissions to update
    let submissionsToUpdate = [];
    
    if (submissionIds && submissionIds.length > 0) {
      // Update specific submissions by ID
      submissionsToUpdate = await Submission.findAll({
        where: {
          id: submissionIds
        }
      });
    } else if (filterCriteria) {
      // Update submissions based on filter criteria
      const { statusFilter, dateFrom, dateTo, jenisLayanan } = filterCriteria;
      
      let whereClause = {};
      
      if (statusFilter && statusFilter !== "ALL") {
        whereClause.status = statusFilter;
      }
      
      if (jenisLayanan && jenisLayanan !== "ALL") {
        whereClause.jenis_layanan = jenisLayanan;
      }
      
      if (dateFrom || dateTo) {
        whereClause.created_at = {};
        if (dateFrom) {
          whereClause.created_at[Op.gte] = new Date(dateFrom);
        }
        if (dateTo) {
          whereClause.created_at[Op.lte] = new Date(dateTo);
        }
      }
      
      submissionsToUpdate = await Submission.findAll({
        where: whereClause
      });
    } else {
      return NextResponse.json(
        { message: "Harus menyediakan submissionIds atau filterCriteria" },
        { status: 400 }
      );
    }

    if (submissionsToUpdate.length === 0) {
      return NextResponse.json(
        { message: "Tidak ada pengajuan yang ditemukan untuk diupdate" },
        { status: 404 }
      );
    }

    // Validate status transitions for all submissions
    const forwardMap = {
      PENGAJUAN_BARU: ["DIPROSES"],
      DIPROSES: ["SELESAI"],
      SELESAI: [],
      DITOLAK: [],
    };

    const invalidTransitions = [];
    const validSubmissions = [];

    for (const submission of submissionsToUpdate) {
      const oldStatus = submission.status;
      
      if (oldStatus === status) {
        invalidTransitions.push({
          id: submission.id,
          tracking_code: submission.tracking_code,
          nama: submission.nama,
          reason: "Status sudah sama"
        });
        continue;
      }

      const allowedNext = forwardMap[oldStatus] || [];
      if (!allowedNext.includes(status)) {
        invalidTransitions.push({
          id: submission.id,
          tracking_code: submission.tracking_code,
          nama: submission.nama,
          reason: "Perubahan status tidak diperbolehkan",
          current_status: oldStatus,
          requested_status: status,
          allowed_next: allowedNext
        });
        continue;
      }

      validSubmissions.push(submission);
    }

    // If there are invalid transitions, return them but still process valid ones
    if (invalidTransitions.length > 0 && validSubmissions.length === 0) {
      return NextResponse.json(
        {
          message: "Semua pengajuan memiliki transisi status yang tidak valid",
          invalid_transitions: invalidTransitions,
          total_checked: submissionsToUpdate.length,
          valid_count: 0,
          invalid_count: invalidTransitions.length
        },
        { status: 400 }
      );
    }

    // Update valid submissions
    const updatePromises = validSubmissions.map(submission => 
      submission.update({ status })
    );

    await Promise.all(updatePromises);

    console.log(`Successfully updated ${validSubmissions.length} submissions to status: ${status}`);

    // Send notifications for all updated submissions (do not fail the request if notifications fail)
    const notificationPromises = [];

    for (const submission of validSubmissions) {
      // WhatsApp notification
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
        console.error(`Error sending WhatsApp notification for submission ${submission.id}:`, waErr);
        notificationPromises.push(
          NotificationLog.create({
            submission_id: submission.id,
            channel: "WHATSAPP",
            send_status: "FAILED",
            payload: { error: String(waErr), status },
          })
        );
      }

      // Email notification if email exists
      if (submission.email) {
        try {
          const emailResult = await sendStatusUpdateEmail(submission, status);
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
          console.error(`Error sending email notification for submission ${submission.id}:`, emailErr);
          notificationPromises.push(
            NotificationLog.create({
              submission_id: submission.id,
              channel: "EMAIL",
              send_status: "FAILED",
              payload: { error: String(emailErr), status },
            })
          );
        }
      }
    }

    // Wait for all notification logs to be created
    await Promise.all(notificationPromises);

    console.log("All bulk notifications processed successfully");

    return NextResponse.json({
      message: "Bulk status update berhasil",
      new_status: status,
      total_checked: submissionsToUpdate.length,
      valid_count: validSubmissions.length,
      invalid_count: invalidTransitions.length,
      invalid_transitions: invalidTransitions,
      updated_submissions: validSubmissions.map(s => ({
        id: s.id,
        tracking_code: s.tracking_code,
        nama: s.nama,
        old_status: s.status,
        new_status: status
      }))
    });

  } catch (error) {
    console.error("Error in bulk status update:", error?.message || error, error?.stack || "");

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
  console.log("🔍 GET request received for bulk status update");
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
  console.log("🔍 POST request received for bulk status update");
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
  console.log("🔍 PUT request received for bulk status update");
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
  console.log("🔍 DELETE request received for bulk status update");
  return NextResponse.json(
    {
      message: "Method DELETE not allowed. Use PATCH to update status.",
      allowed_methods: ["PATCH", "OPTIONS"],
    },
    { status: 405 }
  );
}
