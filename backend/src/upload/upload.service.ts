import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { UserPrincipal } from 'src/common/decorators/current-user.decorator';
import {
  InitiateUploadDto,
  InitiateUploadResponseDto,
} from './dto/initiate-upload.dto';
import { AwsS3Service } from '../aws/s3.service';
import { AwsDynamoDbService } from '../aws/dynamodb.service';

export interface FileInfo {
  fileId: string;
  filename: string;
  contentType: string;
  status: string;
  urls: Record<string, string>;
  uploadedAt: number;
  processedAt?: number;
}

export interface UserFile {
  fileId: string;
  filename: string;
  contentType: string;
  status: string;
  uploadedAt: number;
  thumbnailUrl: string | null;
}

export interface ListFilesResponse {
  files: UserFile[];
  lastKey?: Record<string, any>;
  hasMore: boolean;
}

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(
    private readonly s3Service: AwsS3Service,
    private readonly dynamoDbService: AwsDynamoDbService,
  ) {
    this.logger.log('Upload service initialized');
  }

  /**
   * Initiate file upload by generating presigned URL and saving metadata
   */
  async initiateUpload(
    dto: InitiateUploadDto,
    user: UserPrincipal,
  ): Promise<InitiateUploadResponseDto> {
    // Generate unique file ID
    const fileId = `file_${crypto.randomBytes(16).toString('hex')}`;
    const timestamp = Date.now();
    const ext = dto.filename.split('.').pop();
    const safeFilename = this.sanitizeFilename(dto.filename);

    // Create upload key: {userId}/temp/{timestamp}-{fileId}.{ext}
    const uploadKey = `${user.id}/temp/${timestamp}-${fileId}.${ext}`;

    try {
      // Generate presigned URL from S3 service
      const presignedUrl = await this.s3Service.generatePresignedUploadUrl(
        uploadKey,
        dto.contentType,
        {
          'original-filename': safeFilename,
          'user-id': user.id,
        },
      );

      // Save metadata to DynamoDB
      await this.dynamoDbService.saveUploadMetadata({
        userId: user.id,
        fileId,
        filename: safeFilename,
        contentType: dto.contentType,
        uploadKey,
        status: 'pending',
        uploadedAt: timestamp,
        createdAt: new Date().toISOString(),
        expiresAt: timestamp + 24 * 60 * 60 * 1000, // 24 hours
      });

      this.logger.log(`Initiated upload for user ${user.id}, file ${fileId}`);

      return new InitiateUploadResponseDto({
        uploadUrl: presignedUrl,
        fileId,
        uploadKey,
        expiresIn: 3600,
      });
    } catch (error) {
      this.logger.error(`Failed to initiate upload: ${error.message}`);
      throw error;
    }
  }

  /**
   * Sanitize filename to prevent security issues
   */
  private sanitizeFilename(filename: string): string {
    return filename.replace(/[^a-zA-Z0-9._-]/g, '_').substring(0, 255);
  }
}
