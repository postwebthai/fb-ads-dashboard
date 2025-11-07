/**
 * Unit tests for facebookService
 * Uses mocks to avoid actual Facebook API calls
 */

jest.mock('axios');
jest.mock('../../utils/logger', () => ({
  info: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn()
}));

jest.mock('../../utils/metrics', () => ({
  recordFacebookAPICall: jest.fn()
}));

jest.mock('../../config/config', () => ({
  facebook: {
    graphVersion: 'v22.0',
    accessToken: 'test_token',
    adAccountId: '123456789'
  },
  cache: {
    limit: 500
  }
}));

const axios = require('axios');
const FacebookService = require('../../services/facebookService');

describe('facebookService', () => {
  let facebookService;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Create new instance for each test
    // Since facebookService is a singleton, we need to access it directly
    facebookService = require('../../services/facebookService');
  });

  describe('fetchInsights', () => {
    test('should fetch insights successfully', async () => {
      const mockResponse = {
        data: {
          data: [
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
          ],
          paging: null
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const timeRange = { since: '2024-01-01', until: '2024-01-31' };
      const result = await facebookService.fetchInsights(timeRange);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(1);
      expect(result[0].ad_id).toBe('123');
      expect(result[0].ad_name).toBe('Test Ad');
      expect(axios.get).toHaveBeenCalled();
    });

    test('should handle empty insights data', async () => {
      const mockResponse = {
        data: {
          data: [],
          paging: null
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const timeRange = { since: '2024-01-01', until: '2024-01-31' };
      const result = await facebookService.fetchInsights(timeRange);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(0);
    });

    test('should handle API errors', async () => {
      const mockError = {
        response: {
          status: 400,
          data: {
            error: {
              message: 'Invalid access token',
              code: 190
            }
          }
        }
      };

      axios.get.mockRejectedValue(mockError);

      const timeRange = { since: '2024-01-01', until: '2024-01-31' };
      
      // fetchInsights catches errors and re-throws them
      await expect(facebookService.fetchInsights(timeRange)).rejects.toBeDefined();
    });

    test('should handle pagination', async () => {
      const mockResponse1 = {
        data: {
          data: [
            { ad_id: '123', ad_name: 'Ad 1' }
          ],
          paging: {
            next: 'https://graph.facebook.com/v22.0/act_123456789/insights?after=abc123'
          }
        }
      };

      const mockResponse2 = {
        data: {
          data: [
            { ad_id: '456', ad_name: 'Ad 2' }
          ],
          paging: null
        }
      };

      axios.get
        .mockResolvedValueOnce(mockResponse1)
        .mockResolvedValueOnce(mockResponse2);

      const timeRange = { since: '2024-01-01', until: '2024-01-31' };
      const result = await facebookService.fetchInsights(timeRange);

      expect(result.length).toBe(2);
      expect(result[0].ad_id).toBe('123');
      expect(result[1].ad_id).toBe('456');
    });
  });

  describe('fetchCreatives', () => {
    test('should fetch creatives successfully', async () => {
      const mockResponse = {
        data: {
          '123': {
            id: '123',
            effective_object_story_id: '123456789_987654321'
          },
          '456': {
            id: '456',
            effective_object_story_id: '987654321_123456789'
          }
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const adIds = ['123', '456'];
      const result = await facebookService.fetchCreatives(adIds);

      expect(result).toBeDefined();
      expect(result['123']).toBeDefined();
      expect(result['123'].effective_object_story_id).toBe('123456789_987654321');
      expect(result['456']).toBeDefined();
      expect(result['456'].effective_object_story_id).toBe('987654321_123456789');
    });

    test('should handle empty adIds array', async () => {
      const result = await facebookService.fetchCreatives([]);
      expect(result).toEqual({});
      expect(axios.get).not.toHaveBeenCalled();
    });

    test('should handle batch requests', async () => {
      const mockResponse = {
        data: {
          '123': {
            id: '123',
            effective_object_story_id: '123456789_987654321'
          }
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      // Create array of 60 ad IDs (more than batch size of 50)
      const adIds = Array.from({ length: 60 }, (_, i) => `ad${i}`);
      const result = await facebookService.fetchCreatives(adIds);

      expect(axios.get).toHaveBeenCalledTimes(2); // 2 batches
    });

    test('should handle missing effective_object_story_id', async () => {
      const mockResponse = {
        data: {
          '123': {
            id: '123'
            // No effective_object_story_id
          }
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const adIds = ['123'];
      const result = await facebookService.fetchCreatives(adIds);

      expect(result).toEqual({});
    });
  });

  describe('fetchAdStatuses', () => {
    test('should fetch ad statuses successfully', async () => {
      const mockResponse = {
        data: {
          '123': {
            id: '123',
            status: 'ACTIVE',
            effective_status: 'ACTIVE'
          },
          '456': {
            id: '456',
            status: 'PAUSED',
            effective_status: 'PAUSED'
          }
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const adIds = ['123', '456'];
      const result = await facebookService.fetchAdStatuses(adIds);

      expect(result).toBeDefined();
      expect(result['123']).toBeDefined();
      expect(result['123'].status).toBe('ACTIVE');
      expect(result['456']).toBeDefined();
      expect(result['456'].status).toBe('PAUSED');
    });

    test('should handle empty adIds array', async () => {
      const result = await facebookService.fetchAdStatuses([]);
      expect(result).toEqual({});
      expect(axios.get).not.toHaveBeenCalled();
    });

    test('should handle batch requests', async () => {
      const mockResponse = {
        data: {
          '123': {
            id: '123',
            status: 'ACTIVE',
            effective_status: 'ACTIVE'
          }
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      // Create array of 60 ad IDs
      const adIds = Array.from({ length: 60 }, (_, i) => `ad${i}`);
      const result = await facebookService.fetchAdStatuses(adIds);

      expect(axios.get).toHaveBeenCalledTimes(2); // 2 batches
    });
  });

  describe('fetchTargetingData', () => {
    test('should fetch targeting data successfully', async () => {
      const mockResponse = {
        data: {
          'adset1': {
            id: 'adset1',
            targeting: {
              age_min: 25,
              age_max: 34,
              genders: [1, 2],
              interests: [
                { id: '6003107902433', name: 'Technology' }
              ]
            }
          }
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const adsetIds = ['adset1'];
      const result = await facebookService.fetchTargetingData(adsetIds);

      expect(result).toBeDefined();
      expect(result['adset1']).toBeDefined();
      expect(result['adset1'].age_min).toBe(25);
      expect(result['adset1'].age_max).toBe(34);
      expect(result['adset1'].genders).toEqual([1, 2]);
      expect(result['adset1'].interests).toBeDefined();
    });

    test('should handle empty adsetIds array', async () => {
      const result = await facebookService.fetchTargetingData([]);
      expect(result).toEqual({});
      expect(axios.get).not.toHaveBeenCalled();
    });

    test('should handle missing targeting data', async () => {
      const mockResponse = {
        data: {
          'adset1': {
            id: 'adset1'
            // No targeting
          }
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const adsetIds = ['adset1'];
      const result = await facebookService.fetchTargetingData(adsetIds);

      expect(result).toEqual({});
    });
  });

  describe('fetchAudience', () => {
    test('should fetch age breakdown', async () => {
      const mockResponse = {
        data: {
          data: [
            {
              age: '25-34',
              spend: '100.00',
              impressions: '1000',
              clicks: '100'
            }
          ]
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const result = await facebookService.fetchAudience('2024-01-01', '2024-01-31', 'age');

      expect(result).toBeDefined();
      expect(result.age).toBeDefined();
      expect(Array.isArray(result.age)).toBe(true);
      expect(result.age.length).toBe(1);
    });

    test('should fetch gender breakdown', async () => {
      const mockResponse = {
        data: {
          data: [
            {
              gender: 'male',
              spend: '100.00',
              impressions: '1000',
              clicks: '100'
            }
          ]
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const result = await facebookService.fetchAudience('2024-01-01', '2024-01-31', 'gender');

      expect(result).toBeDefined();
      expect(result.gender).toBeDefined();
      expect(Array.isArray(result.gender)).toBe(true);
    });

    test('should fetch region breakdown', async () => {
      const mockResponse = {
        data: {
          data: [
            {
              region: 'US',
              spend: '100.00',
              impressions: '1000',
              clicks: '100'
            }
          ]
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const result = await facebookService.fetchAudience('2024-01-01', '2024-01-31', 'region');

      expect(result).toBeDefined();
      expect(result.regions).toBeDefined();
      expect(Array.isArray(result.regions)).toBe(true);
    });

    test('should fetch device breakdown', async () => {
      const mockResponse = {
        data: {
          data: [
            {
              device_platform: 'mobile',
              spend: '100.00',
              impressions: '1000',
              clicks: '100'
            }
          ]
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const result = await facebookService.fetchAudience('2024-01-01', '2024-01-31', 'device');

      expect(result).toBeDefined();
      expect(result.devices).toBeDefined();
      expect(Array.isArray(result.devices)).toBe(true);
    });

    test('should fetch placement breakdown', async () => {
      const mockResponse = {
        data: {
          data: [
            {
              publisher_platform: 'facebook',
              platform_position: 'feed',
              spend: '100.00',
              impressions: '1000',
              clicks: '100'
            }
          ]
        }
      };

      axios.get.mockResolvedValue(mockResponse);

      const result = await facebookService.fetchAudience('2024-01-01', '2024-01-31', 'placement');

      expect(result).toBeDefined();
      expect(result.placements).toBeDefined();
      expect(Array.isArray(result.placements)).toBe(true);
    });

    test('should fetch multiple breakdowns', async () => {
      const mockAgeResponse = {
        data: {
          data: [
            { age: '25-34', spend: '100.00' }
          ]
        }
      };

      const mockGenderResponse = {
        data: {
          data: [
            { gender: 'male', spend: '100.00' }
          ]
        }
      };

      axios.get
        .mockResolvedValueOnce(mockAgeResponse)
        .mockResolvedValueOnce(mockGenderResponse);

      const result = await facebookService.fetchAudience('2024-01-01', '2024-01-31', 'age,gender');

      expect(result).toBeDefined();
      expect(result.age).toBeDefined();
      expect(result.gender).toBeDefined();
      expect(axios.get).toHaveBeenCalledTimes(3); // age, gender, and age_gender
    });

    test('should handle API errors gracefully', async () => {
      const mockError = {
        response: {
          status: 400,
          data: {
            error: {
              message: 'Invalid breakdown',
              code: 100
            }
          }
        }
      };

      axios.get.mockRejectedValue(mockError);

      const result = await facebookService.fetchAudience('2024-01-01', '2024-01-31', 'age');

      expect(result).toBeDefined();
      expect(result.age).toEqual([]);
      expect(result.gender).toEqual([]);
      expect(result.regions).toEqual([]);
      expect(result.devices).toEqual([]);
      expect(result.placements).toEqual([]);
    });
  });
});

