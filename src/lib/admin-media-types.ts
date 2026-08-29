import type { AdminMediaKind } from "./media-upload-validation";

export type AdminMediaAsset = {
  id: string;
  kind: AdminMediaKind;
  url: string;
  pathname: string;
  filename: string;
  originalName: string;
  contentType: string;
  size: number;
  title: string;
  uploadedAt: string;
};
