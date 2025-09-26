# FundFlow Deployment Guide

## Overview
This guide provides step-by-step instructions for deploying the FundFlow system across different environments, from development to production.

## Prerequisites

### System Requirements
- **Operating System**: Ubuntu 20.04 LTS or higher
- **Memory**: Minimum 16GB RAM (32GB recommended for production)
- **Storage**: Minimum 500GB SSD (1TB recommended for production)
- **CPU**: Minimum 8 cores (16 cores recommended for production)
- **Network**: High-speed internet connection with static IP

### Software Dependencies
- Docker 20.10+
- Docker Compose 2.0+
- Node.js 18.x LTS
- PostgreSQL 14+
- Redis 6+
- Nginx 1.20+
- SSL Certificate (Let's Encrypt or commercial)

---

## Environment Setup

### 1. Development Environment

#### Clone Repository
```bash
git clone https://github.com/government/fundflow.git
cd fundflow
```

#### Install Dependencies
```bash
# Install Node.js dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..

# Install frontend dependencies
cd frontend && npm install && cd ..
```

#### Environment Configuration
```bash
# Copy environment template
cp .env.example .env

# Edit environment variables
nano .env
```

#### Environment Variables (.env)
```env
# Application
NODE_ENV=development
PORT=3000
FRONTEND_URL=http://localhost:3001

# Database
DATABASE_URL=postgresql://fundflow:password@localhost:5432/fundflow_dev
REDIS_URL=redis://localhost:6379

# Blockchain
POLYGON_RPC_URL=https://polygon-rpc.com
MUMBAI_RPC_URL=https://rpc-mumbai.maticvigil.com
PRIVATE_KEY=your_private_key_here
CONTRACT_ADDRESSES_FILE=./deployed-contracts.json

# IPFS
IPFS_API_URL=https://ipfs.infura.io:5001
IPFS_GATEWAY_URL=https://ipfs.io/ipfs/
PINATA_API_KEY=your_pinata_api_key
PINATA_SECRET_KEY=your_pinata_secret_key

# Authentication
JWT_SECRET=your_jwt_secret_here
JWT_EXPIRES_IN=24h
AADHAAR_API_URL=https://api.uidai.gov.in
AADHAAR_API_KEY=your_aadhaar_api_key

# External Services
NOTIFICATION_SERVICE_URL=https://api.notification.gov.in
EMAIL_SERVICE_API_KEY=your_email_service_key
SMS_SERVICE_API_KEY=your_sms_service_key

# Monitoring
SENTRY_DSN=your_sentry_dsn
LOG_LEVEL=debug
```

#### Start Development Services
```bash
# Start PostgreSQL and Redis
docker-compose -f docker-compose.dev.yml up -d postgres redis

# Run database migrations
npm run migrate

# Start blockchain local node
npx hardhat node

# Deploy contracts to local network
npm run deploy:local

# Start backend
npm run start:backend

# Start frontend (in another terminal)
npm run start:frontend
```

### 2. Staging Environment

#### Server Setup
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.0/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 for process management
sudo npm install -g pm2
```

#### Application Deployment
```bash
# Clone repository
git clone https://github.com/government/fundflow.git
cd fundflow

# Checkout staging branch
git checkout staging

# Install dependencies
npm install

# Build applications
npm run build

# Set up environment
cp .env.staging .env
nano .env  # Configure staging-specific variables

# Start services with Docker Compose
docker-compose -f docker-compose.staging.yml up -d

# Deploy contracts to Mumbai testnet
npm run deploy:mumbai

# Start application with PM2
pm2 start ecosystem.config.js --env staging
```

### 3. Production Environment

#### Infrastructure Setup

##### Load Balancer Configuration (Nginx)
```nginx
# /etc/nginx/sites-available/fundflow
upstream backend {
    server 10.0.1.10:3000;
    server 10.0.1.11:3000;
    server 10.0.1.12:3000;
}

upstream frontend {
    server 10.0.2.10:3001;
    server 10.0.2.11:3001;
}

server {
    listen 80;
    server_name api.fundflow.gov.in;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.fundflow.gov.in;

    ssl_certificate /etc/letsencrypt/live/api.fundflow.gov.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.fundflow.gov.in/privkey.pem;

    location / {
        proxy_pass http://backend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 443 ssl http2;
    server_name fundflow.gov.in;

    ssl_certificate /etc/letsencrypt/live/fundflow.gov.in/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/fundflow.gov.in/privkey.pem;

    location / {
        proxy_pass http://frontend;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

##### Database Setup (PostgreSQL Cluster)
```bash
# Master database server
sudo apt install postgresql-14 postgresql-contrib-14

# Configure PostgreSQL
sudo -u postgres createuser fundflow
sudo -u postgres createdb fundflow_prod -O fundflow
sudo -u postgres psql -c "ALTER USER fundflow PASSWORD 'secure_password';"

# Configure replication (on master)
echo "wal_level = replica" >> /etc/postgresql/14/main/postgresql.conf
echo "max_wal_senders = 3" >> /etc/postgresql/14/main/postgresql.conf
echo "wal_keep_segments = 64" >> /etc/postgresql/14/main/postgresql.conf

# Configure pg_hba.conf for replication
echo "host replication fundflow 10.0.3.0/24 md5" >> /etc/postgresql/14/main/pg_hba.conf

sudo systemctl restart postgresql
```

##### Redis Cluster Setup
```bash
# Install Redis
sudo apt install redis-server

# Configure Redis cluster
mkdir -p /etc/redis/cluster
cd /etc/redis/cluster

# Create cluster configuration files
for port in 7000 7001 7002 7003 7004 7005; do
  mkdir $port
  cat > $port/redis.conf << EOF
port $port
cluster-enabled yes
cluster-config-file nodes.conf
cluster-node-timeout 5000
appendonly yes
EOF
done

# Start Redis cluster nodes
for port in 7000 7001 7002 7003 7004 7005; do
  redis-server /etc/redis/cluster/$port/redis.conf &
done

# Create cluster
redis-cli --cluster create 127.0.0.1:7000 127.0.0.1:7001 127.0.0.1:7002 127.0.0.1:7003 127.0.0.1:7004 127.0.0.1:7005 --cluster-replicas 1
```

#### Application Deployment

##### Docker Compose Production
```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.prod
    environment:
      - NODE_ENV=production
    volumes:
      - ./logs:/app/logs
    networks:
      - fundflow-network
    deploy:
      replicas: 3
      resources:
        limits:
          memory: 2G
        reservations:
          memory: 1G

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.prod
    networks:
      - fundflow-network
    deploy:
      replicas: 2

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - /etc/letsencrypt:/etc/letsencrypt
    networks:
      - fundflow-network

networks:
  fundflow-network:
    driver: overlay
```

##### Kubernetes Deployment
```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: fundflow-backend
spec:
  replicas: 3
  selector:
    matchLabels:
      app: fundflow-backend
  template:
    metadata:
      labels:
        app: fundflow-backend
    spec:
      containers:
      - name: backend
        image: fundflow/backend:latest
        ports:
        - containerPort: 3000
        env:
        - name: NODE_ENV
          value: "production"
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: fundflow-secrets
              key: database-url
        resources:
          requests:
            memory: "1Gi"
            cpu: "500m"
          limits:
            memory: "2Gi"
            cpu: "1000m"
---
apiVersion: v1
kind: Service
metadata:
  name: fundflow-backend-service
spec:
  selector:
    app: fundflow-backend
  ports:
  - port: 80
    targetPort: 3000
  type: LoadBalancer
```

---

## Smart Contract Deployment

### 1. Contract Compilation
```bash
# Compile contracts
npx hardhat compile

# Run tests
npx hardhat test

# Generate gas report
REPORT_GAS=true npx hardhat test
```

### 2. Deployment Scripts
```javascript
// scripts/deploy.js
const { ethers, upgrades } = require("hardhat");

async function main() {
  console.log("Deploying FundFlow contracts...");

  // Deploy FundRegistry
  const FundRegistry = await ethers.getContractFactory("FundRegistry");
  const fundRegistry = await upgrades.deployProxy(FundRegistry, []);
  await fundRegistry.deployed();
  console.log("FundRegistry deployed to:", fundRegistry.address);

  // Deploy TenderContract
  const TenderContract = await ethers.getContractFactory("TenderContract");
  const tenderContract = await upgrades.deployProxy(TenderContract, []);
  await tenderContract.deployed();
  console.log("TenderContract deployed to:", tenderContract.address);

  // Deploy HierarchicalFundFlow
  const HierarchicalFundFlow = await ethers.getContractFactory("HierarchicalFundFlow");
  const hierarchicalFundFlow = await upgrades.deployProxy(HierarchicalFundFlow, []);
  await hierarchicalFundFlow.deployed();
  console.log("HierarchicalFundFlow deployed to:", hierarchicalFundFlow.address);

  // Save deployment addresses
  const deploymentInfo = {
    network: hre.network.name,
    fundRegistry: fundRegistry.address,
    tenderContract: tenderContract.address,
    hierarchicalFundFlow: hierarchicalFundFlow.address,
    deployedAt: new Date().toISOString()
  };

  fs.writeFileSync(
    'deployed-contracts.json',
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("Deployment completed!");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

### 3. Contract Verification
```bash
# Verify contracts on Polygonscan
npx hardhat verify --network polygon <CONTRACT_ADDRESS>

# Verify with constructor arguments
npx hardhat verify --network polygon <CONTRACT_ADDRESS> "arg1" "arg2"
```

---

## Monitoring & Logging

### 1. Application Monitoring
```yaml
# docker-compose.monitoring.yml
version: '3.8'

services:
  prometheus:
    image: prom/prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml

  grafana:
    image: grafana/grafana
    ports:
      - "3000:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    volumes:
      - grafana-storage:/var/lib/grafana

  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.8.0
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
    ports:
      - "9200:9200"

  kibana:
    image: docker.elastic.co/kibana/kibana:8.8.0
    ports:
      - "5601:5601"
    environment:
      - ELASTICSEARCH_HOSTS=http://elasticsearch:9200

volumes:
  grafana-storage:
```

### 2. Log Configuration
```javascript
// backend/src/config/logger.js
const winston = require('winston');
const { ElasticsearchTransport } = require('winston-elasticsearch');

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new ElasticsearchTransport({
      level: 'info',
      clientOpts: { node: process.env.ELASTICSEARCH_URL }
    })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}

module.exports = logger;
```

---

## Security Configuration

### 1. SSL/TLS Setup
```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Obtain SSL certificates
sudo certbot --nginx -d fundflow.gov.in -d api.fundflow.gov.in

# Set up auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

### 2. Firewall Configuration
```bash
# Configure UFW
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# Configure fail2ban
sudo apt install fail2ban
sudo cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

### 3. Database Security
```sql
-- Create read-only user for analytics
CREATE USER analytics_user WITH PASSWORD 'secure_password';
GRANT CONNECT ON DATABASE fundflow_prod TO analytics_user;
GRANT USAGE ON SCHEMA public TO analytics_user;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO analytics_user;

-- Enable row-level security
ALTER TABLE fund_transfers ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_fund_transfers ON fund_transfers
  FOR ALL TO application_user
  USING (user_id = current_user_id());
```

---

## Backup & Recovery

### 1. Database Backup
```bash
#!/bin/bash
# backup-database.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/database"
DB_NAME="fundflow_prod"

# Create backup directory
mkdir -p $BACKUP_DIR

# Perform backup
pg_dump -h localhost -U fundflow $DB_NAME | gzip > $BACKUP_DIR/fundflow_$DATE.sql.gz

# Upload to S3
aws s3 cp $BACKUP_DIR/fundflow_$DATE.sql.gz s3://fundflow-backups/database/

# Clean up old backups (keep last 30 days)
find $BACKUP_DIR -name "fundflow_*.sql.gz" -mtime +30 -delete

echo "Database backup completed: fundflow_$DATE.sql.gz"
```

### 2. Application Backup
```bash
#!/bin/bash
# backup-application.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/application"
APP_DIR="/opt/fundflow"

# Create backup
tar -czf $BACKUP_DIR/fundflow_app_$DATE.tar.gz -C $APP_DIR .

# Upload to S3
aws s3 cp $BACKUP_DIR/fundflow_app_$DATE.tar.gz s3://fundflow-backups/application/

echo "Application backup completed: fundflow_app_$DATE.tar.gz"
```

### 3. Disaster Recovery Plan
```bash
#!/bin/bash
# disaster-recovery.sh

# 1. Restore database
gunzip -c /backups/database/fundflow_latest.sql.gz | psql -h localhost -U fundflow fundflow_prod

# 2. Restore application
tar -xzf /backups/application/fundflow_app_latest.tar.gz -C /opt/fundflow

# 3. Restart services
docker-compose -f docker-compose.prod.yml down
docker-compose -f docker-compose.prod.yml up -d

# 4. Verify deployment
curl -f http://localhost:3000/health || exit 1

echo "Disaster recovery completed successfully"
```

---

## Performance Optimization

### 1. Database Optimization
```sql
-- Create indexes for better performance
CREATE INDEX CONCURRENTLY idx_funds_ministry ON funds(ministry);
CREATE INDEX CONCURRENTLY idx_transfers_status ON fund_transfers(status);
CREATE INDEX CONCURRENTLY idx_transfers_created_at ON fund_transfers(created_at);

-- Partition large tables
CREATE TABLE fund_transfers_2024 PARTITION OF fund_transfers
FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');

-- Configure PostgreSQL for performance
-- postgresql.conf
shared_buffers = 256MB
effective_cache_size = 1GB
maintenance_work_mem = 64MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
```

### 2. Application Optimization
```javascript
// backend/src/config/cache.js
const Redis = require('redis');

const redis = Redis.createClient({
  url: process.env.REDIS_URL,
  retry_strategy: (options) => {
    if (options.error && options.error.code === 'ECONNREFUSED') {
      return new Error('Redis server connection refused');
    }
    if (options.total_retry_time > 1000 * 60 * 60) {
      return new Error('Retry time exhausted');
    }
    if (options.attempt > 10) {
      return undefined;
    }
    return Math.min(options.attempt * 100, 3000);
  }
});

// Cache middleware
const cacheMiddleware = (duration = 300) => {
  return async (req, res, next) => {
    const key = `cache:${req.originalUrl}`;
    const cached = await redis.get(key);
    
    if (cached) {
      return res.json(JSON.parse(cached));
    }
    
    res.sendResponse = res.json;
    res.json = (body) => {
      redis.setex(key, duration, JSON.stringify(body));
      res.sendResponse(body);
    };
    
    next();
  };
};

module.exports = { redis, cacheMiddleware };
```

---

## Health Checks & Monitoring

### 1. Health Check Endpoints
```javascript
// backend/src/routes/health.js
const express = require('express');
const router = express.Router();

router.get('/health', async (req, res) => {
  const health = {
    status: 'OK',
    timestamp: new Date().toISOString(),
    services: {}
  };

  try {
    // Check database
    await db.query('SELECT 1');
    health.services.database = 'OK';
  } catch (error) {
    health.services.database = 'ERROR';
    health.status = 'ERROR';
  }

  try {
    // Check Redis
    await redis.ping();
    health.services.redis = 'OK';
  } catch (error) {
    health.services.redis = 'ERROR';
    health.status = 'ERROR';
  }

  try {
    // Check blockchain connection
    const blockNumber = await ethers.provider.getBlockNumber();
    health.services.blockchain = 'OK';
    health.services.blockNumber = blockNumber;
  } catch (error) {
    health.services.blockchain = 'ERROR';
    health.status = 'ERROR';
  }

  const statusCode = health.status === 'OK' ? 200 : 503;
  res.status(statusCode).json(health);
});

module.exports = router;
```

### 2. Monitoring Alerts
```yaml
# prometheus/alerts.yml
groups:
- name: fundflow
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: High error rate detected

  - alert: DatabaseConnectionFailed
    expr: up{job="postgres"} == 0
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: Database connection failed

  - alert: HighMemoryUsage
    expr: (node_memory_MemTotal_bytes - node_memory_MemAvailable_bytes) / node_memory_MemTotal_bytes > 0.9
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: High memory usage detected
```

This comprehensive deployment guide covers all aspects of deploying FundFlow from development to production, including infrastructure setup, security configuration, monitoring, and disaster recovery procedures.