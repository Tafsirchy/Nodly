import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStorageAdapter } from "@/lib/adapters/storage";
import { enforceRateLimit } from "@/lib/rate-limit";
import { AuthError, handleApiError, requireAuth } from "@/lib/rbac";
import { sanitizeStorageKeySegment } from "@/lib/security";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "application/pdf",
  "video/mp4",
  "video/webm",
  "application/zip",
]);

const presignSchema = z.object({
  fileName: z.string().trim().min(1, "fileName is required").max(200),
  contentType: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine(
      (ct) => ALLOWED_MIME_TYPES.has(ct.toLowerCase()),
      "Unsupported file type. Allowed: PNG, JPEG, WEBP, GIF, SVG, PDF, MP4, WEBM, ZIP."
    ),
  fileSize: z.coerce
    .number()
    .int()
    .positive()
    .max(MAX_UPLOAD_BYTES, "File size exceeds 25MB limit")
    .default(10 * 1024 * 1024),
  folder: z.enum(["deliverables", "proofs", "branding"]).default("deliverables"),
});

export async function POST(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 30,
    windowSec: 60,
    keyPrefix: "storage:presign",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const ctx = await requireAuth(req.headers);
    const body: unknown = await req.json();
    const parsed = presignSchema.parse(body);

    if (ctx.role === "CLIENT" && parsed.folder !== "proofs") {
      throw new AuthError(
        "Forbidden: clients may only upload payment proofs",
        403,
        "FORBIDDEN"
      );
    }

    if (
      parsed.folder === "branding" &&
      ctx.role !== "OWNER" &&
      ctx.role !== "ADMIN"
    ) {
      throw new AuthError(
        "Forbidden: only workspace admins may upload branding assets",
        403,
        "FORBIDDEN"
      );
    }

    const safeName = sanitizeStorageKeySegment(parsed.fileName) || "upload.bin";
    const fileKey = `${ctx.workspace.id}/${parsed.folder}/${Date.now()}-${safeName}`;
    const normalizedContentType = parsed.contentType.toLowerCase();
    const maxSizeBytes = Math.min(MAX_UPLOAD_BYTES, Math.max(parsed.fileSize, 1024));

    const storage = getStorageAdapter();
    const [{ uploadUrl }, downloadUrl] = await Promise.all([
      storage.getUploadPresignedUrl(fileKey, normalizedContentType, maxSizeBytes),
      storage.getDownloadSignedUrl(fileKey),
    ]);

    return NextResponse.json(
      {
        uploadUrl,
        fileKey,
        downloadUrl,
      },
      { status: 200, headers: rl.headers }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
