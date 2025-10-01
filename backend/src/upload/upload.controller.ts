import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  BadRequestException,
  NotFoundException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { UploadService, FileInfo, ListFilesResponse } from './upload.service';
import {
  InitiateUploadDto,
  InitiateUploadResponseDto,
} from './dto/initiate-upload.dto';
import {
  CurrentUser,
  type UserPrincipal,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt.guard';

@ApiTags('Upload')
@ApiBearerAuth()
@Controller('upload')
@UseGuards(JwtAuthGuard)
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post('initiate')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Initiate file upload',
    description:
      'Generate a presigned URL for direct file upload to S3. The returned URL is valid for 1 hour.',
  })
  @ApiBody({
    type: InitiateUploadDto,
  })
  @ApiResponse({
    status: 201,
    description: 'Presigned URL generated successfully',
    type: InitiateUploadResponseDto,
  })
  async initiateUpload(
    @CurrentUser() user: UserPrincipal,
    @Body() dto: InitiateUploadDto,
  ) {
    return await this.uploadService.initiateUpload(dto, user);
  }
}
