# CloudFormation Infrastructure Deployment Guide

This guide provides detailed instructions for deploying the file upload cloud service infrastructure using AWS CloudFormation.

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Architecture](#architecture)
4. [Deployment Steps](#deployment-steps)
5. [Configuration](#configuration)
6. [Post-Deployment Setup](#post-deployment-setup)
7. [Resource Overview](#resource-overview)
8. [Outputs](#outputs)
9. [Troubleshooting](#troubleshooting)
10. [Cleanup](#cleanup)

---

## Overview

This CloudFormation template (`template.yml`) deploys a complete serverless file upload infrastructure that includes:

- **S3 Buckets**: For uploads, processed assets, and Lambda code
- **DynamoDB Table**: For file metadata and status tracking
- **AWS Lambda**: For file processing (image resizing, document handling)
- **CloudFront CDN**: For serving processed assets globally
- **IAM Roles & Policies**: For secure access control
- **Security**: Encryption, versioning, and public access blocks

### Key Features

✅ User-based file organization  
✅ Image resizing and optimization  
✅ Document and video support  
✅ CDN acceleration for assets  
✅ Automatic file lifecycle management  
✅ DynamoDB point-in-time recovery  
✅ Server-side encryption (S3 + DynamoDB)

---

## Prerequisites

Before deploying, ensure you have:

1. **AWS Account** with sufficient permissions (Admin or CloudFormation+IAM permissions)
2. **AWS CLI** installed and configured:
   ```bash
   aws --version
   aws configure
   ```
3. **IAM User/Role** with permissions for:
   - CloudFormation (create/update stacks)
   - S3, Lambda, DynamoDB, IAM, CloudFront
4. **AWS Region** selected (default: `ap-southeast-1` - update as needed)

### Verify AWS CLI Setup

```bash
# Check AWS credentials are configured
aws sts get-caller-identity

# You should see your Account ID, UserId, and ARN
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     User Application                         │
└────────────────────┬────────────────────────────────────────┘
                     │
        ┌────────────┴────────────┬─────────────────┐
        │                         │                 │
        ▼                         ▼                 ▼
    ┌─────────┐         ┌──────────────┐    ┌─────────────┐
    │ Backend │         │ Generate     │    │ Upload to   │
    │ Server  │         │ Presigned    │    │ S3 Uploads  │
    │ (NestJS)│         │ URLs (S3)    │    │ Bucket      │
    └────┬────┘         └──────────────┘    └──────┬──────┘
         │                                         │
         │              ┌──────────────────────────┘
         │              │
         ▼              ▼
    ┌──────────────────────────────┐
    │    S3 Uploads Bucket          │
    │   (temporary files)           │
    └──────┬───────────────────┬────┘
           │                   │
           │ (S3:ObjectCreated)│
           │                   │
           ▼                   ▼
    ┌────────────────────────────────────────────┐
    │      Lambda: Resize Function               │
    │  • Process images (create variants)        │
    │  • Move documents, videos                  │
    │  • Update DynamoDB metadata                │
    └────┬───────────────────────┬───────────────┘
         │                       │
         ▼                       ▼
    ┌─────────────────┐   ┌──────────────────┐
    │ S3 Assets       │   │ DynamoDB Table   │
    │ Bucket (Final)  │   │ (Metadata)       │
    └────────┬────────┘   └──────────────────┘
             │
             ▼
    ┌──────────────────────────────┐
    │      CloudFront CDN          │
    │  (Global distribution)       │
    └──────────────────────────────┘
```

---

## Deployment Steps

### Step 1: Prepare Environment Variables

Create a file to store your stack parameters:

```bash
# Create a parameters file
cat > /tmp/cf-parameters.json << 'EOF'
[
  {
    "ParameterKey": "ProjectName",
    "ParameterValue": "myapp"
  },
  {
    "ParameterKey": "Environment",
    "ParameterValue": "dev"
  }
]
EOF
```

**Parameter Explanation:**

| Parameter     | Values                           | Description                                |
| ------------- | -------------------------------- | ------------------------------------------ |
| `ProjectName` | lowercase alphanumeric + hyphens | Unique identifier for your project         |
| `Environment` | dev, staging, prod               | Environment name (affects resource naming) |

### Step 2: Validate the Template

Before deploying, validate the CloudFormation template:

```bash
# Validate the template
aws cloudformation validate-template \
  --template-body file://template.yml \
  --region ap-southeast-1

# Expected output:
# {
#   "Description": "Serverless file upload system...",
#   "Parameters": [...],
#   "...": "..."
# }
```

### Step 3: Create the CloudFormation Stack

Deploy the stack using the AWS CLI:

```bash
# Set variables
PROJECT_NAME="myapp"
ENVIRONMENT="dev"
STACK_NAME="${PROJECT_NAME}-${ENVIRONMENT}-stack"
AWS_REGION="ap-southeast-1"

# Create the stack
aws cloudformation create-stack \
  --stack-name "$STACK_NAME" \
  --template-body file://template.yml \
  --parameters \
    ParameterKey=ProjectName,ParameterValue="$PROJECT_NAME" \
    ParameterKey=Environment,ParameterValue="$ENVIRONMENT" \
  --capabilities CAPABILITY_NAMED_IAM \
  --region "$AWS_REGION"

# Example output:
# {
#   "StackId": "arn:aws:cloudformation:ap-southeast-1:123456789:stack/myapp-dev-stack/abc123..."
# }
```

**Important Flags:**

- `--capabilities CAPABILITY_NAMED_IAM`: Required because we're creating named IAM roles

### Step 4: Monitor Stack Creation

Monitor the stack creation progress:

```bash
# Watch stack events in real-time
aws cloudformation describe-stack-events \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" \
  --query 'StackEvents[*].[LogicalResourceId,ResourceStatus,ResourceStatusReason]' \
  --output table

# Or wait for stack creation to complete
aws cloudformation wait stack-create-complete \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION"

echo "Stack creation complete!"
```

### Step 5: Retrieve Stack Outputs

After successful deployment, get the stack outputs:

```bash
# Get all outputs
aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" \
  --query 'Stacks[0].Outputs' \
  --output table

# Get specific outputs as environment variables
eval $(aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" \
  --query 'Stacks[0].Outputs[*].[OutputKey,OutputValue]' \
  --output text | while read key value; do echo "export CF_$key=$value"; done)
```

---

## Configuration

### Understanding the Template Parameters

#### `ProjectName`

- **Type**: String (lowercase, no spaces)
- **Default**: `myapp`
- **Usage**: Used as prefix for all AWS resource names
- **Example**: `file-upload-cloud-service-dev-uploads-123456789`

#### `Environment`

- **Type**: String (dev, staging, prod)
- **Default**: `dev`
- **Usage**: Identifies deployment environment
- **Affects**: Resource naming and lifecycle policies

### Customizing S3 Lifecycle Rules

Edit the `UploadsBucket` resource to modify cleanup:

```yaml
LifecycleConfiguration:
  Rules:
    - Id: DeleteTempFiles
      Status: Enabled
      ExpirationInDays: 1 # Change to 7, 30, etc.
```

### Customizing Lambda Configuration

Modify the `ResizeLambdaFunction` resource:

```yaml
ResizeLambdaFunction:
  Type: AWS::Lambda::Function
  Properties:
    Timeout: 300 # Maximum 15 minutes
    MemorySize: 2048 # 128 MB to 10,240 MB
    EphemeralStorage:
      Size: 2048 # 512 MB to 10,240 MB
```

### Customizing CloudFront Cache

Modify the `CdnDistribution` DefaultCacheBehavior:

```yaml
DefaultCacheBehavior:
  TargetOriginId: S3AssetsOrigin
  ViewerProtocolPolicy: redirect-to-https
  CachePolicyId: 658327ea-f89d-4fab-a63d-7e88639e58f6 # Managed cache policy
```

---

## Post-Deployment Setup

### 1. Configure S3 Event Notifications

Connect S3 upload bucket to Lambda function:

```bash
# Set variables
UPLOADS_BUCKET="${PROJECT_NAME}-${ENVIRONMENT}-uploads-${ACCOUNT_ID}"
LAMBDA_ARN="arn:aws:lambda:${AWS_REGION}:${ACCOUNT_ID}:function:${PROJECT_NAME}-${ENVIRONMENT}-resize"

# Configure S3 notification
aws s3api put-bucket-notification-configuration \
  --bucket "$UPLOADS_BUCKET" \
  --notification-configuration '{
    "LambdaFunctionConfigurations": [
      {
        "LambdaFunctionArn": "'$LAMBDA_ARN'",
        "Events": ["s3:ObjectCreated:*"]
      }
    ]
  }' \
  --region "$AWS_REGION"
```

### 2. Deploy Lambda Function Code

Once the stack is created, deploy the actual Lambda function code:

```bash
cd infrastructure/lamba
bash deploy-lambda.sh
```

(See Lambda Deployment Guide below for detailed instructions)

### 3. Store Backend Credentials

The template outputs contain sensitive credentials. Store them securely:

```bash
# Get credentials from stack outputs
aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" \
  --query 'Stacks[0].Outputs[?OutputKey==`BackendAccessKeyId` || OutputKey==`BackendSecretAccessKey`]' \
  --output table

# Store in `.env` file (NEVER commit to git!)
cat > backend/.env << 'EOF'
AWS_ACCESS_KEY_ID=<your-access-key-id>
AWS_SECRET_ACCESS_KEY=<your-secret-access-key>
AWS_REGION=ap-southeast-1
UPLOADS_BUCKET=myapp-dev-uploads-123456789
ASSETS_BUCKET=myapp-dev-assets-123456789
METADATA_TABLE=myapp-dev-file-metadata
CDN_DOMAIN=d123abc.cloudfront.net
EOF

# Secure the file
chmod 600 backend/.env
```

### 4. Verify Resources

Check that all resources were created successfully:

```bash
# List S3 buckets
aws s3 ls | grep "$PROJECT_NAME-$ENVIRONMENT"

# Check DynamoDB table
aws dynamodb describe-table \
  --table-name "${PROJECT_NAME}-${ENVIRONMENT}-file-metadata" \
  --region "$AWS_REGION" \
  --query 'Table.[TableName,TableStatus,TableArn]' \
  --output table

# Check Lambda function
aws lambda get-function \
  --function-name "${PROJECT_NAME}-${ENVIRONMENT}-resize" \
  --region "$AWS_REGION" \
  --query 'Configuration.[FunctionName,Runtime,MemorySize,Timeout]' \
  --output table

# Check CloudFront distribution
aws cloudfront list-distributions \
  --query "DistributionList.Items[?Comment=='${PROJECT_NAME} CDN']" \
  --output table
```

---

## Resource Overview

### S3 Buckets

#### Uploads Bucket

- **Purpose**: Temporary storage for user uploads
- **Naming**: `{ProjectName}-{Environment}-uploads-{AccountId}`
- **Lifecycle**: Files deleted after 1 day
- **Access**: Private (requires presigned URLs)
- **CORS**: Enabled for PUT/POST operations

#### Assets Bucket

- **Purpose**: Final storage for processed files
- **Naming**: `{ProjectName}-{Environment}-assets-{AccountId}`
- **Lifecycle**: Transitions to STANDARD_IA after 90 days, GLACIER_IR after 365 days
- **Access**: Private (accessed via CloudFront)
- **Organization**:
  ```
  {userId}/
    ├── images/
    │   ├── originals/
    │   ├── thumbnail/
    │   ├── small/
    │   ├── medium/
    │   └── large/
    ├── documents/
    ├── videos/
    └── files/
  ```

#### Lambda Code Bucket

- **Purpose**: Stores Lambda function code versions
- **Naming**: `{ProjectName}-{Environment}-lambda-code-{AccountId}`
- **Versioning**: Enabled
- **Access**: Private

### DynamoDB Table

**Table Name**: `{ProjectName}-{Environment}-file-metadata`

**Partition Key**: `userId` (String)  
**Sort Key**: `fileId` (String)

**Attributes**:

```javascript
{
  userId: "user_abc123",           // Partition key
  fileId: "file_xyz789",           // Sort key
  status: "completed",             // pending, processing, completed, failed
  uploadedAt: 1635279600000,       // Unix timestamp
  processedAt: 1635279605000,      // Unix timestamp
  fileType: "image",               // image, document, video, other
  assetKeys: {
    original: "user_abc123/images/originals/photo.jpg",
    thumbnail: "user_abc123/images/thumbnail/photo.jpg",
    small: "user_abc123/images/small/photo.jpg",
    medium: "user_abc123/images/medium/photo.jpg",
    large: "user_abc123/images/large/photo.jpg"
  },
  processedData: {
    width: 1920,
    height: 1080,
    format: "jpeg"
  }
}
```

**Global Secondary Indexes**:

- `status-uploadedAt-index`: Query files by status and date

### Lambda Function

**Function Name**: `{ProjectName}-{Environment}-resize`

**Runtime**: Node.js 20.x  
**Memory**: 2048 MB  
**Timeout**: 300 seconds (5 minutes)  
**Ephemeral Storage**: 2048 MB

**Environment Variables**:

- `UPLOADS_BUCKET`: Source bucket name
- `ASSETS_BUCKET`: Destination bucket name
- `METADATA_TABLE`: DynamoDB table name
- `NODE_ENV`: Environment (dev, staging, prod)

**Triggers**: S3 ObjectCreated events

**Capabilities**:

- ✅ Image resizing (JPEG, PNG, GIF, WebP, HEIC, AVIF)
- ✅ Document processing (PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT)
- ✅ Video handling (MP4, MOV, AVI, MKV, WebM)
- ✅ Metadata extraction
- ✅ DynamoDB updates

### CloudFront Distribution

**Purpose**: Global CDN for asset delivery

**Configuration**:

- **Viewer Protocol Policy**: HTTPS redirect
- **Compression**: Enabled (gzip)
- **HTTP Version**: HTTP/2 and HTTP/3
- **Price Class**: PriceClass_100 (lowest cost)
- **Cache Policy**: Aggressive (1 year for images)

**Domain**: `d{random}.cloudfront.net`

---

## Outputs

After stack creation, CloudFormation provides these outputs:

```bash
LambdaCodeBucketName           # Lambda deployment bucket
UploadsBucketName              # User upload bucket
AssetsBucketName               # Processed assets bucket
MetadataTableName              # DynamoDB table
CloudFrontDomain               # CDN domain
ResizeLambdaArn                # Lambda function ARN
BackendServerRoleArn           # IAM role for backend
BackendAccessKeyId             # AWS credentials (key ID)
BackendSecretAccessKey         # AWS credentials (secret) ⚠️ SENSITIVE
```

---

## Troubleshooting

### Stack Creation Failed

```bash
# Check stack events for errors
aws cloudformation describe-stack-events \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" \
  --query 'StackEvents[?ResourceStatus==`CREATE_FAILED`]' \
  --output table

# Get detailed error
aws cloudformation describe-stack-resource \
  --stack-name "$STACK_NAME" \
  --logical-resource-id "ResizeLambdaFunction" \
  --region "$AWS_REGION"
```

### IAM Permission Denied

**Solution**: Ensure your IAM user has these permissions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "cloudformation:*",
        "s3:*",
        "lambda:*",
        "dynamodb:*",
        "iam:*",
        "cloudfront:*",
        "logs:*"
      ],
      "Resource": "*"
    }
  ]
}
```

### S3 Bucket Name Already Exists

**Problem**: Bucket names are globally unique in AWS

**Solution**: Change `ProjectName` parameter to something unique:

```bash
aws cloudformation create-stack \
  --stack-name "new-stack-name" \
  --template-body file://template.yml \
  --parameters ParameterKey=ProjectName,ParameterValue="unique-name-$(date +%s)" \
  --capabilities CAPABILITY_NAMED_IAM
```

### Lambda Not Invoking on File Upload

**Problem**: Lambda not triggered by S3 uploads

**Solution**: Ensure S3 notification is configured:

```bash
# Check S3 notification configuration
aws s3api get-bucket-notification-configuration \
  --bucket "$UPLOADS_BUCKET" \
  --region "$AWS_REGION"

# If empty, run post-deployment setup step 1
```

---

## Updating the Stack

### Update Parameters

```bash
aws cloudformation update-stack \
  --stack-name "$STACK_NAME" \
  --template-body file://template.yml \
  --parameters \
    ParameterKey=ProjectName,ParameterValue="myapp" \
    ParameterKey=Environment,ParameterValue="prod" \
  --capabilities CAPABILITY_NAMED_IAM \
  --region "$AWS_REGION"

# Wait for update to complete
aws cloudformation wait stack-update-complete \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION"
```

### Modify Lambda Configuration

Edit `template.yml`, then:

```bash
aws cloudformation update-stack \
  --stack-name "$STACK_NAME" \
  --template-body file://template.yml \
  --parameters ParameterKey=ProjectName,UsePreviousValue=true \
               ParameterKey=Environment,UsePreviousValue=true \
  --capabilities CAPABILITY_NAMED_IAM \
  --region "$AWS_REGION"
```

---

## Cleanup

### Delete the Stack

**⚠️ WARNING**: This will delete all resources, including data in buckets and DynamoDB!

```bash
# Check what will be deleted
aws cloudformation describe-stacks \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" \
  --query 'Stacks[0].StackResources' \
  --output table

# Empty S3 buckets first (CloudFormation can't delete non-empty buckets)
aws s3 rm "s3://$UPLOADS_BUCKET" --recursive
aws s3 rm "s3://$ASSETS_BUCKET" --recursive
aws s3 rm "s3://$LAMBDA_CODE_BUCKET" --recursive

# Delete the stack
aws cloudformation delete-stack \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION"

# Wait for deletion
aws cloudformation wait stack-delete-complete \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION"

echo "Stack deleted successfully!"
```

---

## Cost Estimation

### Typical Monthly Costs (for dev environment with 100 users)

| Service          | Usage                                   | Estimated Cost |
| ---------------- | --------------------------------------- | -------------- |
| S3 Upload Bucket | 1 GB stored                             | $0.02          |
| S3 Assets Bucket | 10 GB stored                            | $0.23          |
| DynamoDB         | ~10,000 items, 100 reads/writes per day | $1.25          |
| Lambda           | 100 invocations/day, 5 sec avg          | $0.20          |
| CloudFront       | 100 GB transferred                      | $8.50          |
| **Total**        |                                         | **~$10/month** |

**Cost Optimization Tips**:

1. Use S3 lifecycle policies to archive old files
2. Enable CloudFront caching to reduce S3 requests
3. Use DynamoDB on-demand billing for variable workloads
4. Set Lambda timeout to minimum needed

---

## Security Best Practices

### 1. Store Credentials Securely

✅ Store AWS credentials in `.env` files  
✅ Use AWS Secrets Manager for production  
❌ Don't commit credentials to git

### 2. Restrict IAM Permissions

The template creates minimal-privilege IAM policies:

- Backend server: Only S3 presigned URL generation + DynamoDB metadata
- Lambda: Only S3 read/write + DynamoDB updates

### 3. Enable S3 Versioning

Enabled for Lambda Code Bucket for rollback capability:

```bash
aws s3api get-bucket-versioning \
  --bucket "$LAMBDA_CODE_BUCKET" \
  --region "$AWS_REGION"
```

### 4. Enable DynamoDB Point-in-Time Recovery

Already enabled in template. For manual verification:

```bash
aws dynamodb describe-continuous-backups \
  --table-name "${PROJECT_NAME}-${ENVIRONMENT}-file-metadata" \
  --region "$AWS_REGION"
```

### 5. Monitor CloudTrail

```bash
# Enable CloudTrail logging
aws cloudtrail start-logging \
  --trail-name "my-trail" \
  --region "$AWS_REGION"
```

---

## Next Steps

1. **Deploy Infrastructure**: Follow Deployment Steps above
2. **Configure Backend**: See `backend/README.md`
3. **Deploy Lambda Code**: See Lambda Deployment Guide below
4. **Test Upload Flow**: Upload a test file and verify processing
5. **Monitor**: Check CloudWatch logs for Lambda execution

---

## Support & Resources

- [AWS CloudFormation Documentation](https://docs.aws.amazon.com/cloudformation/)
- [AWS S3 User Guide](https://docs.aws.amazon.com/s3/)
- [AWS Lambda Developer Guide](https://docs.aws.amazon.com/lambda/)
- [AWS DynamoDB Documentation](https://docs.aws.amazon.com/dynamodb/)
- [AWS CloudFront Guide](https://docs.aws.amazon.com/cloudfront/)
