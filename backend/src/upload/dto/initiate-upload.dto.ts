import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class InitiateUploadDto {
  @ApiProperty({
    description: 'Original filename with extension',
    example: 'document.pdf',
    maxLength: 255,
  })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  filename: string;

  @ApiProperty({
    description: 'MIME type of the file',
    example: 'application/pdf',
    enum: [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
  })
  @IsNotEmpty()
  @IsString()
  @Matches(
    /^(image\/(jpeg|png|gif|webp)|application\/(pdf|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)))$/,
  )
  contentType: string;
}

export class InitiateUploadResponseDto {
  @ApiProperty({
    description: 'Presigned URL for uploading the file to S3',
    example: 'https://s3.amazonaws.com/bucket/key?Signature=...&Expires=...',
  })
  uploadUrl: string;

  @ApiProperty({
    description: 'Unique identifier for the file',
    example: 'file_abc123...',
  })
  fileId: string;

  @ApiProperty({
    description: 'S3 object key where the file will be stored',
    example: 'userId/temp/timestamp-fileId.ext',
  })
  uploadKey: string;

  @ApiProperty({
    description: 'Expiration time of the presigned URL in seconds',
    example: 3600,
  })
  expiresIn: number;

  constructor(partial: Partial<InitiateUploadResponseDto>) {
    Object.assign(this, partial);
  }
}
