export interface UploadPresignResult {
  uploadUrl: string;
  fileKey: string;
}

export interface StorageAdapter {
  getUploadPresignedUrl(
    key: string,
    contentType: string,
    maxSizeBytes: number
  ): Promise<UploadPresignResult>;
  getDownloadSignedUrl(key: string, expiresInSec?: number): Promise<string>;
  deleteFile(key: string): Promise<void>;
}
