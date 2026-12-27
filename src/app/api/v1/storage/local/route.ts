import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  readLocalStorageFile,
  verifyLocalStorageSignature,
  writeLocalStorageFile,
} from "@/lib/adapters/storage/local.driver";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/rbac";

const MAX_LOCAL_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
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

const uploadQuerySchema = z.object({
  key: z.string().min(1),
  op: z.literal("upload"),
  exp: z.coerce.number().int().positive(),
  ct: z.string().min(1),
  max: z.coerce.number().int().positive().max(MAX_LOCAL_UPLOAD_BYTES),
  sig: z.string().min(16),
});

const downloadQuerySchema = z.object({
  key: z.string().min(1),
  op: z.literal("download"),
  exp: z.coerce.number().int().positive(),
  sig: z.string().min(16),
});

function inferMimeType(fileKey: string): string {
  const ext = path.extname(fileKey).toLowerCase();
  switch (ext) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    case ".svg":
      return "image/svg+xml";
    case ".pdf":
      return "application/pdf";
    case ".mp4":
      return "video/mp4";
    case ".webm":
      return "video/webm";
    case ".zip":
      return "application/zip";
    default:
      return "application/octet-stream";
  }
}

export async function PUT(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 40,
    windowSec: 60,
    keyPrefix: "storage:local:put",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const sp = req.nextUrl.searchParams;
    const parsed = uploadQuerySchema.parse({
      key: sp.get("key") ?? "",
      op: sp.get("op") ?? "",
      exp: sp.get("exp") ?? "",
      ct: sp.get("ct") ?? "",
      max: sp.get("max") ?? "",
      sig: sp.get("sig") ?? "",
    });

    const isValid = verifyLocalStorageSignature({
      key: parsed.key,
      op: "upload",
      exp: parsed.exp,
      ct: parsed.ct,
      max: parsed.max,
      sig: parsed.sig,
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid or expired upload signature" },
        { status: 403, headers: rl.headers }
      );
    }

    if (!ALLOWED_UPLOAD_MIME_TYPES.has(parsed.ct.toLowerCase())) {
      return NextResponse.json(
        { error: "Disallowed MIME type" },
        { status: 400, headers: rl.headers }
      );
    }

    const reqContentType = req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    if (
      reqContentType &&
      reqContentType !== "application/octet-stream" &&
      reqContentType !== parsed.ct.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "Content-Type header does not match signed upload MIME type" },
        { status: 400, headers: rl.headers }
      );
    }

    const arrayBuffer = await req.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.byteLength === 0) {
      return NextResponse.json(
        { error: "Empty file upload rejected" },
        { status: 400, headers: rl.headers }
      );
    }

    const effectiveMax = Math.min(parsed.max, MAX_LOCAL_UPLOAD_BYTES);
    if (buffer.byteLength > effectiveMax) {
      return NextResponse.json(
        { error: `File exceeds maximum allowed size of ${effectiveMax} bytes` },
        { status: 413, headers: rl.headers }
      );
    }

    await writeLocalStorageFile(parsed.key, buffer);

    return NextResponse.json(
      { ok: true, fileKey: parsed.key, size: buffer.byteLength },
      { status: 200, headers: rl.headers }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(req, {
    limit: 120,
    windowSec: 60,
    keyPrefix: "storage:local:get",
  });
  if (!rl.allowed && rl.response) return rl.response;

  try {
    const sp = req.nextUrl.searchParams;
    const parsed = downloadQuerySchema.parse({
      key: sp.get("key") ?? "",
      op: sp.get("op") ?? "",
      exp: sp.get("exp") ?? "",
      sig: sp.get("sig") ?? "",
    });

    const isValid = verifyLocalStorageSignature({
      key: parsed.key,
      op: "download",
      exp: parsed.exp,
      sig: parsed.sig,
    });

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid or expired download signature" },
        { status: 403, headers: rl.headers }
      );
    }

    let data: Buffer;
    try {
      data = await readLocalStorageFile(parsed.key);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
        return NextResponse.json(
          { error: "File not found" },
          { status: 404, headers: rl.headers }
        );
      }
      throw err;
    }

    const contentType = inferMimeType(parsed.key);
    const headers: Record<string, string> = {
      ...rl.headers,
      "Content-Type": contentType,
      "Content-Length": String(data.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    };

    if (contentType === "image/svg+xml") {
      headers["Content-Security-Policy"] = "sandbox";
    }

    return new NextResponse(new Uint8Array(data), {
      status: 200,
      headers,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
