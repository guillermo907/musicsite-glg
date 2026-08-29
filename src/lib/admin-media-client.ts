import type { AdminMediaAsset } from "./admin-media-types";
import {
  loadHostgatorMedia,
  uploadHostgatorMedia,
} from "./hostgator-api";

type UploadProgress = (percentage: number) => void;

export function loadAdminMedia(): Promise<AdminMediaAsset[]> {
  return loadHostgatorMedia();
}

export function uploadAdminMedia(
  file: File,
  onProgress: UploadProgress,
): Promise<AdminMediaAsset> {
  return uploadHostgatorMedia(file, onProgress);
}
