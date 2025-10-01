import { Module } from '@nestjs/common';
import { AwsS3Service } from './s3.service';
import { AwsDynamoDbService } from './dynamodb.service';

@Module({
  providers: [AwsS3Service, AwsDynamoDbService],
  exports: [AwsS3Service, AwsDynamoDbService],
})
export class AwsModule {}
