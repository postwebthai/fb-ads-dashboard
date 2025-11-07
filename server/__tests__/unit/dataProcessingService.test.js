/**
 * Unit tests for dataProcessingService
 */

jest.mock('../../utils/logger', () => ({
  info: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}));

const { parseAdRow, parseAudienceRow, sumTotals } = require('../../services/dataProcessingService');

describe('dataProcessingService', () => {
  describe('parseAdRow', () => {
    test('should parse basic ad data', () => {
      const rawData = {
        ad_id: '123456',
        ad_name: 'Test Ad',
        campaign_name: 'Test Campaign',
        adset_name: 'Test Adset',
        adset_id: '789012',
        impressions: '1000',
        clicks: '100',
        reach: '800',
        spend: '50.00',
        frequency: '1.25',
        ctr: '10.00',
        cpc: '0.50',
        cpm: '50.00',
        cpp: '0.0625'
      };

      const result = parseAdRow(rawData);
      
      expect(result).toBeDefined();
      expect(result.id).toBe('123456');
      expect(result.name).toBe('Test Ad');
      expect(result.campaign).toBe('Test Campaign');
      expect(result.adset).toBe('Test Adset');
      expect(result.adset_id).toBe('789012');
      expect(result.impressions).toBe(1000);
      expect(result.clicks).toBe(100);
      expect(result.reach).toBe(800);
      expect(result.spend).toBe(50);
      expect(result.frequency).toBe(1.25);
      expect(result.ctr).toBe(10);
      expect(result.cpc).toBe(0.5);
      expect(result.cpm).toBe(50);
      expect(result.cpp).toBe(0.0625);
    });

    test('should handle missing fields', () => {
      const rawData = {
        ad_id: '123456'
      };

      const result = parseAdRow(rawData);
      
      expect(result).toBeDefined();
      expect(result.id).toBe('123456');
      expect(result.name).toBe('');
      expect(result.campaign).toBe('');
      expect(result.impressions).toBe(0);
      expect(result.clicks).toBe(0);
      expect(result.spend).toBe(0);
    });

    test('should parse actions array', () => {
      const rawData = {
        ad_id: '123456',
        actions: [
          { action_type: 'link_click', value: '50' },
          { action_type: 'post_engagement', value: '30' },
          { action_type: 'onsite_conversion.purchase', value: '10' }
        ],
        spend: '100.00'
      };

      const result = parseAdRow(rawData);
      
      expect(result.link_click).toBe(50);
      expect(result.post_engagement).toBe(30);
      expect(result.purchase).toBe(10);
      expect(result.cost_per_purchase).toBe(10); // 100 / 10
    });

    test('should parse action_values array', () => {
      const rawData = {
        ad_id: '123456',
        action_values: [
          { action_type: 'onsite_conversion.purchase', value: '500.00' }
        ],
        spend: '100.00'
      };

      const result = parseAdRow(rawData);
      
      expect(result.purchase_value).toBe(500);
      expect(result.roas).toBe(5); // 500 / 100
    });

    test('should handle creative data', () => {
      const rawData = {
        ad_id: '123456'
      };

      const creative = {
        effective_object_story_id: '123456789_987654321',
        image_url: 'https://example.com/image.jpg'
      };

      const result = parseAdRow(rawData, creative);
      
      expect(result.effective_object_story_id).toBe('123456789_987654321');
      expect(result.postUrl).toBe('https://www.facebook.com/123456789/posts/987654321');
      expect(result.image_url).toBe('https://example.com/image.jpg');
    });

    test('should handle status data', () => {
      const rawData = {
        ad_id: '123456'
      };

      const status = {
        status: 'ACTIVE',
        effective_status: 'ACTIVE'
      };

      const result = parseAdRow(rawData, null, status);
      
      expect(result.status).toBe('ACTIVE');
    });

    test('should handle video metrics', () => {
      const rawData = {
        ad_id: '123456',
        video_play_actions: [{ value: '100' }],
        video_30_sec_watched_actions: [{ value: '50' }],
        video_15_sec_watched_actions: [{ value: '30' }],
        video_thruplay_watched_actions: [{ value: '20' }]
      };

      const result = parseAdRow(rawData);
      
      expect(result.video_play).toBe(100);
      expect(result.video_view_3s).toBe(50);
      expect(result.video_view_15s).toBe(30);
      expect(result.thruplays).toBe(20);
    });

    test('should return null on error', () => {
      const result = parseAdRow(null);
      expect(result).toBeNull();
    });
  });

  describe('parseAudienceRow', () => {
    test('should parse demographics data', () => {
      const rawData = {
        age: '25-34',
        gender: 'male',
        spend: '100.00',
        impressions: '1000',
        clicks: '100',
        reach: '800',
        frequency: '1.25',
        ctr: '10.00',
        cpc: '1.00',
        cpm: '100.00',
        cpp: '0.125',
        actions: [
          { action_type: 'link_click', value: '50' },
          { action_type: 'onsite_conversion.purchase', value: '10' }
        ],
        action_values: [
          { action_type: 'onsite_conversion.purchase', value: '500.00' }
        ],
        spend: '100.00'
      };

      const result = parseAudienceRow(rawData, 'demographics');
      
      expect(result).toBeDefined();
      expect(result.age).toBe('25-34');
      expect(result.gender).toBe('male');
      expect(result.spend).toBe(100);
      expect(result.impressions).toBe(1000);
      expect(result.clicks).toBe(100);
      expect(result.reach).toBe(800);
      expect(result.frequency).toBe(1.25);
      expect(result.ctr).toBe(10);
      expect(result.cpc).toBe(1);
      expect(result.cpm).toBe(100);
      expect(result.cpp).toBe(0.125);
      expect(result.link_click).toBe(50);
      expect(result.purchase).toBe(10);
      expect(result.purchase_value).toBe(500);
      expect(result.cost_per_purchase).toBe(10); // 100 / 10
      expect(result.roas).toBe(5); // 500 / 100
    });

    test('should parse regions data', () => {
      const rawData = {
        region: 'US',
        spend: '100.00',
        impressions: '1000',
        clicks: '100'
      };

      const result = parseAudienceRow(rawData, 'regions');
      
      expect(result).toBeDefined();
      expect(result.region).toBe('US');
      expect(result.spend).toBe(100);
      expect(result.impressions).toBe(1000);
      expect(result.clicks).toBe(100);
    });

    test('should parse devices data', () => {
      const rawData = {
        device_platform: 'mobile',
        spend: '100.00',
        impressions: '1000',
        clicks: '100'
      };

      const result = parseAudienceRow(rawData, 'devices');
      
      expect(result).toBeDefined();
      expect(result.device).toBe('mobile');
      expect(result.spend).toBe(100);
    });

    test('should parse placements data', () => {
      const rawData = {
        publisher_platform: 'facebook',
        platform_position: 'feed',
        spend: '100.00',
        impressions: '1000',
        clicks: '100'
      };

      const result = parseAudienceRow(rawData, 'placements');
      
      expect(result).toBeDefined();
      expect(result.publisher).toBe('facebook');
      expect(result.position).toBe('feed');
      expect(result.spend).toBe(100);
    });
  });

  describe('sumTotals', () => {
    test('should sum totals from ads array', () => {
      const ads = [
        {
          spend: 100,
          impressions: 1000,
          clicks: 100,
          reach: 800,
          frequency: 1.25,
          ctr: 10,
          cpc: 1,
          cpm: 100,
          purchase: 10,
          purchase_value: 500
        },
        {
          spend: 200,
          impressions: 2000,
          clicks: 200,
          reach: 1600,
          frequency: 1.25,
          ctr: 10,
          cpc: 1,
          cpm: 100,
          purchase: 20,
          purchase_value: 1000
        }
      ];

      const result = sumTotals(ads);
      
      expect(result).toBeDefined();
      expect(result.spend).toBe(300);
      expect(result.impressions).toBe(3000);
      expect(result.clicks).toBe(300);
      expect(result.reach).toBe(2400);
      expect(result.frequency).toBe(1.25); // Average
      expect(result.ctr).toBe(10); // Average
      expect(result.cpc).toBe(1); // Average
      expect(result.cpm).toBe(100); // Average
      expect(result.purchase).toBe(30);
      expect(result.purchase_value).toBe(1500);
      expect(result.cost_per_purchase).toBe(10); // 300 / 30
      expect(result.roas).toBe(5); // 1500 / 300
    });

    test('should handle empty array', () => {
      const result = sumTotals([]);
      expect(result).toBeDefined();
      // sumTotals returns {} for empty array, not an object with 0 values
      expect(result).toEqual({});
    });

    test('should handle null/undefined values', () => {
      const ads = [
        {
          spend: 100,
          impressions: null,
          clicks: undefined,
          purchase: 0
        }
      ];

      const result = sumTotals(ads);
      
      expect(result).toBeDefined();
      expect(result.spend).toBe(100);
      expect(result.impressions).toBe(0);
      expect(result.clicks).toBe(0);
      expect(result.purchase).toBe(0);
    });

    test('should calculate averages correctly', () => {
      const ads = [
        { frequency: 1.0, ctr: 5, cpc: 0.5 },
        { frequency: 2.0, ctr: 10, cpc: 1.0 },
        { frequency: null, ctr: 0, cpc: 0 }
      ];

      const result = sumTotals(ads);
      
      expect(result.frequency).toBe(1.5); // (1.0 + 2.0) / 2 (only non-null values)
      // ctr average: (5 + 10) / 2 = 7.5 (only non-zero values are averaged)
      expect(result.ctr).toBe(7.5);
      // cpc average: (0.5 + 1.0) / 2 = 0.75 (only non-zero values are averaged)
      expect(result.cpc).toBe(0.75);
    });
  });
});

