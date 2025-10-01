#!/bin/bash

# Lambda Deployment Script - Simplified with hardcoded values
# Builds and deploys the resize Lambda function to AWS

set -e  # Exit on error

# Hardcoded Configuration
LAMBDA_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/resize-lambda-function"
BUCKET_NAME="file-upload-cloud-service-dev-lambda-code-119740840925"
FUNCTION_NAME="file-upload-cloud-service-dev-resize"
AWS_REGION="ap-southeast-1"

echo "========================================="
echo "Lambda Deployment Script"
echo "========================================="
echo "Function: $FUNCTION_NAME"
echo "Bucket: $BUCKET_NAME"
echo "Region: $AWS_REGION"
echo "========================================="

# Step 1: Build the Lambda function
echo ""
echo "[1/3] Building Lambda function..."
cd "$LAMBDA_DIR"

rm -f function.zip
echo "  - Installing dependencies..."
npm install --production

echo "  - Creating ZIP file..."
zip -r function.zip . -x "*.git*" "node_modules/.cache/*" ".env*"
echo "  ✓ Lambda function built: function.zip"

# Step 2: Upload to S3
echo ""
echo "[2/3] Uploading to S3..."
aws s3 cp function.zip "s3://$BUCKET_NAME/resize-lambda-function.zip" \
  --region "$AWS_REGION"
echo "  ✓ Uploaded to S3"

# Step 3: Update Lambda function code
echo ""
echo "[3/3] Updating Lambda function..."
aws lambda update-function-code \
  --function-name "$FUNCTION_NAME" \
  --s3-bucket "$BUCKET_NAME" \
  --s3-key "resize-lambda-function.zip" \
  --region "$AWS_REGION" > /dev/null

echo "  ✓ Lambda function updated"

echo ""
echo "========================================="
echo "✓ Deployment completed successfully!"
echo "========================================="
