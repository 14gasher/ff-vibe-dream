# Deployment and Operations

## Deployment Architecture

### Application Variants

#### 1. CLI Application (Primary)
```
┌─────────────────────────────────────┐
│           CLI Package               │
├─────────────────────────────────────┤
│  • Standalone executable           │
│  • Cross-platform binaries         │
│  • Local data storage              │
│  • Offline-first operation         │
└─────────────────────────────────────┘
```

#### 2. Web Application (Optional)
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend API   │    │   Database      │
│   (React SPA)   │◄──►│   (Node.js)     │◄──►│   (PostgreSQL)  │
│   Static Files  │    │   Express       │    │   Redis Cache   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

#### 3. Desktop Application (Future)
```
┌─────────────────────────────────────┐
│        Electron Wrapper            │
├─────────────────────────────────────┤
│  • Web app bundled                 │
│  • Native OS integration          │
│  • Auto-updates                   │
│  • Offline capabilities           │
└─────────────────────────────────────┘
```

## CLI Application Deployment

### Build Process
```typescript
// build.config.ts
import { defineConfig } from 'rollup';
import typescript from '@rollup/plugin-typescript';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import json from '@rollup/plugin-json';

export default defineConfig({
  input: 'src/cli/index.ts',
  output: [
    {
      file: 'dist/cli.js',
      format: 'cjs',
      banner: '#!/usr/bin/env node'
    }
  ],
  plugins: [
    typescript(),
    nodeResolve({ preferBuiltins: true }),
    commonjs(),
    json()
  ],
  external: ['sqlite3', 'fs', 'path', 'os']
});
```

### Package Configuration
```json
{
  "name": "fantasy-football-draft-helper",
  "version": "1.0.0",
  "description": "AI-powered fantasy football auction draft assistant",
  "main": "dist/cli.js",
  "bin": {
    "ff-draft": "dist/cli.js",
    "fantasy-draft": "dist/cli.js"
  },
  "files": [
    "dist/",
    "README.md",
    "LICENSE"
  ],
  "engines": {
    "node": ">=18.0.0"
  },
  "keywords": [
    "fantasy-football",
    "draft",
    "auction",
    "cli",
    "typescript"
  ],
  "scripts": {
    "build": "rollup -c",
    "build:binaries": "pkg dist/cli.js --targets node18-linux-x64,node18-macos-x64,node18-win-x64",
    "prepublishOnly": "npm run build"
  }
}
```

### Binary Distribution
```bash
# Using pkg to create standalone executables
npm install -g pkg

# Build for multiple platforms
pkg dist/cli.js --targets node18-linux-x64,node18-macos-x64,node18-win-x64 --out-path binaries/

# Results in:
# binaries/ff-draft-linux
# binaries/ff-draft-macos  
# binaries/ff-draft-win.exe
```

### Installation Methods

#### NPM Installation
```bash
# Global installation
npm install -g fantasy-football-draft-helper

# Usage
ff-draft --help
```

#### Direct Binary Download
```bash
# Download and install script
curl -fsSL https://raw.githubusercontent.com/user/ff-draft/main/install.sh | bash

# Manual download
wget https://github.com/user/ff-draft/releases/latest/download/ff-draft-linux
chmod +x ff-draft-linux
sudo mv ff-draft-linux /usr/local/bin/ff-draft
```

## Web Application Deployment

### Infrastructure as Code (Terraform)
```hcl
# infrastructure/main.tf
provider "aws" {
  region = var.aws_region
}

# S3 bucket for frontend static files
resource "aws_s3_bucket" "frontend" {
  bucket = "${var.app_name}-frontend-${var.environment}"
}

resource "aws_s3_bucket_public_access_block" "frontend" {
  bucket = aws_s3_bucket.frontend.id
  
  block_public_acls       = false
  block_public_policy     = false
  ignore_public_acls      = false
  restrict_public_buckets = false
}

# CloudFront distribution
resource "aws_cloudfront_distribution" "frontend" {
  origin {
    domain_name = aws_s3_bucket.frontend.bucket_regional_domain_name
    origin_id   = "S3-${aws_s3_bucket.frontend.bucket}"
    
    s3_origin_config {
      origin_access_identity = aws_cloudfront_origin_access_identity.frontend.cloudfront_access_identity_path
    }
  }
  
  enabled             = true
  default_root_object = "index.html"
  
  default_cache_behavior {
    allowed_methods        = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods         = ["GET", "HEAD"]
    target_origin_id       = "S3-${aws_s3_bucket.frontend.bucket}"
    compress               = true
    viewer_protocol_policy = "redirect-to-https"
    
    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }
  }
}

# ECS cluster for backend API
resource "aws_ecs_cluster" "main" {
  name = "${var.app_name}-${var.environment}"
  
  capacity_providers = ["FARGATE"]
  
  default_capacity_provider_strategy {
    capacity_provider = "FARGATE"
    weight           = 1
  }
}

# RDS PostgreSQL database
resource "aws_db_instance" "main" {
  identifier = "${var.app_name}-${var.environment}"
  
  engine         = "postgres"
  engine_version = "14.9"
  instance_class = "db.t3.micro"
  
  allocated_storage     = 20
  max_allocated_storage = 100
  storage_encrypted     = true
  
  db_name  = var.db_name
  username = var.db_username
  password = var.db_password
  
  vpc_security_group_ids = [aws_security_group.rds.id]
  db_subnet_group_name   = aws_db_subnet_group.main.name
  
  backup_retention_period = 7
  backup_window          = "03:00-04:00"
  maintenance_window     = "sun:04:00-sun:05:00"
  
  skip_final_snapshot = var.environment != "production"
}

# ElastiCache Redis for caching
resource "aws_elasticache_subnet_group" "main" {
  name       = "${var.app_name}-${var.environment}"
  subnet_ids = aws_subnet.private[*].id
}

resource "aws_elasticache_replication_group" "main" {
  replication_group_id       = "${var.app_name}-${var.environment}"
  description                = "Redis cluster for ${var.app_name}"
  
  node_type                  = "cache.t3.micro"
  port                       = 6379
  parameter_group_name       = "default.redis7"
  
  num_cache_clusters         = 2
  automatic_failover_enabled = true
  multi_az_enabled          = true
  
  subnet_group_name = aws_elasticache_subnet_group.main.name
  security_group_ids = [aws_security_group.redis.id]
}
```

### Docker Configuration
```dockerfile
# Dockerfile.api
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

FROM node:18-alpine AS runtime

RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001

WORKDIR /app
COPY --from=builder --chown=nextjs:nodejs /app/dist ./dist
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json

USER nextjs

EXPOSE 3000

CMD ["node", "dist/server.js"]
```

```dockerfile
# Dockerfile.frontend
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine AS runtime

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

### CI/CD Pipeline (GitHub Actions)
```yaml
# .github/workflows/deploy.yml
name: Deploy Application

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

env:
  AWS_REGION: us-east-1
  ECR_REPOSITORY: ff-draft-api

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm run test:ci
      
      - name: Run type check
        run: npm run type-check
      
      - name: Run linting
        run: npm run lint

  build-cli:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build CLI
        run: npm run build:cli
      
      - name: Create binaries
        run: npm run build:binaries
      
      - name: Upload binaries
        uses: actions/upload-artifact@v3
        with:
          name: cli-binaries
          path: binaries/

  deploy-web:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v2
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ env.AWS_REGION }}
      
      - name: Login to Amazon ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v1
      
      - name: Build and push API image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build -f Dockerfile.api -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG .
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG
      
      - name: Build frontend
        run: |
          npm ci
          npm run build:web
      
      - name: Deploy to S3
        run: |
          aws s3 sync dist/ s3://${{ secrets.S3_BUCKET }} --delete
      
      - name: Invalidate CloudFront
        run: |
          aws cloudfront create-invalidation --distribution-id ${{ secrets.CLOUDFRONT_DISTRIBUTION_ID }} --paths "/*"
      
      - name: Update ECS service
        run: |
          aws ecs update-service --cluster ff-draft-production --service ff-draft-api --force-new-deployment

  release:
    needs: [build-cli, deploy-web]
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Download CLI binaries
        uses: actions/download-artifact@v3
        with:
          name: cli-binaries
          path: binaries/
      
      - name: Create Release
        uses: softprops/action-gh-release@v1
        with:
          tag_name: v${{ github.run_number }}
          name: Release v${{ github.run_number }}
          files: binaries/*
          generate_release_notes: true
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

## Monitoring and Observability

### Application Metrics
```typescript
// src/monitoring/metrics.ts
import { createPrometheusMetrics } from 'prom-client';

export const metrics = {
  // API metrics
  httpRequestDuration: new Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'status_code']
  }),
  
  httpRequestTotal: new Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'route', 'status_code']
  }),
  
  // Business metrics
  recommendationsGenerated: new Counter({
    name: 'recommendations_generated_total',
    help: 'Total number of recommendations generated'
  }),
  
  draftsStarted: new Counter({
    name: 'drafts_started_total',
    help: 'Total number of drafts started'
  }),
  
  playersAnalyzed: new Counter({
    name: 'players_analyzed_total',
    help: 'Total number of players analyzed'
  }),
  
  // External API metrics
  externalApiCalls: new Counter({
    name: 'external_api_calls_total',
    help: 'Total number of external API calls',
    labelNames: ['provider', 'endpoint', 'status']
  }),
  
  externalApiDuration: new Histogram({
    name: 'external_api_duration_seconds',
    help: 'Duration of external API calls',
    labelNames: ['provider', 'endpoint']
  }),
  
  // Cache metrics
  cacheHits: new Counter({
    name: 'cache_hits_total',
    help: 'Total number of cache hits',
    labelNames: ['cache_type']
  }),
  
  cacheMisses: new Counter({
    name: 'cache_misses_total',
    help: 'Total number of cache misses',
    labelNames: ['cache_type']
  })
};
```

### Logging Configuration
```typescript
// src/monitoring/logger.ts
import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: {
    service: 'ff-draft-helper',
    version: process.env.APP_VERSION || '1.0.0'
  },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}

export { logger };
```

### Health Checks
```typescript
// src/monitoring/health.ts
export interface HealthCheck {
  name: string;
  status: 'healthy' | 'unhealthy' | 'degraded';
  message?: string;
  responseTime?: number;
}

export class HealthChecker {
  private checks: Map<string, () => Promise<HealthCheck>> = new Map();
  
  register(name: string, check: () => Promise<HealthCheck>): void {
    this.checks.set(name, check);
  }
  
  async runAll(): Promise<{ status: string; checks: HealthCheck[] }> {
    const results = await Promise.allSettled(
      Array.from(this.checks.entries()).map(async ([name, check]) => {
        try {
          return await check();
        } catch (error) {
          return {
            name,
            status: 'unhealthy' as const,
            message: error instanceof Error ? error.message : 'Unknown error'
          };
        }
      })
    );
    
    const checks = results.map(result => 
      result.status === 'fulfilled' ? result.value : result.reason
    );
    
    const overallStatus = checks.every(c => c.status === 'healthy') 
      ? 'healthy' 
      : checks.some(c => c.status === 'unhealthy') 
        ? 'unhealthy' 
        : 'degraded';
    
    return { status: overallStatus, checks };
  }
}

// Register health checks
const healthChecker = new HealthChecker();

healthChecker.register('database', async () => {
  const start = Date.now();
  try {
    await db.raw('SELECT 1');
    return {
      name: 'database',
      status: 'healthy',
      responseTime: Date.now() - start
    };
  } catch (error) {
    return {
      name: 'database',
      status: 'unhealthy',
      message: 'Database connection failed',
      responseTime: Date.now() - start
    };
  }
});

healthChecker.register('sleeper-api', async () => {
  const start = Date.now();
  try {
    await sleeperClient.getPlayers();
    return {
      name: 'sleeper-api',
      status: 'healthy',
      responseTime: Date.now() - start
    };
  } catch (error) {
    return {
      name: 'sleeper-api',
      status: 'degraded',
      message: 'Sleeper API unavailable',
      responseTime: Date.now() - start
    };
  }
});
```

## Security Considerations

### API Security
```typescript
// src/security/middleware.ts
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import cors from 'cors';

// Rate limiting
export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false
});

// Security headers
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.sleeper.app"]
    }
  }
});

// CORS configuration
export const corsConfig = cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true,
  optionsSuccessStatus: 200
});
```

### Data Protection
```typescript
// src/security/encryption.ts
import crypto from 'crypto';

export class DataEncryption {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key: Buffer;
  
  constructor(secretKey: string) {
    this.key = crypto.scryptSync(secretKey, 'salt', 32);
  }
  
  encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipher(this.algorithm, this.key);
    cipher.setAAD(Buffer.from('ff-draft', 'utf8'));
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  }
  
  decrypt(encryptedData: string): string {
    const [ivHex, authTagHex, encrypted] = encryptedData.split(':');
    
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    
    const decipher = crypto.createDecipher(this.algorithm, this.key);
    decipher.setAAD(Buffer.from('ff-draft', 'utf8'));
    decipher.setAuthTag(authTag);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
}
```

## Backup and Disaster Recovery

### Database Backup Strategy
```bash
#!/bin/bash
# scripts/backup-db.sh

set -e

DB_NAME="${DB_NAME:-ff_draft}"
DB_USER="${DB_USER:-postgres}"
DB_HOST="${DB_HOST:-localhost}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Generate backup filename with timestamp
BACKUP_FILE="$BACKUP_DIR/ff_draft_$(date +%Y%m%d_%H%M%S).sql"

# Create database backup
pg_dump -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" > "$BACKUP_FILE"

# Compress backup
gzip "$BACKUP_FILE"

# Remove old backups
find "$BACKUP_DIR" -name "ff_draft_*.sql.gz" -mtime +$RETENTION_DAYS -delete

echo "Backup completed: ${BACKUP_FILE}.gz"
```

### Automated Backup (Cron)
```bash
# Add to crontab
# Daily backup at 2 AM
0 2 * * * /path/to/scripts/backup-db.sh

# Weekly backup to S3
0 3 * * 0 aws s3 sync /backups/ s3://ff-draft-backups/$(date +\%Y-\%m-\%d)/
```

## Performance Optimization

### Caching Strategy
```typescript
// src/cache/strategy.ts
export interface CacheStrategy {
  key: string;
  ttl: number; // Time to live in seconds
  tags: string[]; // For cache invalidation
}

export const cacheStrategies = {
  playerData: {
    key: 'players:all',
    ttl: 3600, // 1 hour
    tags: ['players']
  },
  
  playerProjections: {
    key: 'projections:season:{season}',
    ttl: 1800, // 30 minutes
    tags: ['projections']
  },
  
  recommendations: {
    key: 'recommendations:{teamId}:{draftStateHash}',
    ttl: 300, // 5 minutes
    tags: ['recommendations', 'draft']
  },
  
  auctionValues: {
    key: 'auction-values:current',
    ttl: 900, // 15 minutes
    tags: ['auction-values']
  }
};
```

### Database Optimization
```sql
-- Database indexes for performance
CREATE INDEX CONCURRENTLY idx_players_position ON players(position);
CREATE INDEX CONCURRENTLY idx_players_team ON players(team);
CREATE INDEX CONCURRENTLY idx_players_fantasy_points ON players((projections->>'fantasyPoints'));
CREATE INDEX CONCURRENTLY idx_draft_picks_timestamp ON draft_picks(timestamp);
CREATE INDEX CONCURRENTLY idx_recommendations_score ON recommendations(score DESC);

-- Materialized view for frequently accessed data
CREATE MATERIALIZED VIEW player_rankings AS
SELECT 
  p.*,
  ROW_NUMBER() OVER (PARTITION BY position ORDER BY (projections->>'fantasyPoints')::numeric DESC) as position_rank,
  ROW_NUMBER() OVER (ORDER BY (projections->>'fantasyPoints')::numeric DESC) as overall_rank
FROM players p
WHERE (projections->>'fantasyPoints')::numeric > 0;

CREATE UNIQUE INDEX idx_player_rankings_id ON player_rankings(id);
CREATE INDEX idx_player_rankings_position ON player_rankings(position, position_rank);

-- Refresh materialized view daily
-- Add to cron: 0 1 * * * psql -d ff_draft -c "REFRESH MATERIALIZED VIEW CONCURRENTLY player_rankings;"
```

This comprehensive deployment and operations plan covers all aspects of getting the fantasy football draft helper into production, from building and packaging to monitoring and maintenance.