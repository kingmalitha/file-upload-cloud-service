# Lambda Deployment Guide

This guide provides detailed instructions for deploying and managing the file processing Lambda function.

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Function Architecture](#function-architecture)
4. [Local Development](#local-development)
5. [Deployment](#deployment)
6. [Configuration](#configuration)
7. [Monitoring](#monitoring)
8. [Testing](#testing)
9. [Troubleshooting](#troubleshooting)
10. [Performance Tuning](#performance-tuning)

---

## Overview

### Purpose

The **Resize Lambda Function** is the core processing engine that:

✅ Processes uploaded files from the S3 uploads bucket  
✅ Resizes images into multiple variants (thumbnail, small, medium, large)  
✅ Moves documents, videos, and other files to assets bucket  
✅ Extracts and stores metadata in DynamoDB  
✅ Cleans up temporary upload files  
✅ Provides error handling and retry logic

### Supported File Types

**Images**:

- `.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`, `.heic`, `.heif`, `.avif`

**Documents**:

- `.pdf`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.ppt`, `.pptx`, `.txt`

**Videos**:

- `.mp4`, `.mov`, `.avi`, `.mkv`, `.webm`

**Other Files**:

- Any file type not matching above categories

---

## Prerequisites

Before deploying the Lambda function, ensure:

1. **CloudFormation Stack Deployed**

   - Infrastructure created using CloudFormation template
   - All S3 buckets, DynamoDB table, and Lambda role exist

2. **Required Tools Installed**

   ```bash
   # Node.js (v18 or higher)
   node --version

   # npm (comes with Node.js)
   npm --version

   # AWS CLI
   aws --version
   ```

3. **AWS Credentials Configured**

   ```bash
   # Verify credentials
   aws sts get-caller-identity
   ```

4. **Environment Variables**
   - Set AWS region and account ID
   ```bash
   export AWS_REGION=ap-southeast-1
   export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
   ```

---

## Function Architecture

### Execution Flow

```
S3 ObjectCreated Event
         ↓
Lambda Invoked (with S3 bucket notification)
         ↓
Parse S3 Key (/userId/temp/{timestamp}-{fileId}.ext)
         ↓
Download file from uploads bucket
         ↓
Determine file type (image/document/video/other)
         ↓
         ├─→ [Image] → Resize multiple variants → Save to assets
         ├─→ [Document] → Move to assets
         ├─→ [Video] → Move to assets
         └─→ [Other] → Move to assets
         ↓
Update DynamoDB metadata
         ↓
Delete from uploads bucket
         ↓
Return success/failure
```

### Key Code Components

**Entry Point**: `index.handler(event)` → Main Lambda handler

**Processing Functions**:

- `processRecord()` → Orchestrates file processing
- `processImage()` → Handles image resizing and optimization
- `moveDocument()` → Handles document files
- `moveVideo()` → Handles video files
- `moveOther()` → Handles unknown file types
- `updateMetadata()` → Updates DynamoDB with results

**Helper Functions**:

- `getFileType()` → Determines file category
- `extractFileId()` → Parses file ID from filename

### Required Dependencies

```json
{
  "aws-sdk": "2.x", // AWS service clients
  "sharp": "0.x" // Image processing library
}
```

---

## Local Development

### Setup Development Environment

1. **Clone and Navigate**

   ```bash
   cd infrastructure/lamba/resize-lambda-function
   ```

2. **Install Dependencies**

   ```bash
   npm install --production
   ```

3. **Create Local `.env` File**
   ```bash
   cat > .env << 'EOF'
   NODE_ENV=development
   UPLOADS_BUCKET=myapp-dev-uploads-123456789
   ASSETS_BUCKET=myapp-dev-assets-123456789
   METADATA_TABLE=myapp-dev-file-metadata
   AWS_REGION=ap-southeast-1
   EOF
   ```

### Local Testing with AWS SAM

Install AWS SAM CLI:

```bash
# macOS
brew tap aws/tap
brew install aws-sam-cli

# Windows
choco install aws-sam-cli

# Linux
pip install --user aws-sam-cli
```

Create `samconfig.toml`:

```toml
[default]
[default.build.parameters]
region = "ap-southeast-1"

[default.local_start_lambda.parameters]
port = "3001"
skip_pull_image = true
```

Run locally:

```bash
# Terminal 1: Start Lambda emulator
sam local start-lambda --region ap-southeast-1

# Terminal 2: Invoke function with test event
aws lambda invoke \
  --function-name "resize" \
  --endpoint-url "http://127.0.0.1:3001" \
  --payload file://test-event.json \
  response.json \
  --region ap-southeast-1

cat response.json
```

### Manual Code Review

Check the function for common issues:

```bash
# Lint with ESLint (if available in your setup)
npm run lint

# Check for security issues
npm audit

# Verify Sharp dependency works
npm test
```

---

## Deployment

### Automated Deployment Script

The `deploy-lambda.sh` script automates the entire process:

```bash
# Make script executable
chmod +x infrastructure/lamba/deploy-lambda.sh

# Run deployment
bash infrastructure/lamba/deploy-lambda.sh
```

**Script Actions**:

1. ✓ Install npm dependencies
2. ✓ Create deployment ZIP file
3. ✓ Upload to Lambda code S3 bucket
4. ✓ Update Lambda function code
5. ✓ Verify deployment success

### Manual Deployment (Step-by-Step)

If you prefer manual control or need to debug:

#### Step 1: Build the ZIP Package

```bash
# Navigate to function directory
cd infrastructure/lamba/resize-lambda-function

# Install production dependencies
npm install --production

# Create ZIP archive
zip -r function.zip . \
  -x "*.git*" \
  -x "node_modules/.cache/*" \
  -x ".env*" \
  -x "*.md" \
  -x "test/*"

# Verify ZIP contents
unzip -l function.zip | head -20

# Expected output:
# Archive:  function.zip
#   Length     Date   Time    Name
# --------- ---------- -----  ----
#    12345  01-01-2024 00:00  index.js
#     5000  01-01-2024 00:00  package.json
#    ...
```

#### Step 2: Upload to S3

```bash
# Get Lambda code bucket name
LAMBDA_CODE_BUCKET=$(aws cloudformation describe-stacks \
  --stack-name "myapp-dev-stack" \
  --region "ap-southeast-1" \
  --query 'Stacks[0].Outputs[?OutputKey==`LambdaCodeBucketName`].OutputValue' \
  --output text)

echo "Lambda code bucket: $LAMBDA_CODE_BUCKET"

# Upload ZIP to S3
aws s3 cp function.zip \
  "s3://$LAMBDA_CODE_BUCKET/resize-lambda-function.zip" \
  --region "ap-southeast-1"

# Verify upload
aws s3 ls "s3://$LAMBDA_CODE_BUCKET/" --region "ap-southeast-1"
```

#### Step 3: Update Lambda Function

```bash
# Set variables
PROJECT_NAME="myapp"
ENVIRONMENT="dev"
FUNCTION_NAME="${PROJECT_NAME}-${ENVIRONMENT}-resize"
AWS_REGION="ap-southeast-1"

# Update Lambda function code
aws lambda update-function-code \
  --function-name "$FUNCTION_NAME" \
  --s3-bucket "$LAMBDA_CODE_BUCKET" \
  --s3-key "resize-lambda-function.zip" \
  --region "$AWS_REGION"

# Expected output:
# {
#   "FunctionName": "myapp-dev-resize",
#   "FunctionArn": "arn:aws:lambda:ap-southeast-1:123456789:function:myapp-dev-resize",
#   "Runtime": "nodejs20.x",
#   "Handler": "index.handler",
#   "CodeSize": 45623,
#   "MemorySize": 2048,
#   "Timeout": 300,
#   "LastModified": "2024-01-01T12:34:56.000+0000"
# }
```

#### Step 4: Verify Deployment

```bash
# Get function information
aws lambda get-function \
  --function-name "$FUNCTION_NAME" \
  --region "$AWS_REGION" \
  --query 'Configuration.[FunctionName,LastModified,CodeSize,MemorySize]'

# Get function code location
aws lambda get-function-code-location \
  --function-name "$FUNCTION_NAME" \
  --region "$AWS_REGION"
```

### Rollback to Previous Version

If deployment fails, rollback to previous code:

```bash
# List Lambda versions
aws lambda list-versions-by-function \
  --function-name "$FUNCTION_NAME" \
  --region "$AWS_REGION" \
  --query 'Versions[?Version!=`$LATEST`]' \
  --output table

# Update to specific version
aws lambda update-alias \
  --function-name "$FUNCTION_NAME" \
  --name "LIVE" \
  --function-version "5" \
  --region "$AWS_REGION"
```

---

## Configuration

### Environment Variables

Configure Lambda environment in CloudFormation template or AWS Console:

| Variable         | Value                       | Purpose                         |
| ---------------- | --------------------------- | ------------------------------- |
| `UPLOADS_BUCKET` | myapp-dev-uploads-123456789 | Source bucket for uploads       |
| `ASSETS_BUCKET`  | myapp-dev-assets-123456789  | Destination for processed files |
| `METADATA_TABLE` | myapp-dev-file-metadata     | DynamoDB table for metadata     |
| `NODE_ENV`       | dev/staging/prod            | Environment name                |

Update environment variables:

```bash
# Update via AWS CLI
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --environment Variables="{UPLOADS_BUCKET=new-bucket,ASSETS_BUCKET=assets-bucket,METADATA_TABLE=metadata,NODE_ENV=prod}" \
  --region "$AWS_REGION"

# Verify update
aws lambda get-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --region "$AWS_REGION" \
  --query 'Environment.Variables'
```

### Lambda Configuration

Modify Lambda settings:

```bash
# Increase memory (improves CPU)
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --memory-size 3008 \
  --region "$AWS_REGION"

# Increase timeout
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --timeout 900 \
  --region "$AWS_REGION"

# Increase ephemeral storage
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --ephemeral-storage Size=5120 \
  --region "$AWS_REGION"
```

### S3 Event Configuration

Configure S3 bucket notifications:

```bash
# Create notification configuration
aws s3api put-bucket-notification-configuration \
  --bucket "$UPLOADS_BUCKET" \
  --notification-configuration '{
    "LambdaFunctionConfigurations": [
      {
        "Events": ["s3:ObjectCreated:*"],
        "LambdaFunctionArn": "arn:aws:lambda:'$AWS_REGION':'$AWS_ACCOUNT_ID':function:'$FUNCTION_NAME'"
      }
    ]
  }' \
  --region "$AWS_REGION"

# Verify configuration
aws s3api get-bucket-notification-configuration \
  --bucket "$UPLOADS_BUCKET" \
  --region "$AWS_REGION"
```

---

## Monitoring

### CloudWatch Logs

View Lambda execution logs:

```bash
# Get log group name
LOG_GROUP="/aws/lambda/$FUNCTION_NAME"

# List recent log streams
aws logs describe-log-streams \
  --log-group-name "$LOG_GROUP" \
  --region "$AWS_REGION" \
  --order-by LastEventTime \
  --descending \
  --max-items 5

# View logs from last hour
aws logs filter-log-events \
  --log-group-name "$LOG_GROUP" \
  --start-time $(($(date +%s%N | cut -b1-13) - 3600000)) \
  --region "$AWS_REGION" \
  --query 'events[*].[timestamp,message]' \
  --output table
```

### CloudWatch Metrics

Monitor Lambda performance:

```bash
# Get invocation metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Invocations \
  --dimensions Name=FunctionName,Value="$FUNCTION_NAME" \
  --start-time $(date -u -d '24 hours ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Sum \
  --region "$AWS_REGION"

# Get error metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Errors \
  --dimensions Name=FunctionName,Value="$FUNCTION_NAME" \
  --start-time $(date -u -d '24 hours ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Sum \
  --region "$AWS_REGION"

# Get duration metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Duration \
  --dimensions Name=FunctionName,Value="$FUNCTION_NAME" \
  --start-time $(date -u -d '24 hours ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Average,Maximum \
  --region "$AWS_REGION"
```

### Real-time Monitoring Dashboard

Create CloudWatch dashboard:

```bash
# Create dashboard
aws cloudwatch put-dashboard \
  --dashboard-name "Lambda-Resize-Monitoring" \
  --dashboard-body '{
    "widgets": [
      {
        "type": "metric",
        "properties": {
          "metrics": [
            ["AWS/Lambda", "Invocations", {"stat": "Sum"}],
            [".", "Errors", {"stat": "Sum"}],
            [".", "Duration", {"stat": "Average"}],
            [".", "Throttles", {"stat": "Sum"}]
          ],
          "period": 300,
          "stat": "Average",
          "region": "'$AWS_REGION'",
          "yAxis": {"left": {"min": 0}},
          "title": "Lambda Execution Metrics"
        }
      }
    ]
  }' \
  --region "$AWS_REGION"
```

### Logs Insights Queries

Query logs using CloudWatch Logs Insights:

```bash
# Find all errors in past 24 hours
aws logs start-query \
  --log-group-name "$LOG_GROUP" \
  --start-time $(($(date +%s) - 86400)) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, @message | filter @message like /ERROR/ | stats count() by @message' \
  --region "$AWS_REGION"

# Find slow invocations (> 30 seconds)
aws logs start-query \
  --log-group-name "$LOG_GROUP" \
  --start-time $(($(date +%s) - 86400)) \
  --end-time $(date +%s) \
  --query-string 'fields @duration | filter @duration > 30000 | stats count(), avg(@duration), max(@duration)' \
  --region "$AWS_REGION"

# Get processing statistics
aws logs start-query \
  --log-group-name "$LOG_GROUP" \
  --start-time $(($(date +%s) - 86400)) \
  --end-time $(date +%s) \
  --query-string 'fields fileType | stats count() by fileType' \
  --region "$AWS_REGION"
```

---

## Testing

### Test Event Structure

Create test event file `test-event.json`:

```json
{
  "Records": [
    {
      "s3": {
        "bucket": {
          "name": "myapp-dev-uploads-123456789"
        },
        "object": {
          "key": "user_abc123/temp/1704110000000-file_xyz789.jpg",
          "size": 2048576
        }
      }
    }
  ]
}
```

### Manual Lambda Invocation

Test the function with real AWS Lambda:

```bash
# Synchronous invocation (wait for response)
aws lambda invoke \
  --function-name "$FUNCTION_NAME" \
  --payload file://test-event.json \
  --region "$AWS_REGION" \
  response.json

# View response
cat response.json

# Async invocation (returns immediately)
aws lambda invoke \
  --function-name "$FUNCTION_NAME" \
  --invocation-type Event \
  --payload file://test-event.json \
  --region "$AWS_REGION" \
  response.json
```

### Test with Real File Upload

1. Generate test image:

   ```bash
   # Using Python
   python3 << 'EOF'
   from PIL import Image
   img = Image.new('RGB', (1920, 1080), color='red')
   img.save('test-image.jpg')
   EOF
   ```

2. Upload to S3 uploads bucket:

   ```bash
   aws s3 cp test-image.jpg \
     "s3://$UPLOADS_BUCKET/user_test/temp/1704110000000-file_test001.jpg" \
     --region "$AWS_REGION"
   ```

3. Monitor Lambda logs:

   ```bash
   aws logs tail "$LOG_GROUP" \
     --follow \
     --region "$AWS_REGION"
   ```

4. Verify in DynamoDB:
   ```bash
   aws dynamodb get-item \
     --table-name "myapp-dev-file-metadata" \
     --key '{"userId":{"S":"user_test"},"fileId":{"S":"file_test001"}}' \
     --region "$AWS_REGION"
   ```

### Automated Test Suite

Create `test.js`:

```javascript
const AWS = require("aws-sdk");
const handler = require("./index").handler;

// Mock AWS services
jest.mock("aws-sdk");

describe("Lambda Handler", () => {
  it("should process image files", async () => {
    const mockEvent = {
      Records: [
        {
          s3: {
            bucket: { name: "uploads-bucket" },
            object: {
              key: "user123/temp/1704110000000-file_123.jpg",
              size: 1024,
            },
          },
        },
      ],
    };

    const result = await handler(mockEvent);
    expect(result.statusCode).toBe(200);
    expect(result.results[0].success).toBe(true);
  });
});
```

Run tests:

```bash
npm test
```

---

## Troubleshooting

### Lambda Timeout

**Problem**: Function times out before completing

**Causes & Solutions**:

1. **File too large**

   - Solution: Increase timeout and memory

   ```bash
   aws lambda update-function-configuration \
     --function-name "$FUNCTION_NAME" \
     --timeout 900 \
     --memory-size 3008 \
     --region "$AWS_REGION"
   ```

2. **Slow network**

   - Solution: Configure Lambda in VPC with NAT gateway

3. **Complex image processing**
   - Solution: Use lower resolution or simpler operations

**Check logs**:

```bash
aws logs filter-log-events \
  --log-group-name "$LOG_GROUP" \
  --filter-pattern "Task timed out" \
  --region "$AWS_REGION"
```

### Insufficient Memory

**Problem**: Lambda runs out of memory

**Error**: `Process exited before completing request`

**Solution**: Increase memory allocation

```bash
# Current memory: 2048 MB
# Try: 3008 MB (1 vCPU equivalent)
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --memory-size 3008 \
  --region "$AWS_REGION"
```

### Permission Denied (S3/DynamoDB)

**Problem**: `Access Denied` or `User is not authorized`

**Cause**: IAM role lacks required permissions

**Solution**: Verify Lambda execution role permissions

```bash
# Get execution role
ROLE_ARN=$(aws lambda get-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --region "$AWS_REGION" \
  --query 'Role' \
  --output text)

echo "Execution Role: $ROLE_ARN"

# Check inline policies
aws iam list-role-policies \
  --role-name "$(echo $ROLE_ARN | rev | cut -d'/' -f1 | rev)" \
  --region "$AWS_REGION"

# Get policy details
aws iam get-role-policy \
  --role-name "your-role-name" \
  --policy-name "ResizeLambdaPolicy" \
  --region "$AWS_REGION"
```

### Function Not Triggered by S3

**Problem**: Files uploaded but Lambda not invoked

**Causes & Solutions**:

1. **S3 notification not configured**

   ```bash
   aws s3api get-bucket-notification-configuration \
     --bucket "$UPLOADS_BUCKET" \
     --region "$AWS_REGION"
   ```

2. **Lambda permission not granted to S3**

   ```bash
   aws lambda add-permission \
     --function-name "$FUNCTION_NAME" \
     --action lambda:InvokeFunction \
     --principal s3.amazonaws.com \
     --source-arn "arn:aws:s3:::$UPLOADS_BUCKET" \
     --region "$AWS_REGION"
   ```

3. **Files uploaded to wrong path**
   - Ensure path format: `{userId}/temp/{timestamp}-{fileId}.{ext}`

### DynamoDB Update Failures

**Problem**: File processed but metadata not saved

**Check logs for errors**:

```bash
aws logs filter-log-events \
  --log-group-name "$LOG_GROUP" \
  --filter-pattern "Failed to update metadata" \
  --region "$AWS_REGION"
```

**Solution**: Verify table capacity

```bash
# Check table capacity
aws dynamodb describe-table \
  --table-name "myapp-dev-file-metadata" \
  --region "$AWS_REGION" \
  --query 'Table.[BillingModeSummary,TableStatus]'

# Use on-demand billing if needed
aws dynamodb update-billing-mode \
  --table-name "myapp-dev-file-metadata" \
  --billing-mode PAY_PER_REQUEST \
  --region "$AWS_REGION"
```

---

## Performance Tuning

### Memory Optimization

Test different memory configurations:

```bash
# Memory = CPU allocation (1769 MB = 1 vCPU)
# Test with: 1024 MB, 1769 MB, 2048 MB, 3008 MB

# Benchmark script
for MEMORY in 1024 1769 2048 3008; do
  echo "Testing with $MEMORY MB..."

  aws lambda update-function-configuration \
    --function-name "$FUNCTION_NAME" \
    --memory-size "$MEMORY" \
    --region "$AWS_REGION" > /dev/null

  # Wait for update
  sleep 10

  # Invoke test
  aws lambda invoke \
    --function-name "$FUNCTION_NAME" \
    --payload file://test-event.json \
    --region "$AWS_REGION" \
    response.json > /dev/null

  # Check execution duration in logs
done
```

### Image Optimization

Fine-tune Sharp library settings:

```javascript
// Adjust JPEG quality (0-100, higher = better quality + larger file)
const resized = await sharp(buffer)
  .resize(1280, 1280)
  .jpeg({ quality: 85, progressive: true })  // Change quality
  .toBuffer();

// Use WebP for better compression
.webp({ quality: 80 })
```

### Concurrent Processing

Process multiple files in parallel:

```javascript
// Current: Sequential processing
for (const record of event.Records) {
  await processRecord(record);
}

// Optimized: Parallel processing
const promises = event.Records.map((record) => processRecord(record));
const results = await Promise.all(promises);
```

### Batch Processing

Group S3 notifications for batch processing:

```bash
# Configure Lambda with batch size
aws lambda put-event-source-mapping \
  --event-source-arn "arn:aws:s3:$AWS_REGION:$AWS_ACCOUNT_ID:bucket/$UPLOADS_BUCKET" \
  --function-name "$FUNCTION_NAME" \
  --batch-size 10 \
  --region "$AWS_REGION"
```

### Cost Optimization

Estimate and reduce costs:

```bash
# Current: 2048 MB, 10 sec avg, 1000 invocations/day
# Cost = (1000/1000000 * 0.20) + (2048/1024 * 10/1000000 * 16.67) = ~$0.00

# Test with lower memory if adequate
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --memory-size 1024 \
  --region "$AWS_REGION"

# Reduce ephemeral storage if needed
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --ephemeral-storage Size=512 \
  --region "$AWS_REGION"
```

---

## Versioning & Aliases

### Create Function Version

```bash
# Publish version
aws lambda publish-version \
  --function-name "$FUNCTION_NAME" \
  --description "Production-ready with optimized image processing" \
  --region "$AWS_REGION"

# Expected output:
# {
#   "FunctionName": "myapp-dev-resize",
#   "Version": "5",
#   "FunctionArn": "arn:aws:lambda:ap-southeast-1:123456789:function:myapp-dev-resize:5"
# }
```

### Create Alias

```bash
# Create alias pointing to version 5
aws lambda create-alias \
  --function-name "$FUNCTION_NAME" \
  --name "PROD" \
  --function-version "5" \
  --region "$AWS_REGION"

# Update alias (for rollback)
aws lambda update-alias \
  --function-name "$FUNCTION_NAME" \
  --name "PROD" \
  --function-version "4" \
  --region "$AWS_REGION"
```

---

## Maintenance

### Regular Health Checks

```bash
#!/bin/bash
# health-check.sh

FUNCTION_NAME="myapp-dev-resize"
AWS_REGION="ap-southeast-1"

# Check function exists
aws lambda get-function \
  --function-name "$FUNCTION_NAME" \
  --region "$AWS_REGION" > /dev/null 2>&1
if [ $? -ne 0 ]; then
  echo "ERROR: Function not found"
  exit 1
fi

# Check recent errors
ERRORS=$(aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Errors \
  --dimensions Name=FunctionName,Value="$FUNCTION_NAME" \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%S) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%S) \
  --period 3600 \
  --statistics Sum \
  --region "$AWS_REGION" \
  --query 'Datapoints[0].Sum' \
  --output text)

if [ "$ERRORS" != "None" ] && [ $(echo "$ERRORS > 0" | bc) -eq 1 ]; then
  echo "WARNING: $ERRORS errors in last hour"
fi

echo "✓ Function health check passed"
```

Run daily:

```bash
# Add to crontab
0 9 * * * /path/to/health-check.sh
```

---

## Support & Resources

- [AWS Lambda Developer Guide](https://docs.aws.amazon.com/lambda/)
- [Sharp Image Processing](https://sharp.pixelplumbing.com/)
- [AWS S3 Events](https://docs.aws.amazon.com/s3/latest/userguide/EventNotifications.html)
- [DynamoDB Documentation](https://docs.aws.amazon.com/dynamodb/)
- [CloudWatch Logs Insights](https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/AnalyzingLogData.html)
