import { Injectable, Logger } from '@nestjs/common';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  QueryCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { UploadFileMetadataDto } from './dto/dynamodb.dto';

const UPLOAD_METADATA_TABLE =
  process.env.METADATA_TABLE || 'file-upload-cloud-service-dev-metadata';

@Injectable()
export class AwsDynamoDbService {
  private readonly logger = new Logger(AwsDynamoDbService.name);
  private dynamoDbClient: DynamoDBDocumentClient;

  constructor() {
    const region = process.env.AWS_REGION || 'ap-southeast-1';
    const ddbClient = new DynamoDBClient({ region });
    this.dynamoDbClient = DynamoDBDocumentClient.from(ddbClient);
  }

  /**
   * Save file upload metadata to the metadata table
   */
  async saveUploadMetadata(metadata: UploadFileMetadataDto): Promise<void> {
    await this.saveToTable(UPLOAD_METADATA_TABLE, metadata);
  }

  /**
   * Generic method to save data to any DynamoDB table
   * Allows flexibility for saving to multiple tables
   */
  private async saveToTable(
    tableName: string,
    item: Record<string, any>,
  ): Promise<void> {
    try {
      await this.dynamoDbClient.send(
        new PutCommand({
          TableName: tableName,
          Item: item,
        }),
      );
      this.logger.debug(
        `Saved item to table ${tableName}: ${item.fileId || item.id}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to save to table ${tableName}: ${error.message}`,
      );
      throw new Error(`Failed to save to ${tableName}`);
    }
  }

  /**
   * Get file metadata from the metadata table
   */
  async getUploadMetadata(
    userId: string,
    fileId: string,
  ): Promise<UploadFileMetadataDto | null> {
    return this.getFromTable<UploadFileMetadataDto>(UPLOAD_METADATA_TABLE, {
      userId,
      fileId,
    });
  }

  /**
   * Generic method to get data from any DynamoDB table
   */
  private async getFromTable<T>(
    tableName: string,
    key: Record<string, any>,
  ): Promise<T | null> {
    try {
      const result = await this.dynamoDbClient.send(
        new GetCommand({
          TableName: tableName,
          Key: key,
        }),
      );

      if (!result.Item) {
        return null;
      }

      this.logger.debug(`Retrieved item from table ${tableName}`);
      return result.Item as T;
    } catch (error) {
      this.logger.error(
        `Failed to get from table ${tableName}: ${error.message}`,
      );
      throw new Error(`Failed to get from ${tableName}`);
    }
  }

  /**
   * Delete file metadata from the metadata table
   */
  async deleteUploadMetadata(userId: string, fileId: string): Promise<void> {
    await this.deleteFromTable(UPLOAD_METADATA_TABLE, {
      userId,
      fileId,
    });
  }

  /**
   * Generic method to delete data from any DynamoDB table
   */
  private async deleteFromTable(
    tableName: string,
    key: Record<string, any>,
  ): Promise<void> {
    try {
      await this.dynamoDbClient.send(
        new DeleteCommand({
          TableName: tableName,
          Key: key,
        }),
      );

      this.logger.debug(`Deleted item from table ${tableName}`);
    } catch (error) {
      this.logger.error(
        `Failed to delete from table ${tableName}: ${error.message}`,
      );
      throw new Error(`Failed to delete from ${tableName}`);
    }
  }

  /**
   * List user files with pagination from the metadata table
   */
  async listUploadMetadata(
    userId: string,
    limit: number = 50,
    lastKey?: Record<string, any>,
  ): Promise<{
    items: UploadFileMetadataDto[];
    lastKey?: Record<string, any>;
  }> {
    return this.queryFromTable<UploadFileMetadataDto>(
      UPLOAD_METADATA_TABLE,
      'userId = :userId',
      {
        ':userId': userId,
      },
      {
        limit,
        lastKey,
        scanIndexForward: false,
      },
    );
  }

  /**
   * Generic method to query data from any DynamoDB table
   */
  private async queryFromTable<T>(
    tableName: string,
    keyCondition: string,
    expressionAttributeValues: Record<string, any>,
    options: {
      limit?: number;
      lastKey?: Record<string, any>;
      scanIndexForward?: boolean;
    } = {},
  ): Promise<{
    items: T[];
    lastKey?: Record<string, any>;
  }> {
    try {
      const params: any = {
        TableName: tableName,
        KeyConditionExpression: keyCondition,
        ExpressionAttributeValues: expressionAttributeValues,
        ScanIndexForward: options.scanIndexForward ?? false,
        Limit: Math.min(options.limit || 50, 100), // Max 100
      };

      if (options.lastKey) {
        params.ExclusiveStartKey = options.lastKey;
      }

      const result = await this.dynamoDbClient.send(new QueryCommand(params));

      this.logger.debug(
        `Queried ${result.Items?.length || 0} items from table ${tableName}`,
      );

      return {
        items: (result.Items || []) as T[],
        lastKey: result.LastEvaluatedKey,
      };
    } catch (error) {
      this.logger.error(`Failed to query table ${tableName}: ${error.message}`);
      throw new Error(`Failed to query ${tableName}`);
    }
  }
}
