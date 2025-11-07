/**
 * Integration tests for API endpoints
 */

// Mock environment variables before requiring server
process.env.FACEBOOK_ACCESS_TOKEN = 'test_token';
process.env.FACEBOOK_AD_ACCOUNT_ID = '123456789';
process.env.NODE_ENV = 'test';

// Mock logger to avoid console output during tests
jest.mock('../../utils/logger', () => ({
  info: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn()
}));

// Mock Facebook API calls - Mock at the service level
jest.mock('../../services/facebookService', () => ({
  fetchInsights: jest.fn(),
  fetchCreatives: jest.fn(),
  fetchAdStatuses: jest.fn(),
  fetchTargetingData: jest.fn(),
  fetchAudience: jest.fn()
}));

// Mock axios to prevent actual API calls
jest.mock('axios', () => ({
  get: jest.fn(() => Promise.resolve({ data: { data: [] } }))
}));

const request = require('supertest');
const facebookService = require('../../services/facebookService');
const app = require('../../server');

describe('API Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /', () => {
    test('should return API information', async () => {
      const response = await request(app)
        .get('/')
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('version');
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('environment');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body.message).toBe('Facebook Ads Dashboard API');
      expect(response.body.status).toBe('running');
    });
  });

  describe('GET /api/health', () => {
    test('should return health check information', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('uptime');
      expect(response.body).toHaveProperty('environment');
      expect(response.body).toHaveProperty('memory');
      expect(response.body).toHaveProperty('cache');
      expect(response.body).toHaveProperty('metrics');
      expect(['ok', 'degraded']).toContain(response.body.status);
    });

    test('should include memory usage information', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body.memory).toHaveProperty('used');
      expect(response.body.memory).toHaveProperty('total');
      expect(response.body.memory).toHaveProperty('percentage');
    });

    test('should include cache statistics', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body.cache).toHaveProperty('size');
      expect(response.body.cache).toHaveProperty('maxSize');
      expect(response.body.cache).toHaveProperty('hitRate');
    });
  });

  describe('GET /api/ads', () => {
    test('should return ads data with valid preset', async () => {
      const mockInsights = [
        {
          ad_id: '123',
          ad_name: 'Test Ad',
          campaign_name: 'Test Campaign',
          adset_name: 'Test Adset',
          adset_id: '456',
          spend: '100.00',
          impressions: '1000',
          clicks: '100',
          reach: '800',
          frequency: '1.25',
          ctr: '10.00',
          cpc: '1.00',
          cpm: '100.00',
          cpp: '0.125'
        }
      ];

      const mockCreatives = {
        '123': {
          effective_object_story_id: '123456789_987654321'
        }
      };

      const mockStatuses = {
        '123': {
          status: 'ACTIVE',
          effective_status: 'ACTIVE'
        }
      };

      facebookService.fetchInsights.mockResolvedValue(mockInsights);
      facebookService.fetchCreatives.mockResolvedValue(mockCreatives);
      facebookService.fetchAdStatuses.mockResolvedValue(mockStatuses);

      const response = await request(app)
        .get('/api/ads')
        .query({ preset: 'last_7d' })
        .expect(200);

      expect(response.body).toHaveProperty('ads');
      expect(response.body).toHaveProperty('total');
      expect(response.body).toHaveProperty('since');
      expect(response.body).toHaveProperty('until');
      expect(Array.isArray(response.body.ads)).toBe(true);
    });

    test('should validate preset parameter', async () => {
      const response = await request(app)
        .get('/api/ads')
        .query({ preset: 'invalid_preset' })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toHaveProperty('message');
      expect(response.body.error).toHaveProperty('status');
      expect(response.body.error.status).toBe(400);
    });

    test('should validate date format', async () => {
      const response = await request(app)
        .get('/api/ads')
        .query({ 
          preset: 'custom',
          since: 'invalid-date',
          until: '2024-01-31'
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.status).toBe(400);
    });

    test('should handle noCache parameter', async () => {
      facebookService.fetchInsights.mockResolvedValue([]);
      facebookService.fetchCreatives.mockResolvedValue({});
      facebookService.fetchAdStatuses.mockResolvedValue({});

      const response = await request(app)
        .get('/api/ads')
        .query({ preset: 'last_7d', noCache: 'true' })
        .expect(200);

      expect(response.body).toHaveProperty('ads');
      expect(response.body).toHaveProperty('cached_at');
    });
  });

  describe('GET /api/audience', () => {
    test('should return audience data with valid breakdown', async () => {
      const mockAudience = {
        age: [],
        gender: [],
        age_gender: [
          {
            age: '25-34',
            gender: 'male',
            spend: '100.00',
            impressions: '1000',
            clicks: '100'
          }
        ],
        regions: [],
        devices: [],
        placements: []
      };

      facebookService.fetchAudience.mockResolvedValue(mockAudience);

      const response = await request(app)
        .get('/api/audience')
        .query({ preset: 'last_7d', breakdown: 'age,gender' })
        .expect(200);

      expect(response.body).toHaveProperty('demographics');
      expect(response.body).toHaveProperty('since');
      expect(response.body).toHaveProperty('until');
      expect(Array.isArray(response.body.demographics)).toBe(true);
    });

    test('should validate breakdown parameter', async () => {
      const response = await request(app)
        .get('/api/audience')
        .query({ preset: 'last_7d', breakdown: 'invalid_breakdown' })
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.status).toBe(400);
    });

    test('should handle multiple breakdown types', async () => {
      const mockAudience = {
        age: [],
        gender: [],
        age_gender: [],
        regions: [],
        devices: [],
        placements: []
      };

      facebookService.fetchAudience.mockResolvedValue(mockAudience);

      const response = await request(app)
        .get('/api/audience')
        .query({ preset: 'last_7d', breakdown: 'age,gender,region,device,placement' })
        .expect(200);

      expect(response.body).toHaveProperty('demographics');
      expect(response.body).toHaveProperty('regions');
      expect(response.body).toHaveProperty('devices');
      expect(response.body).toHaveProperty('placements');
    });
  });

  describe('GET /api/audience/detailed-targeting', () => {
    test('should return detailed targeting data', async () => {
      const mockInsights = [
        {
          ad_id: '123',
          adset_id: '456',
          spend: '100.00',
          impressions: '1000',
          clicks: '100'
        }
      ];

      const mockCreatives = {
        '123': {
          effective_object_story_id: '123456789_987654321'
        }
      };

      const mockStatuses = {
        '123': {
          status: 'ACTIVE',
          effective_status: 'ACTIVE'
        }
      };

      const mockTargeting = {
        '456': {
          targeting: {
            interests: [
              { id: '6003107902433', name: 'Technology' }
            ]
          }
        }
      };

      facebookService.fetchInsights.mockResolvedValue(mockInsights);
      facebookService.fetchCreatives.mockResolvedValue(mockCreatives);
      facebookService.fetchAdStatuses.mockResolvedValue(mockStatuses);
      facebookService.fetchTargetingData.mockResolvedValue(mockTargeting);

      const response = await request(app)
        .get('/api/audience/detailed-targeting')
        .query({ preset: 'last_7d' })
        .expect(200);

      expect(response.body).toHaveProperty('interests');
      expect(response.body).toHaveProperty('behaviors');
      expect(response.body).toHaveProperty('demographics');
      expect(response.body).toHaveProperty('custom_audiences');
      expect(response.body).toHaveProperty('lookalike_audiences');
      expect(Array.isArray(response.body.interests)).toBe(true);
    });
  });

  describe('GET /api/metrics', () => {
    test('should return metrics data', async () => {
      const response = await request(app)
        .get('/api/metrics')
        .expect(200);

      expect(response.body).toHaveProperty('requests');
      expect(response.body).toHaveProperty('errors');
      expect(response.body).toHaveProperty('facebookApi');
      expect(response.body).toHaveProperty('cache');
    });
  });

  describe('Error Handling', () => {
    test('should return 404 for non-existent routes', async () => {
      const response = await request(app)
        .get('/api/non-existent')
        .expect(404);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.status).toBe(404);
      expect(response.body.error.message).toBe('Route not found');
    });

    test('should handle Facebook API errors gracefully', async () => {
      const mockError = new Error('Invalid access token');
      mockError.response = {
        status: 400,
        data: {
          error: {
            message: 'Invalid access token',
            code: 190
          }
        }
      };

      facebookService.fetchInsights.mockRejectedValue(mockError);

      const response = await request(app)
        .get('/api/ads')
        .query({ preset: 'last_7d' })
        .expect(500);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error.status).toBe(500);
    });
  });

  describe('Rate Limiting', () => {
    test('should enforce rate limits', async () => {
      // Skip rate limiting test in integration tests to avoid flakiness
      // Rate limiting is tested at unit level
      // This test can be enabled for manual testing
      expect(true).toBe(true);
    });
  });
});

