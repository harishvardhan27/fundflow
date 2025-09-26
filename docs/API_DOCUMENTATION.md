# FundFlow API Documentation

## Overview
This document provides comprehensive API documentation for the FundFlow backend services, including authentication, fund management, tender operations, and hierarchical fund distribution.

## Base URL
```
Production: https://api.fundflow.gov.in
Staging: https://staging-api.fundflow.gov.in
Development: http://localhost:3000
```

## Authentication

### JWT Token Authentication
All API endpoints require JWT token authentication except for public transparency endpoints.

#### Headers
```
Authorization: Bearer <jwt_token>
Content-Type: application/json
```

#### Login
```http
POST /api/auth/login
```

**Request Body:**
```json
{
  "governmentId": "string",
  "password": "string",
  "aadhaarNumber": "string",
  "biometricData": "string"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "jwt_token",
    "user": {
      "id": "string",
      "name": "string",
      "role": "string",
      "department": "string",
      "level": "string"
    }
  }
}
```

---

## Fund Management APIs

### Create Fund
```http
POST /api/funds
```

**Request Body:**
```json
{
  "name": "National Highway Development",
  "purpose": "Infrastructure development for NH-44",
  "amount": "1000000000",
  "deadline": "2024-12-31T23:59:59Z",
  "category": "infrastructure",
  "documentsHash": "QmXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXxXx"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "fundId": "1",
    "transactionHash": "0xabc123...",
    "blockNumber": 12345678
  }
}
```

### Get Fund Details
```http
GET /api/funds/{fundId}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "1",
    "name": "National Highway Development",
    "purpose": "Infrastructure development for NH-44",
    "totalAmount": "1000000000",
    "allocatedAmount": "500000000",
    "utilizedAmount": "200000000",
    "ministry": "0x123...",
    "status": "ACTIVE",
    "createdAt": "2024-01-01T00:00:00Z",
    "deadline": "2024-12-31T23:59:59Z"
  }
}
```

### Allocate Fund
```http
POST /api/funds/{fundId}/allocate
```

**Request Body:**
```json
{
  "recipient": "0x456...",
  "amount": "100000000",
  "purpose": "State highway construction"
}
```

---

## Tender Management APIs

### Publish Tender
```http
POST /api/tenders
```

**Request Body:**
```json
{
  "title": "Highway Construction Project",
  "description": "Construction of 50km highway section",
  "estimatedBudget": "500000000",
  "biddingDeadline": "2024-06-30T23:59:59Z",
  "completionDeadline": "2024-12-31T23:59:59Z",
  "documentsHash": "QmYyYyYyYyYyYyYyYyYyYyYyYyYyYyYyYyYyYyYy",
  "eligibilityCriteria": [
    "Minimum 10 years experience",
    "Class A contractor license",
    "Financial capacity of 100 crores"
  ],
  "minimumScore": 70
}
```

### Submit Bid
```http
POST /api/tenders/{tenderId}/bids
```

**Request Body:**
```json
{
  "quotedAmount": "450000000",
  "proposalHash": "QmZzZzZzZzZzZzZzZzZzZzZzZzZzZzZzZzZzZzZz",
  "technicalProposal": {
    "methodology": "string",
    "timeline": "string",
    "resources": "string"
  }
}
```

### Get Tender Bids
```http
GET /api/tenders/{tenderId}/bids
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "bidId": "1",
      "contractor": "0x789...",
      "quotedAmount": "450000000",
      "submissionTime": "2024-06-15T10:30:00Z",
      "status": "EVALUATED",
      "technicalScore": 85,
      "financialScore": 90,
      "totalScore": 87.5
    }
  ]
}
```

---

## Hierarchical Fund Flow APIs

### Initiate Transfer
```http
POST /api/transfers
```

**Request Body:**
```json
{
  "to": "0xabc...",
  "amount": "50000000",
  "purpose": "District education fund allocation",
  "category": "education",
  "requiredApprovers": ["0xdef...", "0xghi..."],
  "documentsHash": "QmAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAaAa",
  "utilizationDeadline": "2024-09-30T23:59:59Z"
}
```

### Approve Transfer
```http
POST /api/transfers/{transferId}/approve
```

**Request Body:**
```json
{
  "notes": "Approved after document verification"
}
```

### Report Utilization
```http
POST /api/transfers/{transferId}/utilization
```

**Request Body:**
```json
{
  "utilizedAmount": "10000000",
  "purpose": "School infrastructure development",
  "evidenceHash": "QmBbBbBbBbBbBbBbBbBbBbBbBbBbBbBbBbBbBbBb"
}
```

---

## Analytics & Reporting APIs

### Fund Analytics
```http
GET /api/analytics/funds
```

**Query Parameters:**
- `startDate`: ISO date string
- `endDate`: ISO date string
- `category`: Fund category
- `level`: Government level (central, state, district, institution)

**Response:**
```json
{
  "success": true,
  "data": {
    "totalFunds": 150,
    "totalAmount": "50000000000",
    "utilizationRate": 78.5,
    "categoryBreakdown": {
      "education": "15000000000",
      "healthcare": "12000000000",
      "infrastructure": "20000000000"
    },
    "monthlyTrends": [
      {
        "month": "2024-01",
        "allocated": "5000000000",
        "utilized": "3500000000"
      }
    ]
  }
}
```

### Compliance Report
```http
GET /api/reports/compliance
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalTransfers": 1250,
    "compliantTransfers": 1200,
    "complianceRate": 96.0,
    "violations": [
      {
        "type": "DEADLINE_EXCEEDED",
        "count": 30,
        "severity": "medium"
      },
      {
        "type": "INCOMPLETE_DOCUMENTATION",
        "count": 20,
        "severity": "low"
      }
    ]
  }
}
```

---

## Public Transparency APIs

### Public Fund Status
```http
GET /api/public/funds/{fundId}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "name": "National Highway Development",
    "totalAmount": "1000000000",
    "allocatedAmount": "500000000",
    "utilizationRate": 40.0,
    "status": "ACTIVE",
    "majorAllocations": [
      {
        "recipient": "State Highway Department",
        "amount": "200000000",
        "purpose": "State highway construction"
      }
    ]
  }
}
```

### Tender Outcomes
```http
GET /api/public/tenders/{tenderId}/outcome
```

**Response:**
```json
{
  "success": true,
  "data": {
    "title": "Highway Construction Project",
    "totalBids": 15,
    "winner": "ABC Construction Ltd",
    "winningAmount": "450000000",
    "selectionCriteria": "Technical and financial evaluation",
    "awardDate": "2024-07-15T00:00:00Z"
  }
}
```

---

## WebSocket Events

### Real-time Notifications
Connect to: `ws://localhost:3000/socket.io`

#### Events:
- `fund_created`: New fund creation
- `transfer_initiated`: New fund transfer
- `transfer_approved`: Transfer approval
- `milestone_completed`: Project milestone completion
- `compliance_alert`: Compliance violation alert

#### Example Event:
```json
{
  "event": "transfer_approved",
  "data": {
    "transferId": "123",
    "from": "Central Ministry",
    "to": "State Government",
    "amount": "100000000",
    "approver": "Finance Secretary"
  }
}
```

---

## Error Handling

### Error Response Format
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request parameters",
    "details": [
      {
        "field": "amount",
        "message": "Amount must be greater than 0"
      }
    ]
  }
}
```

### Common Error Codes
- `AUTHENTICATION_FAILED`: Invalid credentials
- `AUTHORIZATION_DENIED`: Insufficient permissions
- `VALIDATION_ERROR`: Request validation failed
- `RESOURCE_NOT_FOUND`: Requested resource not found
- `BLOCKCHAIN_ERROR`: Smart contract interaction failed
- `RATE_LIMIT_EXCEEDED`: Too many requests

---

## Rate Limiting

### Limits
- General API: 1000 requests per hour per user
- Authentication: 10 requests per minute per IP
- Public APIs: 100 requests per minute per IP

### Headers
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1640995200
```

---

## Integration Examples

### JavaScript/Node.js
```javascript
const axios = require('axios');

const api = axios.create({
  baseURL: 'https://api.fundflow.gov.in',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});

// Create fund
const createFund = async (fundData) => {
  try {
    const response = await api.post('/api/funds', fundData);
    return response.data;
  } catch (error) {
    console.error('Fund creation failed:', error.response.data);
  }
};
```

### Python
```python
import requests

class FundFlowAPI:
    def __init__(self, base_url, token):
        self.base_url = base_url
        self.headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }
    
    def create_fund(self, fund_data):
        response = requests.post(
            f'{self.base_url}/api/funds',
            json=fund_data,
            headers=self.headers
        )
        return response.json()
```

---

## Testing

### Postman Collection
Import the FundFlow Postman collection for easy API testing:
```
https://api.fundflow.gov.in/postman/collection.json
```

### Test Environment Variables
```
base_url: https://staging-api.fundflow.gov.in
auth_token: {{jwt_token}}
test_fund_id: 1
test_tender_id: 1
```