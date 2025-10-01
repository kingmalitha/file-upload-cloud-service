export class UploadFileMetadataDto {
  userId: string;
  fileId: string;
  filename: string;
  contentType: string;
  uploadKey: string;
  status: 'pending' | 'processed' | 'failed';
  uploadedAt: number;
  createdAt: string;
  expiresAt: number;
}
