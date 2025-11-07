/**
 * Cache Warming Service
 * Pre-loads frequently accessed data into cache
 */

const logger = require('../utils/logger');
const cacheService = require('./cacheService');
const facebookService = require('./facebookService');
const { computeRange } = require('../utils/dateUtils');
const config = require('../config/config');

class CacheWarmingService {
  constructor() {
    this.isWarming = false;
    this.warmingPresets = ['last_7d', 'last_14d', 'last_30d', 'today', 'yesterday'];
  }

  /**
   * Warm cache for common presets
   * @param {Array} presets - Array of presets to warm (optional)
   * @returns {Promise<Object>} Warming results
   */
  async warmCache(presets = null) {
    if (this.isWarming) {
      logger.warn('Cache warming already in progress');
      return { status: 'already_warming', message: 'Cache warming already in progress' };
    }

    this.isWarming = true;
    const presetsToWarm = presets || this.warmingPresets;
    const results = {
      total: presetsToWarm.length,
      success: 0,
      failed: 0,
      errors: []
    };

    logger.info('Starting cache warming', { presets: presetsToWarm });

    try {
      // Warm cache for each preset in parallel
      const warmingPromises = presetsToWarm.map(async (preset) => {
        try {
          await this.warmPreset(preset);
          results.success++;
          logger.debug('Cache warmed for preset', { preset });
        } catch (error) {
          results.failed++;
          results.errors.push({ preset, error: error.message });
          logger.error('Failed to warm cache for preset', error, { preset });
        }
      });

      await Promise.all(warmingPromises);

      logger.success('Cache warming completed', {
        total: results.total,
        success: results.success,
        failed: results.failed
      });
    } catch (error) {
      logger.error('Cache warming error', error);
      results.errors.push({ general: error.message });
    } finally {
      this.isWarming = false;
    }

    return results;
  }

  /**
   * Warm cache for a specific preset
   * @param {String} preset - Preset to warm
   * @returns {Promise<void>}
   */
  async warmPreset(preset) {
    const range = computeRange(preset, '', '');
    const sinceDate = range.sinceDate;
    const untilDate = range.untilDate;

    // Warm ads data
    await this.warmAdsData(preset, sinceDate, untilDate);

    // Warm audience data
    await this.warmAudienceData(preset, sinceDate, untilDate);
  }

  /**
   * Warm ads data cache
   * @param {String} preset - Preset name
   * @param {String} sinceDate - Start date
   * @param {String} untilDate - End date
   * @returns {Promise<void>}
   */
  async warmAdsData(preset, sinceDate, untilDate) {
    try {
      // Check if already cached
      const cacheKey = cacheService.generateKey('fb_ads', {
        accountId: config.facebook.adAccountId,
        preset,
        since: sinceDate,
        until: untilDate
      });

      if (cacheService.get(cacheKey)) {
        logger.debug('Ads data already cached', { preset, cacheKey });
        return;
      }

      // Fetch and cache ads data
      const timeRange = { since: sinceDate, until: untilDate };
      const insights = await facebookService.fetchInsights(timeRange);

      if (!insights || insights.length === 0) {
        logger.debug('No insights data to cache', { preset });
        return;
      }

      const adIds = insights.map(r => r.ad_id).filter(Boolean);

      // Fetch creatives and statuses in parallel
      const [creativeMap, statusMap] = await Promise.all([
        facebookService.fetchCreatives(adIds),
        facebookService.fetchAdStatuses(adIds)
      ]);

      // Parse ads data
      const { parseAdRow, sumTotals } = require('./dataProcessingService');
      const ads = insights
        .map(r => {
          const adRow = parseAdRow(r, creativeMap[r.ad_id], statusMap[r.ad_id]);
          if (adRow && r.adset_id) {
            adRow.adset_id = r.adset_id;
          }
          return adRow;
        })
        .filter(Boolean);

      const total = sumTotals(ads);

      const result = {
        ads: ads,
        total: total,
        since: sinceDate,
        until: untilDate,
        cached_at: new Date().toISOString(),
        cache_duration: config.cache.time
      };

      // Cache the result
      cacheService.set(cacheKey, result);
      logger.debug('Ads data cached', { preset, adsCount: ads.length });
    } catch (error) {
      logger.error('Error warming ads data', error, { preset });
      throw error;
    }
  }

  /**
   * Warm audience data cache
   * @param {String} preset - Preset name
   * @param {String} sinceDate - Start date
   * @param {String} untilDate - End date
   * @returns {Promise<void>}
   */
  async warmAudienceData(preset, sinceDate, untilDate) {
    try {
      const breakdown = 'age,gender,region,device,placement';

      // Check if already cached
      const cacheKey = cacheService.generateKey('fb_audience', {
        accountId: config.facebook.adAccountId,
        preset,
        since: sinceDate,
        until: untilDate,
        breakdown
      });

      if (cacheService.get(cacheKey)) {
        logger.debug('Audience data already cached', { preset, cacheKey });
        return;
      }

      // Fetch and cache audience data
      const audience = await facebookService.fetchAudience(sinceDate, untilDate, breakdown);

      if (!audience) {
        logger.debug('No audience data to cache', { preset });
        return;
      }

      // Parse audience rows
      const { parseAudienceRow } = require('./dataProcessingService');
      let parsedAudience = {
        demographics: [],
        regions: [],
        devices: [],
        placements: []
      };

      // Convert age_gender to demographics format
      if (audience.age_gender && Array.isArray(audience.age_gender)) {
        parsedAudience.demographics = audience.age_gender
          .map(row => parseAudienceRow(row, 'age_gender'))
          .filter(Boolean);
      }

      // Parse regions
      if (audience.regions && Array.isArray(audience.regions)) {
        parsedAudience.regions = audience.regions
          .map(row => parseAudienceRow(row, 'regions'))
          .filter(Boolean);
      }

      // Parse devices
      if (audience.devices && Array.isArray(audience.devices)) {
        parsedAudience.devices = audience.devices
          .map(row => parseAudienceRow(row, 'devices'))
          .filter(Boolean);
      }

      // Parse placements
      if (audience.placements && Array.isArray(audience.placements)) {
        parsedAudience.placements = audience.placements
          .map(row => parseAudienceRow(row, 'placements'))
          .filter(Boolean);
      }

      const result = {
        ...parsedAudience,
        since: sinceDate,
        until: untilDate,
        cached_at: new Date().toISOString(),
        cache_duration: config.cache.time
      };

      // Cache the result
      cacheService.set(cacheKey, result);
      logger.debug('Audience data cached', { preset, demographics: parsedAudience.demographics.length });
    } catch (error) {
      logger.error('Error warming audience data', error, { preset });
      throw error;
    }
  }

  /**
   * Get warming status
   * @returns {Object} Warming status
   */
  getStatus() {
    return {
      isWarming: this.isWarming,
      warmingPresets: this.warmingPresets
    };
  }
}

// Export singleton instance
module.exports = new CacheWarmingService();

