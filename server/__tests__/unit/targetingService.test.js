/**
 * Unit tests for targetingService
 */

jest.mock('../../utils/logger', () => ({
  info: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}));

const { processDetailedTargeting, convertObjectToArray } = require('../../services/targetingService');

describe('targetingService', () => {
  describe('convertObjectToArray', () => {
    test('should convert object to array', () => {
      const obj = {
        key1: { name: 'Item 1', value: 10 },
        key2: { name: 'Item 2', value: 20 },
        key3: { name: 'Item 3', value: 30 }
      };

      const result = convertObjectToArray(obj);
      
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBe(3);
      expect(result).toContainEqual({ name: 'Item 1', value: 10 });
      expect(result).toContainEqual({ name: 'Item 2', value: 20 });
      expect(result).toContainEqual({ name: 'Item 3', value: 30 });
    });

    test('should return empty array for null', () => {
      const result = convertObjectToArray(null);
      expect(result).toEqual([]);
    });

    test('should return empty array for undefined', () => {
      const result = convertObjectToArray(undefined);
      expect(result).toEqual([]);
    });

    test('should return empty array for non-object', () => {
      const result = convertObjectToArray('not an object');
      expect(result).toEqual([]);
    });

    test('should return empty array for empty object', () => {
      const result = convertObjectToArray({});
      expect(result).toEqual([]);
    });
  });

  describe('processDetailedTargeting', () => {
    test('should return empty result for invalid inputs', () => {
      const result1 = processDetailedTargeting(null, {}, []);
      expect(result1).toEqual({
        interests: {},
        behaviors: {},
        demographics: {},
        custom_audiences: {},
        lookalike_audiences: {}
      });

      const result2 = processDetailedTargeting([], null, []);
      expect(result2).toEqual({
        interests: {},
        behaviors: {},
        demographics: {},
        custom_audiences: {},
        lookalike_audiences: {}
      });

      const result3 = processDetailedTargeting([], {}, null);
      expect(result3).toEqual({
        interests: {},
        behaviors: {},
        demographics: {},
        custom_audiences: {},
        lookalike_audiences: {}
      });
    });

    test('should process interests from targeting', () => {
      const ads = [
        {
          id: 'ad1',
          adset_id: 'adset1',
          name: 'Test Ad 1'
        }
      ];

      const targetingMap = {
        adset1: {
          interests: [
            { id: '6003107902433', name: 'Technology' },
            { id: '6003139266461', name: 'Software' }
          ]
        }
      };

      const insights = [
        {
          ad_id: 'ad1',
          reach: 1000,
          impressions: 2000,
          spend: '100.00',
          clicks: 100,
          frequency: 2.0,
          ctr: 5.0,
          cpc: 1.0,
          cpm: 50.0,
          cpp: 0.1,
          inline_link_clicks: 50,
          unique_clicks: 80,
          actions: [
            { action_type: 'onsite_conversion.purchase', value: '10' }
          ],
          action_values: [
            { action_type: 'onsite_conversion.purchase', value: '500.00' }
          ]
        }
      ];

      const result = processDetailedTargeting(ads, targetingMap, insights);
      
      expect(Array.isArray(result.interests)).toBe(true);
      expect(result.interests.length).toBeGreaterThan(0);
      
      const techInterest = result.interests.find(i => i.name === 'Technology');
      expect(techInterest).toBeDefined();
      expect(techInterest.reach).toBe(1000);
      expect(techInterest.impressions).toBe(2000);
      expect(techInterest.spend).toBe(100);
      expect(techInterest.clicks).toBe(100);
      expect(techInterest.purchase).toBe(10);
      expect(techInterest.purchase_value).toBe(500);
    });

    test('should process custom audiences from targeting', () => {
      const ads = [
        {
          id: 'ad1',
          adset_id: 'adset1',
          name: 'Test Ad 1'
        }
      ];

      const targetingMap = {
        adset1: {
          custom_audiences: [
            { id: '123456', name: 'Custom Audience 1' }
          ]
        }
      };

      const insights = [
        {
          ad_id: 'ad1',
          reach: 1000,
          impressions: 2000,
          spend: '100.00',
          clicks: 100
        }
      ];

      const result = processDetailedTargeting(ads, targetingMap, insights);
      
      expect(Array.isArray(result.custom_audiences)).toBe(true);
      expect(result.custom_audiences.length).toBeGreaterThan(0);
      
      const customAudience = result.custom_audiences.find(a => a.name === 'Custom Audience 1');
      expect(customAudience).toBeDefined();
      expect(customAudience.reach).toBe(1000);
      expect(customAudience.impressions).toBe(2000);
      expect(customAudience.spend).toBe(100);
    });

    test('should process demographics from targeting', () => {
      const ads = [
        {
          id: 'ad1',
          adset_id: 'adset1',
          name: 'Test Ad 1'
        }
      ];

      const targetingMap = {
        adset1: {
          age_min: 25,
          age_max: 34,
          genders: [1, 2] // 1 = Female, 2 = Male
        }
      };

      const insights = [
        {
          ad_id: 'ad1',
          reach: 1000,
          impressions: 2000,
          spend: '100.00',
          clicks: 100
        }
      ];

      const result = processDetailedTargeting(ads, targetingMap, insights);
      
      expect(Array.isArray(result.demographics)).toBe(true);
      expect(result.demographics.length).toBeGreaterThan(0);
      
      const ageDemographic = result.demographics.find(d => d.name === 'Age 25-34');
      expect(ageDemographic).toBeDefined();
    });

    test('should handle flexible_spec in targeting', () => {
      const ads = [
        {
          id: 'ad1',
          adset_id: 'adset1',
          name: 'Test Ad 1'
        }
      ];

      const targetingMap = {
        adset1: {
          flexible_spec: [
            {
              interests: [
                { id: '6003107902433', name: 'Technology' }
              ]
            }
          ]
        }
      };

      const insights = [
        {
          ad_id: 'ad1',
          reach: 1000,
          impressions: 2000,
          spend: '100.00',
          clicks: 100
        }
      ];

      const result = processDetailedTargeting(ads, targetingMap, insights);
      
      expect(Array.isArray(result.interests)).toBe(true);
      expect(result.interests.length).toBeGreaterThan(0);
    });

    test('should calculate metrics correctly', () => {
      const ads = [
        {
          id: 'ad1',
          adset_id: 'adset1',
          name: 'Test Ad 1'
        }
      ];

      const targetingMap = {
        adset1: {
          interests: [
            { id: '6003107902433', name: 'Technology' }
          ]
        }
      };

      const insights = [
        {
          ad_id: 'ad1',
          reach: 1000,
          impressions: 2000,
          spend: '100.00',
          clicks: 100,
          frequency: 2.0,
          ctr: 5.0,
          cpc: 1.0,
          cpm: 50.0,
          cpp: 0.1,
          inline_link_clicks: 50,
          unique_clicks: 80,
          actions: [
            { action_type: 'onsite_conversion.purchase', value: '10' }
          ],
          action_values: [
            { action_type: 'onsite_conversion.purchase', value: '500.00' }
          ]
        }
      ];

      const result = processDetailedTargeting(ads, targetingMap, insights);
      
      const interest = result.interests[0];
      expect(interest.frequency).toBe(2); // impressions / reach
      expect(interest.ctr).toBe(5); // (clicks / impressions) * 100
      expect(interest.cpc).toBe(1); // spend / clicks
      expect(interest.cpm).toBe(50); // (spend / impressions) * 1000
      expect(interest.cpp).toBe(0.1); // spend / reach
      expect(interest.cost_per_purchase).toBe(10); // spend / purchase
      expect(interest.roas).toBe(5); // purchase_value / spend
    });

    test('should handle ads without targeting data', () => {
      const ads = [
        {
          id: 'ad1',
          adset_id: 'adset1',
          name: 'Test Ad 1'
        },
        {
          id: 'ad2',
          adset_id: 'adset2',
          name: 'Test Ad 2'
        }
      ];

      const targetingMap = {
        adset1: {
          interests: [
            { id: '6003107902433', name: 'Technology' }
          ]
        }
        // adset2 has no targeting data
      };

      const insights = [
        {
          ad_id: 'ad1',
          reach: 1000,
          impressions: 2000,
          spend: '100.00',
          clicks: 100
        },
        {
          ad_id: 'ad2',
          reach: 500,
          impressions: 1000,
          spend: '50.00',
          clicks: 50
        }
      ];

      const result = processDetailedTargeting(ads, targetingMap, insights);
      
      // Should only process ad1 (adset1 has targeting)
      expect(result.interests.length).toBeGreaterThan(0);
    });
  });
});

