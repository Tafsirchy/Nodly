import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getAuthSecret, getEnv } from "@/lib/env";
import type { StorageAdapter, UploadPresignResult } from "./interface";

const LOCAL_STORAGE_ROOT =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "nodly-local-storage")
    : path.resolve(process.cwd(), ".local-storage");

export function resolveSafeLocalPath(fileKey: string): string {
  const normalized = fileKey.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0")) {
    throw new Error("Invalid storage key: path traversal detected");
  }
  const resolved = path.resolve(LOCAL_STORAGE_ROOT, normalized);
  if (!resolved.startsWith(LOCAL_STORAGE_ROOT + path.sep) && resolved !== LOCAL_STORAGE_ROOT) {
    throw new Error("Invalid storage key: escaped storage root");
  }
  return resolved;
}

function signPayload(payload: string): string {
  return crypto.createHmac("sha256", getAuthSecret()).update(payload).digest("hex");
}

export function verifyLocalStorageSignature(params: {
  key: string;
  op: "upload" | "download";
  exp: number;
  ct?: string;
  max?: number;
  sig: string;
}): boolean {
  if (!Number.isFinite(params.exp) || Date.now() > params.exp * 1000) {
    return false;
  }
  const canonical =
    params.op === "upload"
      ? `upload:${params.key}:${params.exp}:${params.ct ?? ""}:${params.max ?? 0}`
      : `download:${params.key}:${params.exp}`;
  const expected = signPayload(canonical);
  const sigBuf = Buffer.from(params.sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export class LocalStorageDriver implements StorageAdapter {
  async getUploadPresignedUrl(
    key: string,
    contentType: string,
    maxSizeBytes: number
  ): Promise<UploadPresignResult> {
    resolveSafeLocalPath(key);
    const exp = Math.floor(Date.now() / 1000) + 600; // 10 min
    const canonical = `upload:${key}:${exp}:${contentType}:${maxSizeBytes}`;
    const sig = signPayload(canonical);
    const qs = new URLSearchParams({
      key,
      op: "upload",
      exp: String(exp),
      ct: contentType,
      max: String(maxSizeBytes),
      sig,
    });
    const base = getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    return {
      uploadUrl: `${base}/api/v1/storage/local?${qs.toString()}`,
      fileKey: key,
    };
  }

  async getDownloadSignedUrl(key: string, expiresInSec = 900): Promise<string> {
    // Allow public seeded demo assets under /demo-assets/ to resolve directly
    if (key.startsWith("/demo-assets/") || key.startsWith("https://")) {
      return key;
    }
    resolveSafeLocalPath(key);
    const exp = Math.floor(Date.now() / 1000) + expiresInSec;
    const canonical = `download:${key}:${exp}`;
    const sig = signPayload(canonical);
    const qs = new URLSearchParams({
      key,
      op: "download",
      exp: String(exp),
      sig,
    });
    return `/api/v1/storage/local?${qs.toString()}`;
  }

  async deleteFile(key: string): Promise<void> {
    if (key.startsWith("/demo-assets/") || key.startsWith("https://")) return;
    const target = resolveSafeLocalPath(key);
    try {
      await fs.unlink(target);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        throw err;
      }
    }
  }
}

export async function writeLocalStorageFile(key: string, data: Buffer): Promise<void> {
  const target = resolveSafeLocalPath(key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, data);
}

export async function readLocalStorageFile(key: string): Promise<Buffer> {
  const target = resolveSafeLocalPath(key);
  return fs.readFile(target);
}
