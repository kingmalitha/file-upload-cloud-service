import { Injectable, Logger } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const UPLOADS_BUCKET =
  `${process.env.PROJECT_NAME}-${process.env.ENVIRONMENT}-uploads` ||
  'file-upload-cloud-service-dev-uploads';
const ASSETS_BUCKET =
  `${process.env.PROJECT_NAME}-${process.env.ENVIRONMENT}-assets` ||
  'file-upload-cloud-service-dev-assets';

@Injectable()
export class AwsS3Service {
  private readonly logger = new Logger(AwsS3Service.name);
  private s3Client: S3Client;

  constructor() {
    const region = process.env.AWS_REGION || 'ap-southeast-1';
    this.s3Client = new S3Client({ region });
  }

  /**
   * Generate a presigned URL for direct file upload
   */
  async generatePresignedUploadUrl(
    uploadKey: string,
    contentType: string,
    metadata?: Record<string, string>,
  ): Promise<string> {
    return this.generatePresignedUrl(
      UPLOADS_BUCKET,
      uploadKey,
      contentType,
      metadata,
    );
  }

  /**
   * Upload file directly to S3
   * Used by backend server to upload processed files to assets bucket
   */
  async uploadFile(
    key: string,
    fileBody: Buffer | Uint8Array,
    contentType: string,
    metadata?: Record<string, string>,
  ): Promise<void> {
    await this.putObject(ASSETS_BUCKET, key, fileBody, contentType, metadata);
  }

  /**
   * Generic method to generate presigned URLs for any bucket
   * Private: only exposing specific bucket operations publicly
   */
  private async generatePresignedUrl(
    bucketName: string,
    key: string,
    contentType: string,
    metadata?: Record<string, string>,
  ): Promise<string> {
    try {
      const putObjectCommand = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        ContentType: contentType,
        Metadata: metadata,
      });

      const presignedUrl = await getSignedUrl(this.s3Client, putObjectCommand, {
        expiresIn: 3600, // 1 hour
      });

      this.logger.debug(
        `Generated presigned URL for bucket ${bucketName}, key: ${key}`,
      );
      return presignedUrl;
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned URL for bucket ${bucketName}: ${error.message}`,
      );
      throw new Error('Failed to generate presigned URL');
    }
  }

  /**
   * Generic method to upload file to any bucket
   * Private: only exposing specific bucket operations publicly
   */
  private async putObject(
    bucketName: string,
    key: string,
    fileBody: Buffer | Uint8Array,
    contentType: string,
    metadata?: Record<string, string>,
  ): Promise<void> {
    try {
      const putObjectCommand = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: fileBody,
        ContentType: contentType,
        Metadata: metadata,
      });

      await this.s3Client.send(putObjectCommand);

      this.logger.debug(`Uploaded file to bucket ${bucketName}, key: ${key}`);
    } catch (error) {
      this.logger.error(
        `Failed to upload file to bucket ${bucketName}: ${error.message}`,
      );
      throw new Error('Failed to upload file');
    }
  }

  /**
   * Generic method to get presigned read URL for any bucket
   * Can be extended for public asset access
   */
  private async generatePresignedReadUrl(
    bucketName: string,
    key: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    try {
      const getObjectCommand = new GetObjectCommand({
        Bucket: bucketName,
        Key: key,
      });

      const presignedUrl = await getSignedUrl(this.s3Client, getObjectCommand, {
        expiresIn,
      });

      this.logger.debug(
        `Generated presigned read URL for bucket ${bucketName}, key: ${key}`,
      );
      return presignedUrl;
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned read URL for bucket ${bucketName}: ${error.message}`,
      );
      throw new Error('Failed to generate presigned read URL');
    }
  }
}
