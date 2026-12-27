import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getEnv } from "@/lib/env";
import type { StorageAdapter, UploadPresignResult } from "./interface";

export class R2StorageDriver implements StorageAdapter {
  private client: S3Client;
  private bucket: string;

  constructor() {
    const env = getEnv();
    if (!env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY || !env.R2_BUCKET_NAME) {
      throw new Error(
        "R2/S3 storage driver requires R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME"
      );
    }

    const endpoint =
      env.STORAGE_DRIVER === "r2"
        ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
        : env.S3_ENDPOINT;

    this.bucket = env.R2_BUCKET_NAME;
    this.client = new S3Client({
      region: env.S3_REGION || "auto",
      endpoint,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      },
    });
  }

  async getUploadPresignedUrl(
    key: string,
    contentType: string,
    maxSizeBytes: number
  ): Promise<UploadPresignResult> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: maxSizeBytes > 0 ? undefined : undefined,
      Metadata: {
        "max-size-bytes": String(maxSizeBytes),
      },
    });
    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: 600 });
    return { uploadUrl, fileKey: key };
  }

  async getDownloadSignedUrl(key: string, expiresInSec = 900): Promise<string> {
    if (key.startsWith("/demo-assets/") || key.startsWith("https://")) {
      return key;
    }
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSec });
  }

  async deleteFile(key: string): Promise<void> {
    if (key.startsWith("/demo-assets/") || key.startsWith("https://")) return;
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      })
    );
  }
}
