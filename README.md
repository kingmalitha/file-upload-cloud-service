# 📁 File Upload Cloud Service

A modern, scalable serverless file upload system with automatic image processing, CDN distribution, and user-based file organization. Built with **NestJS**, **React**, **AWS Lambda**, **S3**, and **DynamoDB**.

![Status](https://img.shields.io/badge/status-active-brightgreen)
![License](https://img.shields.io/badge/license-UNLICENSED-blue)
![Node Version](https://img.shields.io/badge/node-18%2B-green)

---

## 📚 Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Technology Stack](#technology-stack)
- [Installation](#installation)
- [Usage](#usage)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [API Documentation](#api-documentation)
- [Development](#development)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [Support](#support)

---

## ✨ Features

### Core Features

- 🚀 **Serverless Architecture** - Automatic scaling with AWS Lambda
- 📤 **File Upload** - Direct-to-S3 uploads with presigned URLs
- 🖼️ **Image Processing** - Automatic resizing into multiple variants (thumbnail, small, medium, large)
- 📄 **Multi-Format Support** - Images, PDFs, documents, videos, and more
- 🔐 **User Authentication** - JWT-based auth with registration and login
- 👥 **User-Based Organization** - Files organized by user ID
- 🌍 **Global CDN** - CloudFront distribution for fast asset delivery
- 💾 **Metadata Management** - DynamoDB for tracking file status and details
- 🔄 **Automatic Processing** - S3 triggers Lambda for file processing
- 📊 **Monitoring** - CloudWatch logs and metrics

### Technical Features

- ✅ Input validation (DTOs and decorators)
- ✅ Error handling and custom exceptions
- ✅ Security (CORS, JWT authentication)
- ✅ Rate limiting ready
- ✅ API documentation with Swagger
- ✅ Unit and integration tests
- ✅ Environment configuration management
- ✅ Responsive UI with TailwindCSS
- ✅ TypeScript throughout

---

## 🏗️ Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    User Frontend (React)                     │
│               • File Upload Interface                        │
│               • Authentication                              │
│               • Gallery View                                │
└────────────────────┬────────────────────────────────────────┘
                     │ HTTPS
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                 Backend API (NestJS)                        │
│  • Authentication (JWT)                                     │
│  • Presigned URL Generation                                 │
│  • File Metadata Management                                 │
│  • User Management                                          │
└────┬────────────────────────────────────────────────────────┘
     │
     ├─────────────────────────────────────────┐
     │                                         │
     ▼                                         ▼
┌─────────────────────┐            ┌──────────────────────┐
│   S3 Uploads        │            │  DynamoDB            │
│   (Temporary)       │            │  (Metadata)          │
└─────────────────────┘            └──────────────────────┘
     │
     │ (S3 Events)
     │
     ▼
┌─────────────────────────────────────────────────────────────┐
│              Lambda: Resize Function                        │
│  • Process images (create variants)                        │
│  • Move documents, videos                                  │
│  • Update DynamoDB metadata                                │
└────┬────────────────────────────────────────────────────────┘
     │
     ▼
┌──────────────────────────────────────────────────────────────┐
│                S3 Assets Bucket (Final)                      │
│  {userId}/                                                  │
│  ├── images/{thumbnail|small|medium|large}/               │
│  ├── documents/                                            │
│  ├── videos/                                               │
│  └── files/                                                │
└──────────────────────────────────────────────────────────────┘
     │
     ▼
┌──────────────────────────────────────────────────────────────┐
│              CloudFront CDN (Global Cache)                  │
│         • Low-latency asset delivery                       │
│         • Automatic compression                            │
│         • Edge caching                                     │
└──────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **User Authenticates** → Backend validates credentials, returns JWT token
2. **User Requests Upload URL** → Backend generates presigned S3 URL
3. **User Uploads File** → Direct upload to S3 uploads bucket
4. **S3 Triggers Lambda** → Event notification on file creation
5. **Lambda Processes** → Resizes images, moves files, updates metadata
6. **Files Served via CDN** → CloudFront delivers processed assets globally

---

## 📂 Project Structure

```
file-upload-cloud-service/
├── backend/                          # NestJS API Server
│   ├── src/
│   │   ├── main.ts                   # Application entry point
│   │   ├── app.module.ts             # Root module
│   │   ├── app.controller.ts         # Root controller
│   │   ├── app.service.ts            # Root service
│   │   │
│   │   ├── auth/                     # Authentication module
│   │   │   ├── auth.controller.ts    # Auth endpoints
│   │   │   ├── auth.service.ts       # Auth logic
│   │   │   ├── auth.module.ts
│   │   │   ├── dto/                  # Data transfer objects
│   │   │   │   ├── register.dto.ts
│   │   │   │   ├── login.dto.ts
│   │   │   │   └── user.dto.ts
│   │   │   └── strategy/
│   │   │       └── jwt.strategy.ts   # JWT passport strategy
│   │   │
│   │   ├── users/                    # Users module
│   │   │   ├── user.entity.ts        # User data model
│   │   │   └── users.service.ts
│   │   │
│   │   ├── upload/                   # File upload module
│   │   │   ├── upload.controller.ts  # Upload endpoints
│   │   │   ├── upload.service.ts     # Upload logic
│   │   │   ├── upload.module.ts
│   │   │   └── dto/
│   │   │       └── initiate-upload.dto.ts
│   │   │
│   │   ├── aws/                      # AWS integration
│   │   │   ├── s3.service.ts         # S3 operations
│   │   │   ├── dynamodb.service.ts   # DynamoDB operations
│   │   │   ├── aws.module.ts
│   │   │   └── dto/
│   │   │       └── dynamodb.dto.ts
│   │   │
│   │   ├── db/                       # Database layer
│   │   │   └── users.db.ts           # User persistence
│   │   │
│   │   └── common/                   # Shared utilities
│   │       ├── decorators/
│   │       │   ├── current-user.decorator.ts
│   │       │   └── public.decorator.ts
│   │       └── guards/
│   │           └── jwt.guard.ts      # JWT authentication guard
│   │
│   ├── test/                         # E2E tests
│   │   ├── app.e2e-spec.ts
│   │   └── jest-e2e.json
│   │
│   ├── package.json                  # Dependencies
│   ├── tsconfig.json                 # TypeScript config
│   ├── eslint.config.mjs             # ESLint configuration
│   ├── nest-cli.json                 # NestJS CLI config
│   └── README.md                     # Backend documentation
│
├── frontend/                          # React Application
│   ├── src/
│   │   ├── main.tsx                  # Application entry
│   │   ├── App.tsx                   # Root component
│   │   ├── App.css                   # Global styles
│   │   ├── components/               # React components
│   │   ├── pages/                    # Page components
│   │   └── utils/                    # Utility functions
│   │
│   ├── public/                       # Static assets
│   ├── package.json                  # Dependencies
│   ├── tsconfig.json                 # TypeScript config
│   ├── vite.config.ts                # Vite configuration
│   └── tailwind.config.ts            # TailwindCSS config
│
├── infrastructure/                    # Infrastructure as Code
│   ├── cloud-formation/              # CloudFormation templates
│   │   ├── template.yml              # AWS resource definitions
│   │   └── README.md                 # Deployment guide
│   │
│   └── lamba/                        # Lambda functions
│       ├── resize-lambda-function/   # Image resize processor
│       │   ├── index.js              # Lambda handler
│       │   └── package.json
│       │
│       ├── deploy-lambda.sh          # Deployment script
│       └── README.md                 # Lambda documentation
│
└── README.md                         # This file
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** v18+ and **npm** or **pnpm**
- **AWS Account** with appropriate permissions
- **AWS CLI** configured with credentials
- **Git** for cloning the repository

### 5-Minute Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/yourusername/file-upload-cloud-service.git
   cd file-upload-cloud-service
   ```

2. **Install backend dependencies**

   ```bash
   cd backend
   pnpm install
   ```

3. **Configure environment**

   ```bash
   cp .env.example .env
   # Edit .env with your AWS credentials and settings
   ```

4. **Start backend**

   ```bash
   pnpm start:dev
   # Backend runs on http://localhost:3000
   ```

5. **In another terminal, start frontend**

   ```bash
   cd frontend
   pnpm install
   pnpm dev
   # Frontend runs on http://localhost:5173
   ```

6. **Deploy infrastructure (first time only)**
   ```bash
   cd infrastructure/cloud-formation
   bash deploy.sh
   # Follow prompts to deploy CloudFormation stack
   ```

---

## 🛠️ Technology Stack

### Frontend

| Technology       | Version | Purpose      |
| ---------------- | ------- | ------------ |
| **React**        | 19.x    | UI framework |
| **TypeScript**   | 5.9+    | Type safety  |
| **Vite**         | 7.x     | Build tool   |
| **TailwindCSS**  | 4.x     | Styling      |
| **React Router** | Latest  | Routing      |
| **Axios**        | Latest  | HTTP client  |

### Backend

| Technology          | Version | Purpose          |
| ------------------- | ------- | ---------------- |
| **NestJS**          | 11.x    | Framework        |
| **TypeScript**      | 5.7+    | Type safety      |
| **Passport**        | Latest  | Authentication   |
| **JWT**             | Latest  | Token-based auth |
| **AWS SDK v3**      | 3.9+    | AWS services     |
| **Bcrypt**          | 6.x     | Password hashing |
| **Class Validator** | 0.14+   | DTO validation   |

### Infrastructure

| Service                | Purpose                         |
| ---------------------- | ------------------------------- |
| **AWS S3**             | File storage (uploads & assets) |
| **AWS Lambda**         | Serverless processing           |
| **AWS DynamoDB**       | Metadata database               |
| **AWS CloudFront**     | CDN for assets                  |
| **AWS CloudFormation** | Infrastructure as Code          |
| **AWS IAM**            | Access control                  |

### DevTools

| Tool          | Purpose         |
| ------------- | --------------- |
| **ESLint**    | Code linting    |
| **Prettier**  | Code formatting |
| **Jest**      | Unit testing    |
| **Supertest** | API testing     |

---

## 📦 Installation

### Full Installation Guide

#### 1. Clone Repository

```bash
git clone https://github.com/yourusername/file-upload-cloud-service.git
cd file-upload-cloud-service
```

#### 2. Backend Setup

```bash
cd backend

# Install dependencies
pnpm install

# Create environment file
cat > .env << 'EOF'
# Server
NODE_ENV=development
PORT=3000

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRATION=7d

# AWS
AWS_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key

# S3 Buckets
UPLOADS_BUCKET=myapp-dev-uploads-123456789
ASSETS_BUCKET=myapp-dev-assets-123456789

# DynamoDB
METADATA_TABLE=myapp-dev-file-metadata

# CDN
CDN_DOMAIN=d123abc.cloudfront.net
EOF

# Install AWS CloudFormation stack first (see Deployment section)
```

#### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
pnpm install

# Create environment file
cat > .env << 'EOF'
VITE_API_URL=http://localhost:3000
VITE_API_TIMEOUT=30000
EOF
```

#### 4. AWS Infrastructure Setup

See [Infrastructure Deployment](#deployment) section for detailed CloudFormation setup.

---

## 💻 Usage

### Backend API

The backend provides RESTful endpoints for authentication, file uploads, and metadata management.

#### Start Development Server

```bash
cd backend
pnpm start:dev
```

Access Swagger API documentation at: **http://localhost:3000/api**

#### Main Endpoints

**Authentication**

```bash
# Register
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}

# Login
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**File Upload**

```bash
# Initiate upload (get presigned URL)
POST /upload/initiate
Authorization: Bearer {JWT_TOKEN}
Content-Type: application/json

{
  "filename": "vacation.jpg",
  "fileType": "image/jpeg",
  "fileSize": 2048576
}

# Response
{
  "fileId": "file_abc123xyz789",
  "presignedUrl": "https://s3.amazonaws.com/...",
  "expiresIn": 3600
}
```

### Frontend Application

Modern React UI for file uploads and management.

#### Start Development Server

```bash
cd frontend
pnpm dev
```

Access frontend at: **http://localhost:5173**

#### Features

- 📝 User registration and login
- 📤 Drag-and-drop file upload
- 🖼️ Image gallery with processed variants
- 📊 File management and metadata view
- 🔒 JWT token management
- 📱 Responsive design

---

## ⚙️ Configuration

### Environment Variables

#### Backend (.env)

```env
# Server Configuration
NODE_ENV=development|staging|production
PORT=3000

# JWT Configuration
JWT_SECRET=your-jwt-secret-key
JWT_EXPIRATION=7d

# AWS Configuration
AWS_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY

# S3 Configuration
UPLOADS_BUCKET=myapp-dev-uploads-123456789
ASSETS_BUCKET=myapp-dev-assets-123456789

# DynamoDB Configuration
METADATA_TABLE=myapp-dev-file-metadata

# CDN Configuration
CDN_DOMAIN=d123abc.cloudfront.net

# Database (if using external DB)
DATABASE_URL=mongodb+srv://user:pass@cluster.mongodb.net/dbname

# Rate Limiting (optional)
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_MAX_REQUESTS=100
```

#### Frontend (.env)

```env
# API Configuration
VITE_API_URL=http://localhost:3000
VITE_API_TIMEOUT=30000

# Other configurations
VITE_APP_TITLE=File Upload Service
```

### Secrets Management

**Production Security**:

1. Use AWS Secrets Manager:

   ```bash
   aws secretsmanager create-secret \
     --name prod/nestjs-api \
     --secret-string file://secrets.json
   ```

2. Never commit `.env` files to git
3. Add `.env` to `.gitignore` (already configured)
4. Use different credentials per environment

---

## 🚀 Deployment

### Infrastructure Deployment (AWS CloudFormation)

Detailed infrastructure setup instructions are in:
**`infrastructure/cloud-formation/README.md`**

**Quick deploy:**

```bash
cd infrastructure/cloud-formation

# Set your project parameters
export PROJECT_NAME=myapp
export ENVIRONMENT=dev
export AWS_REGION=ap-southeast-1

# Validate template
aws cloudformation validate-template \
  --template-body file://template.yml \
  --region $AWS_REGION

# Create stack
aws cloudformation create-stack \
  --stack-name "$PROJECT_NAME-$ENVIRONMENT-stack" \
  --template-body file://template.yml \
  --parameters \
    ParameterKey=ProjectName,ParameterValue="$PROJECT_NAME" \
    ParameterKey=Environment,ParameterValue="$ENVIRONMENT" \
  --capabilities CAPABILITY_NAMED_IAM \
  --region "$AWS_REGION"

# Monitor creation
aws cloudformation wait stack-create-complete \
  --stack-name "$PROJECT_NAME-$ENVIRONMENT-stack" \
  --region "$AWS_REGION"

echo "✓ Infrastructure deployed!"
```

### Lambda Function Deployment

Deploy the file processing Lambda function:

```bash
cd infrastructure/lamba

# Make script executable
chmod +x deploy-lambda.sh

# Deploy
./deploy-lambda.sh
```

Detailed Lambda deployment guide: **`infrastructure/lamba/README.md`**

### Backend Deployment (Docker/Container)

Build Docker image:

```bash
cd backend

docker build -t file-upload-api:latest .

docker run -p 3000:3000 \
  -e NODE_ENV=production \
  -e JWT_SECRET=your-secret \
  -e AWS_ACCESS_KEY_ID=your-key \
  -e AWS_SECRET_ACCESS_KEY=your-secret \
  file-upload-api:latest
```

### Frontend Deployment (Vercel/S3+CloudFront)

**Option 1: Vercel** (Recommended)

```bash
cd frontend

# Install Vercel CLI
npm install -g vercel

# Deploy
vercel
```

**Option 2: S3 + CloudFront**

```bash
cd frontend

# Build
pnpm build

# Deploy to S3
aws s3 sync dist/ s3://myapp-frontend-bucket/ --delete

# Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id E123ABCD \
  --paths "/*"
```

---

## 📚 API Documentation

### Swagger/OpenAPI

The backend includes Swagger UI for interactive API documentation.

**Access at**: http://localhost:3000/api

### Core Endpoints

#### Authentication Endpoints

| Method | Endpoint         | Description                      |
| ------ | ---------------- | -------------------------------- |
| POST   | `/auth/register` | Register new user                |
| POST   | `/auth/login`    | User login (returns JWT)         |
| GET    | `/auth/profile`  | Get current user (requires auth) |

#### Upload Endpoints

| Method | Endpoint                | Description                       |
| ------ | ----------------------- | --------------------------------- |
| POST   | `/upload/initiate`      | Get presigned S3 URL              |
| GET    | `/upload/files`         | List user's files (requires auth) |
| GET    | `/upload/files/:fileId` | Get file metadata                 |
| DELETE | `/upload/files/:fileId` | Delete file (requires auth)       |

#### User Endpoints

| Method | Endpoint    | Description              |
| ------ | ----------- | ------------------------ |
| GET    | `/users/me` | Get current user profile |
| PUT    | `/users/me` | Update user profile      |

### Example Requests

**Register User**

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "securePassword123"
  }'
```

**Login**

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "securePassword123"
  }'
```

**Initiate Upload**

```bash
curl -X POST http://localhost:3000/upload/initiate \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "filename": "photo.jpg",
    "fileType": "image/jpeg",
    "fileSize": 2048576
  }'
```

---

## 👨‍💻 Development

### Project Setup

1. **Install dependencies**

   ```bash
   cd backend
   pnpm install

   cd ../frontend
   pnpm install
   ```

2. **Start development servers**

   ```bash
   # Terminal 1: Backend
   cd backend
   pnpm start:dev

   # Terminal 2: Frontend
   cd frontend
   pnpm dev
   ```

3. **Watch for changes and auto-reload**
   - Backend: Runs in watch mode automatically
   - Frontend: Vite handles HMR (hot module replacement)

### Code Quality

#### Linting

```bash
# Backend
cd backend
pnpm lint

# Frontend
cd frontend
pnpm lint
```

#### Formatting

```bash
# Backend
cd backend
pnpm format

# Frontend
cd frontend
pnpm format
```

#### Testing

```bash
# Backend - Unit tests
cd backend
pnpm test

# Backend - With coverage
pnpm test:cov

# Backend - Watch mode
pnpm test:watch

# Backend - E2E tests
pnpm test:e2e
```

### Adding New Features

#### Backend: Add New Endpoint

1. Create a new module:

   ```bash
   nest g module features/my-feature
   ```

2. Generate controller and service:

   ```bash
   nest g controller features/my-feature
   nest g service features/my-feature
   ```

3. Implement logic and register in module

#### Frontend: Add New Page

1. Create page component in `src/pages/`
2. Add route in `src/App.tsx`
3. Create corresponding API service in `src/services/`

### Git Workflow

```bash
# Create feature branch
git checkout -b feature/my-feature

# Make changes
git add .
git commit -m "feat: description of changes"

# Push and create pull request
git push origin feature/my-feature
```

---

## 🔧 Troubleshooting

### Common Issues

#### Backend won't start

```bash
# Clear node_modules and reinstall
cd backend
rm -rf node_modules pnpm-lock.yaml
pnpm install

# Check port 3000 is available
lsof -i :3000

# Start with explicit port
PORT=3001 pnpm start:dev
```

#### S3 permissions errors

```bash
# Verify AWS credentials
aws sts get-caller-identity

# Check IAM policy includes S3 permissions
aws iam get-role-policy \
  --role-name your-role-name \
  --policy-name your-policy
```

#### Lambda function not processing files

```bash
# Check S3 bucket notification configuration
aws s3api get-bucket-notification-configuration \
  --bucket your-uploads-bucket

# View Lambda logs
aws logs tail /aws/lambda/your-function-name --follow
```

#### Frontend API connection errors

```bash
# Check backend is running
curl http://localhost:3000/health

# Verify CORS configuration in NestJS
# Check CORS_ORIGIN in backend configuration

# Check frontend API URL in .env
cat frontend/.env
```

### Debug Mode

**Backend**

```bash
cd backend
pnpm start:debug
# Node debugger starts on port 9229
# Open chrome://inspect in browser
```

**Frontend**

```bash
cd frontend
pnpm dev
# Open DevTools (F12) for React debugging
# Install React Developer Tools browser extension
```

---

## 📊 Monitoring & Logging

### CloudWatch Logs

View Lambda function logs:

```bash
# Stream logs in real-time
aws logs tail /aws/lambda/myapp-dev-resize --follow

# View logs from past hour
aws logs filter-log-events \
  --log-group-name /aws/lambda/myapp-dev-resize \
  --start-time $(($(date +%s%N | cut -b1-13) - 3600000))
```

### Application Metrics

```bash
# CPU and memory usage
aws cloudwatch get-metric-statistics \
  --namespace AWS/Lambda \
  --metric-name Duration \
  --dimensions Name=FunctionName,Value=myapp-dev-resize \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-02T00:00:00Z \
  --period 3600 \
  --statistics Average,Maximum
```

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. **Fork the repository**
2. **Create feature branch**: `git checkout -b feature/amazing-feature`
3. **Make your changes**
4. **Run tests**: `pnpm test`
5. **Commit**: `git commit -m 'feat: add amazing feature'`
6. **Push**: `git push origin feature/amazing-feature`
7. **Open Pull Request**

### Coding Standards

- Use TypeScript for type safety
- Follow ESLint rules
- Add tests for new features
- Update documentation
- Use meaningful commit messages

---

## 📝 Documentation

Detailed documentation for each component:

- **[Backend Documentation](./backend/README.md)** - API setup and usage
- **[Frontend Documentation](./frontend/README.md)** - UI components and setup
- **[Infrastructure Deployment](./infrastructure/cloud-formation/README.md)** - CloudFormation guide
- **[Lambda Deployment](./infrastructure/lamba/README.md)** - Lambda function guide

---

## 📄 License

This project is UNLICENSED. All rights reserved.

---

## 💬 Support & Contact

For support and questions:

- 📧 Email: support@example.com
- 🐛 Issues: [GitHub Issues](https://github.com/yourusername/file-upload-cloud-service/issues)
- 💬 Discussions: [GitHub Discussions](https://github.com/yourusername/file-upload-cloud-service/discussions)

---

## 🗺️ Roadmap

### v1.0.0 (Current)

- ✅ Basic file upload
- ✅ Image processing
- ✅ User authentication
- ✅ File metadata tracking

### v1.1.0 (Planned)

- 📋 Advanced file sharing
- 📋 Batch uploads
- 📋 File versioning
- 📋 Webhook notifications

### v2.0.0 (Planned)

- 📋 Real-time collaboration
- 📋 Advanced search
- 📋 AI-powered tagging
- 📋 Mobile app

---

## 📚 Additional Resources

### Official Documentation

- [NestJS Docs](https://docs.nestjs.com)
- [React Docs](https://react.dev)
- [AWS Documentation](https://docs.aws.amazon.com)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)

### Tutorials & Guides

- [AWS S3 Developer Guide](https://docs.aws.amazon.com/s3/)
- [AWS Lambda Guide](https://docs.aws.amazon.com/lambda/)
- [REST API Best Practices](https://restfulapi.net)
- [Cloud Architecture Patterns](https://docs.microsoft.com/en-us/azure/architecture/patterns)

---

## 🎯 Quick Links

| Link                                                                | Purpose                |
| ------------------------------------------------------------------- | ---------------------- |
| [Backend Setup](./backend/README.md)                                | Backend configuration  |
| [Frontend Setup](./frontend/README.md)                              | Frontend configuration |
| [Infrastructure Deploy](./infrastructure/cloud-formation/README.md) | AWS setup              |
| [Lambda Deploy](./infrastructure/lamba/README.md)                   | Lambda function setup  |
| [API Documentation](http://localhost:3000/api)                      | Swagger UI (local)     |

---

<div align="center">

**Made with ❤️ for cloud-native file management**

[⬆ Back to Top](#-file-upload-cloud-service)

</div>
