import { getEnv } from "@/lib/env";
import type { StorageAdapter } from "./interface";
import { LocalStorageDriver } from "./local.driver";
import { R2StorageDriver } from "./r2.driver";

let instance: StorageAdapter | null = null;

export function getStorageAdapter(): StorageAdapter {
  if (instance) return instance;
  const driver = getEnv().STORAGE_DRIVER;
  instance = driver === "r2" || driver === "s3" ? new R2StorageDriver() : new LocalStorageDriver();
  return instance;
}

export type { StorageAdapter, UploadPresignResult } from "./interface";
