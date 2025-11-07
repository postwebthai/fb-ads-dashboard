# API Documentation

## Base URL

```
http://localhost:3000/api
```

## Authentication

API Key authentication is optional. If enabled, provide API key via:

- **Header**: `X-API-Key: your_api_key`
- **Header**: `Authorization: Bearer your_api_key`
- **Query Parameter**: `?apiKey=your_api_key`

## Rate Limiting

- **General API**: 100 requests per 15 minutes per IP
- **Data-heavy endpoints**: 50 requests per 15 minutes per IP

Rate limit information is included in response headers:
- `RateLimit-Limit`: Maximum requests allowed
- `RateLimit-Remaining`: Remaining requests
- `RateLimit-Reset`: Time when limit resets

---

## Endpoints

### Health Check

Check server health and status.

```http
GET /api/health
```

**Response:**

```json
{
  "status": "ok",
  "timestamp": "2025-01-15T10:30:00.000Z",
  "uptime": {
    "seconds": 3600,
    "formatted": "1h 0m 0s"
  },
  "environment": "development",
  "memory": {
    "used": "45 MB",
    "total": "128 MB",
    "external": "12 MB",
    "rss": "156 MB",
    "percentage": "35.16%"
  },
  "cache": {
    "size": 150,
    "maxSize": 1000,
    "hitRate": "85.50%",
    "hits": 855,
    "misses": 145,
    "sets": 150,
    "deletes": 0,
    "evictions": 5
  },
  "metrics": {
    "uptime": {
      "milliseconds": 3600000,
      "formatted": "1h 0m 0s"
    },
    "requests": {
      "total": 1000,
      "successful": 950,
      "failed": 50,
      "successRate": "95.00%",
      "errorRate": "5.00%"
    },
    "responseTime": {
      "average": 250,
      "min": 50,
      "max": 2000,
      "unit": "ms"
    },
    "cache": {
      "hits": 855,
      "misses": 145,
      "hitRate": "85.50%"
    },
    "facebookAPI": {
      "total": 500,
      "successful": 480,
      "failed": 20,
      "successRate": "96.00%",
      "averageResponseTime": 800,
      "unit": "ms"
    },
    "errors": {
      "total": 50,
      "byType": {
        "Error": 30,
        "TypeError": 20
      }
    }
  }
}
```

---

### Get Ads Report

Get Facebook Ads report data.

```http
GET /api/ads
```

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `preset` | string | No | `last_7d` | Date preset: `today`, `yesterday`, `last_7d`, `last_14d`, `last_28d`, `last_30d`, `this_month`, `last_month`, `lifetime` |
| `since` | string | No | - | Start date (YYYY-MM-DD) |
| `until` | string | No | - | End date (YYYY-MM-DD) |
| `noCache` | string | No | `false` | Force refresh cache (`true`/`false`) |

**Example Request:**

```http
GET /api/ads?preset=last_7d
GET /api/ads?since=2025-01-01&until=2025-01-15
GET /api/ads?preset=last_30d&noCache=true
```

**Response:**

```json
{
  "ads": [
    {
      "id": "123456789",
      "name": "Ad Name",
      "campaign_name": "Campaign Name",
      "adset_name": "AdSet Name",
      "spend": 1000.50,
      "impressions": 50000,
      "clicks": 500,
      "reach": 45000,
      "frequency": 1.11,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "cpp": 0.022,
      "purchase": 10,
      "purchase_value": 5000,
      "cost_per_purchase": 100.05,
      "roas": 4.99,
      "status": "ACTIVE",
      "postUrl": "https://www.facebook.com/123456789/posts/987654321"
    }
  ],
  "total": {
    "spend": 10000.50,
    "impressions": 500000,
    "clicks": 5000,
    "reach": 450000,
    "frequency": 1.11,
    "ctr": 1.0,
    "cpc": 2.0,
    "cpm": 20.0,
    "purchase": 100,
    "purchase_value": 50000,
    "cost_per_purchase": 100.05,
    "roas": 4.99
  },
  "since": "2025-01-08",
  "until": "2025-01-15",
  "cached_at": "2025-01-15T10:30:00.000Z",
  "cache_duration": 300
}
```

**Error Response:**

```json
{
  "error": {
    "message": "Validation failed",
    "status": 400,
    "errors": [
      {
        "field": "preset",
        "message": "Invalid preset. Must be one of: today, yesterday, last_7d, ..."
      }
    ]
  }
}
```

---

### Get Audience Breakdown

Get Facebook Ads audience breakdown data.

```http
GET /api/audience
```

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `preset` | string | No | `last_7d` | Date preset |
| `since` | string | No | - | Start date (YYYY-MM-DD) |
| `until` | string | No | - | End date (YYYY-MM-DD) |
| `breakdown` | string | No | `age,gender` | Breakdown types: `age`, `gender`, `age_gender` (comma-separated) |
| `noCache` | string | No | `false` | Force refresh cache |

**Example Request:**

```http
GET /api/audience?preset=last_7d&breakdown=age,gender
GET /api/audience?since=2025-01-01&until=2025-01-15&breakdown=age
```

**Response:**

```json
{
  "age": [
    {
      "age": "18-24",
      "spend": 1000.50,
      "impressions": 50000,
      "clicks": 500,
      "reach": 45000,
      "frequency": 1.11,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "purchase": 10,
      "purchase_value": 5000,
      "roas": 4.99
    }
  ],
  "gender": [
    {
      "gender": "male",
      "spend": 5000.25,
      "impressions": 250000,
      "clicks": 2500,
      "reach": 225000,
      "frequency": 1.11,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "purchase": 50,
      "purchase_value": 25000,
      "roas": 4.99
    }
  ],
  "age_gender": [
    {
      "age": "18-24",
      "gender": "male",
      "spend": 500.25,
      "impressions": 25000,
      "clicks": 250,
      "reach": 22500,
      "frequency": 1.11,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "purchase": 5,
      "purchase_value": 2500,
      "roas": 4.99
    }
  ],
  "since": "2025-01-08",
  "until": "2025-01-15",
  "cached_at": "2025-01-15T10:30:00.000Z",
  "cache_duration": 300
}
```

---

### Get Detailed Targeting

Get detailed targeting data (interests, behaviors, demographics, custom audiences, lookalike audiences).

```http
GET /api/audience/detailed-targeting
```

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `preset` | string | No | `last_7d` | Date preset |
| `since` | string | No | - | Start date (YYYY-MM-DD) |
| `until` | string | No | - | End date (YYYY-MM-DD) |
| `noCache` | string | No | `false` | Force refresh cache |

**Example Request:**

```http
GET /api/audience/detailed-targeting?preset=last_7d
GET /api/audience/detailed-targeting?since=2025-01-01&until=2025-01-15
```

**Response:**

```json
{
  "interests": [
    {
      "name": "Interest Name",
      "reach": 10000,
      "impressions": 50000,
      "spend": 1000.50,
      "clicks": 500,
      "frequency": 5.0,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "purchase": 10,
      "purchase_value": 5000,
      "cost_per_purchase": 100.05,
      "roas": 4.99,
      "ad_count": 5
    }
  ],
  "behaviors": [
    {
      "name": "Behavior Name",
      "reach": 5000,
      "impressions": 25000,
      "spend": 500.25,
      "clicks": 250,
      "frequency": 5.0,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "purchase": 5,
      "purchase_value": 2500,
      "cost_per_purchase": 100.05,
      "roas": 4.99,
      "ad_count": 3
    }
  ],
  "demographics": [
    {
      "name": "Age 18-24",
      "reach": 2000,
      "impressions": 10000,
      "spend": 200.10,
      "clicks": 100,
      "frequency": 5.0,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "purchase": 2,
      "purchase_value": 1000,
      "cost_per_purchase": 100.05,
      "roas": 4.99,
      "ad_count": 2
    }
  ],
  "custom_audiences": [
    {
      "name": "Custom Audience Name",
      "reach": 3000,
      "impressions": 15000,
      "spend": 300.15,
      "clicks": 150,
      "frequency": 5.0,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "purchase": 3,
      "purchase_value": 1500,
      "cost_per_purchase": 100.05,
      "roas": 4.99,
      "ad_count": 1
    }
  ],
  "lookalike_audiences": [
    {
      "name": "Lookalike 1%",
      "reach": 1500,
      "impressions": 7500,
      "spend": 150.08,
      "clicks": 75,
      "frequency": 5.0,
      "ctr": 1.0,
      "cpc": 2.0,
      "cpm": 20.0,
      "purchase": 1.5,
      "purchase_value": 750,
      "cost_per_purchase": 100.05,
      "roas": 4.99,
      "ad_count": 1
    }
  ],
  "since": "2025-01-08",
  "until": "2025-01-15",
  "cached_at": "2025-01-15T10:30:00.000Z",
  "cache_duration": 300
}
```

---

### Get Performance Metrics

Get detailed performance metrics.

```http
GET /api/metrics
```

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `detailed` | string | No | `false` | Return detailed metrics (`true`/`false`) |

**Example Request:**

```http
GET /api/metrics
GET /api/metrics?detailed=true
```

**Response (Summary):**

```json
{
  "success": true,
  "data": {
    "uptime": {
      "milliseconds": 3600000,
      "formatted": "1h 0m 0s"
    },
    "requests": {
      "total": 1000,
      "successful": 950,
      "failed": 50,
      "successRate": "95.00%",
      "errorRate": "5.00%"
    },
    "responseTime": {
      "average": 250,
      "min": 50,
      "max": 2000,
      "unit": "ms"
    },
    "cache": {
      "hits": 855,
      "misses": 145,
      "hitRate": "85.50%"
    },
    "facebookAPI": {
      "total": 500,
      "successful": 480,
      "failed": 20,
      "successRate": "96.00%",
      "averageResponseTime": 800,
      "unit": "ms"
    },
    "errors": {
      "total": 50,
      "byType": {
        "Error": 30,
        "TypeError": 20
      }
    }
  },
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

---

### Get Error Metrics

Get recent errors and error statistics.

```http
GET /api/metrics/errors
```

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `limit` | number | No | `100` | Number of recent errors to return |

**Example Request:**

```http
GET /api/metrics/errors
GET /api/metrics/errors?limit=50
```

**Response:**

```json
{
  "success": true,
  "data": {
    "total": 50,
    "recent": [
      {
        "timestamp": "2025-01-15T10:25:00.000Z",
        "type": "Error",
        "message": "Error message",
        "endpoint": "GET /api/ads",
        "stack": "Error stack trace..."
      }
    ],
    "byType": {
      "Error": 30,
      "TypeError": 20
    },
    "byEndpoint": {
      "GET /api/ads": 25,
      "GET /api/audience": 15,
      "GET /api/audience/detailed-targeting": 10
    }
  },
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

---

## Error Codes

| Status Code | Description |
|-------------|-------------|
| `200` | Success |
| `400` | Bad Request - Validation error |
| `401` | Unauthorized - API key required |
| `403` | Forbidden - Invalid API key |
| `404` | Not Found - Route not found |
| `429` | Too Many Requests - Rate limit exceeded |
| `500` | Internal Server Error - Server error |

---

## Response Format

All responses follow this format:

**Success:**
```json
{
  "data": { ... },
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

**Error:**
```json
{
  "error": {
    "message": "Error message",
    "status": 400,
    "errors": [
      {
        "field": "field_name",
        "message": "Error message"
      }
    ]
  }
}
```

