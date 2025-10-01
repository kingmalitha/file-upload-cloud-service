const AWS = require("aws-sdk");
const sharp = require("sharp");

const s3 = new AWS.S3();
const dynamodb = new AWS.DynamoDB.DocumentClient();

// Image size variants to generate
const IMAGE_SIZES = {
  thumbnail: { width: 150, height: 150, fit: "cover" },
  small: { width: 640 },
  medium: { width: 1280 },
  large: { width: 1920 },
};

// Supported file types
const IMAGE_EXTENSIONS = [
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "heic",
  "heif",
  "avif",
];
const DOCUMENT_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "txt",
];
const VIDEO_EXTENSIONS = ["mp4", "mov", "avi", "mkv", "webm"];

exports.handler = async (event) => {
  console.log("File upload event received");
  console.log("Processing records:", event.Records.length);

  const results = [];

  for (const record of event.Records) {
    try {
      const result = await processRecord(record);
      results.push(result);
    } catch (error) {
      console.error("Failed to process record:", error);
      results.push({ success: false, error: error.message });
    }
  }

  console.log("Processing complete:", JSON.stringify(results, null, 2));
  return { statusCode: 200, results };
};

async function processRecord(record) {
  const srcBucket = record.s3.bucket.name;
  const srcKey = decodeURIComponent(record.s3.object.key.replace(/\+/g, " "));
  const fileSize = record.s3.object.size;

  console.log(`Processing: ${srcKey} (${fileSize} bytes)`);

  // Parse key format: {userId}/temp/{timestamp}-{fileId}.{ext}
  const keyParts = srcKey.split("/");

  if (keyParts.length < 3 || keyParts[1] !== "temp") {
    console.log("Invalid key format, skipping:", srcKey);
    return { success: false, reason: "Invalid key format" };
  }

  const userId = keyParts[0];
  const filename = keyParts[keyParts.length - 1];
  const fileType = getFileType(filename);
  const fileId = extractFileId(filename);

  console.log(`User: ${userId}, Type: ${fileType}, FileId: ${fileId}`);

  // Download file from uploads bucket
  const fileData = await s3
    .getObject({
      Bucket: srcBucket,
      Key: srcKey,
    })
    .promise();

  let assetKeys = {};
  let processedData = {};

  // Process based on file type
  if (fileType === "image") {
    const result = await processImage(
      userId,
      filename,
      fileData.Body,
      fileData.ContentType
    );
    assetKeys = result.assetKeys;
    processedData = result.metadata;
  } else if (fileType === "document") {
    assetKeys = await moveDocument(
      userId,
      filename,
      fileData.Body,
      fileData.ContentType
    );
  } else if (fileType === "video") {
    assetKeys = await moveVideo(
      userId,
      filename,
      fileData.Body,
      fileData.ContentType
    );
  } else {
    assetKeys = await moveOther(
      userId,
      filename,
      fileData.Body,
      fileData.ContentType
    );
  }

  // Delete from uploads bucket (complete the "move")
  await s3
    .deleteObject({
      Bucket: srcBucket,
      Key: srcKey,
    })
    .promise();

  console.log(`Deleted temp file: ${srcKey}`);

  // Update metadata in DynamoDB
  if (fileId) {
    await updateMetadata(userId, fileId, {
      assetKeys,
      fileType,
      processedData,
      processedAt: Date.now(),
    });
  }

  return {
    success: true,
    userId,
    fileId,
    fileType,
    assetKeys,
  };
}

async function processImage(userId, filename, buffer, contentType) {
  console.log("Processing image:", filename);

  const baseFilename = filename.replace(/\.[^/.]+$/, ""); // Remove extension
  const assetKeys = {};
  const metadata = {};

  try {
    // Get image metadata
    const image = sharp(buffer);
    const imageMetadata = await image.metadata();

    metadata.width = imageMetadata.width;
    metadata.height = imageMetadata.height;
    metadata.format = imageMetadata.format;

    console.log(
      `Image dimensions: ${imageMetadata.width}x${imageMetadata.height}`
    );

    // Save original
    const originalKey = `${userId}/images/originals/${filename}`;
    await s3
      .putObject({
        Bucket: process.env.ASSETS_BUCKET,
        Key: originalKey,
        Body: buffer,
        ContentType: contentType,
        CacheControl: "max-age=31536000", // 1 year
      })
      .promise();

    assetKeys.original = originalKey;
    console.log(`Saved original: ${originalKey}`);

    // Generate resized variants
    for (const [sizeName, dimensions] of Object.entries(IMAGE_SIZES)) {
      try {
        // Skip if original is smaller than target size
        if (dimensions.width && imageMetadata.width < dimensions.width) {
          console.log(`Skipping ${sizeName}: original is smaller`);
          continue;
        }

        const resized = await sharp(buffer)
          .resize({
            width: dimensions.width,
            height: dimensions.height,
            fit: dimensions.fit || "inside",
            withoutEnlargement: true,
          })
          .jpeg({ quality: 85, progressive: true })
          .toBuffer();

        const resizedKey = `${userId}/images/${sizeName}/${baseFilename}.jpg`;

        await s3
          .putObject({
            Bucket: process.env.ASSETS_BUCKET,
            Key: resizedKey,
            Body: resized,
            ContentType: "image/jpeg",
            CacheControl: "max-age=31536000",
          })
          .promise();

        assetKeys[sizeName] = resizedKey;
        console.log(`Saved ${sizeName}: ${resizedKey}`);
      } catch (resizeError) {
        console.error(`Failed to create ${sizeName}:`, resizeError.message);
      }
    }
  } catch (error) {
    console.error("Image processing error:", error);
    throw error;
  }

  return { assetKeys, metadata };
}

async function moveDocument(userId, filename, buffer, contentType) {
  console.log("Moving document:", filename);

  const destKey = `${userId}/documents/${filename}`;

  await s3
    .putObject({
      Bucket: process.env.ASSETS_BUCKET,
      Key: destKey,
      Body: buffer,
      ContentType: contentType || "application/octet-stream",
      CacheControl: "max-age=31536000",
    })
    .promise();

  console.log(`Saved document: ${destKey}`);

  return { original: destKey };
}

async function moveVideo(userId, filename, buffer, contentType) {
  console.log("Moving video:", filename);

  const destKey = `${userId}/videos/originals/${filename}`;

  await s3
    .putObject({
      Bucket: process.env.ASSETS_BUCKET,
      Key: destKey,
      Body: buffer,
      ContentType: contentType || "video/mp4",
      CacheControl: "max-age=31536000",
    })
    .promise();

  console.log(`Saved video: ${destKey}`);

  return { original: destKey };
}

async function moveOther(userId, filename, buffer, contentType) {
  console.log("Moving other file:", filename);

  const destKey = `${userId}/files/${filename}`;

  await s3
    .putObject({
      Bucket: process.env.ASSETS_BUCKET,
      Key: destKey,
      Body: buffer,
      ContentType: contentType || "application/octet-stream",
      CacheControl: "max-age=31536000",
    })
    .promise();

  console.log(`Saved file: ${destKey}`);

  return { original: destKey };
}

async function updateMetadata(userId, fileId, data) {
  console.log(`Updating metadata for ${userId}/${fileId}`);

  try {
    await dynamodb
      .update({
        TableName: process.env.METADATA_TABLE,
        Key: {
          userId,
          fileId,
        },
        UpdateExpression:
          "SET #status = :status, assetKeys = :assetKeys, fileType = :fileType, processedData = :processedData, processedAt = :processedAt, updatedAt = :updatedAt",
        ExpressionAttributeNames: {
          "#status": "status",
        },
        ExpressionAttributeValues: {
          ":status": "completed",
          ":assetKeys": data.assetKeys,
          ":fileType": data.fileType,
          ":processedData": data.processedData || {},
          ":processedAt": data.processedAt,
          ":updatedAt": new Date().toISOString(),
        },
      })
      .promise();

    console.log("Metadata updated successfully");
  } catch (error) {
    console.error("Failed to update metadata:", error);
    // Don't throw - file is already processed
  }
}

function getFileType(filename) {
  const ext = filename.split(".").pop().toLowerCase();

  if (IMAGE_EXTENSIONS.includes(ext)) return "image";
  if (DOCUMENT_EXTENSIONS.includes(ext)) return "document";
  if (VIDEO_EXTENSIONS.includes(ext)) return "video";

  return "other";
}

function extractFileId(filename) {
  // Extract fileId from format: {timestamp}-{fileId}.{ext}
  const match = filename.match(/-(file_[a-f0-9]+)\./);
  return match ? match[1] : null;
}
