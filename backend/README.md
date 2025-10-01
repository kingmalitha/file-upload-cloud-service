# Backend — File Upload Cloud Service

## Purpose

This is a small NestJS backend that provides user authentication and upload orchestration for a file-upload cloud service. It issues pre-signed S3 upload URLs, records metadata to DynamoDB, and integrates with an image-resize Lambda (infrastructure folder).

## Key modules

- `src/auth/` — JWT auth (register/login, DTOs, strategy).
- `src/upload/` — Upload endpoints and logic (returns pre-signed S3 URLs).
- `src/aws/` — S3 and DynamoDB helper services.
- `src/users/` & `src/db/` — user entity and simple local users DB.

## Key endpoints

- POST /auth/register — Register a new user (returns created user info).
- POST /auth/login — Login and receive a JWT token.
- POST /upload/initiate — (Protected) Request a pre-signed S3 upload URL and related metadata.

## How to get started (dev)

1. Install dependencies:

```bash
pnpm install
```

2. Create a `.env` in the `backend/` folder (copy from your own env template) and set at minimum:

- AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION
- JWT_SECRET
- Any DynamoDB/S3 names used by the project

3. Start the app in development mode:

```bash
pnpm start:dev
```

4. Use the auth endpoints to register/login and include the returned JWT in the `Authorization: Bearer <token>` header when calling protected endpoints like `/upload/initiate`.

Notes

- The repository contains an `infrastructure/` folder with CloudFormation and a `lamba/resize-lambda-function/` (image-resize) for deployment.
- If you want, I can expand this README with exact example requests (curl), a full `.env` template, and quick local testing instructions (e.g., LocalStack).
