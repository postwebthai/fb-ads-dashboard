/**
 * Audience API Routes
 * Handles all audience-related API endpoints
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { validateAudienceQuery, sanitizeQuery } = require('../middleware/validator');
const { requireAuth, optionalAuth } = require('../middleware/jwtAuth');
const userManager = require('../utils/userManager');

// Apply stricter rate limiting for data-heavy endpoints
const dataLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // limit each IP to 50 requests per windowMs
  message: {
    error: {
      message: 'Too many requests to audience endpoint, please try again later.',
      status: 429,
      retryAfter: '15 minutes'
    }
  },
  standardHeaders: true,
  legacyHeaders: false
});

router.use(dataLimiter);
router.use(sanitizeQuery);
const FacebookService = require('../services/facebookService');
const { parseAudienceRow } = require('../services/dataProcessingService');
const { processDetailedTargeting } = require('../services/targetingService');
const { computeRange } = require('../utils/dateUtils');
const config = require('../config/config');
const logger = require('../utils/logger');

// Use centralized cache service
const cacheService = require('../services/cacheService');

/**
 * GET /api/audience
 * Get Facebook Ads audience breakdown
 * Query params:
 *   - preset: Date preset (today, yesterday, last_7d, etc.)
 *   - since: Start date (YYYY-MM-DD)
 *   - until: End date (YYYY-MM-DD)
 *   - breakdown: Audience breakdown type (age, gender, age_gender, etc.)
 *   - noCache: Force refresh (true/false)
 * Requires: Authentication (JWT) - User must have Facebook connected
 */
router.get('/', optionalAuth, validateAudienceQuery, async (req, res) => {
  try {
    const preset = req.query.preset || 'last_7d';
    const since = req.query.since || '';
    const until = req.query.until || '';
    const breakdown = req.query.breakdown || 'age,gender,region,device,placement';
    const noCache = req.query.noCache === 'true';

    logger.info('GET /api/audience', {
      preset,
      since,
      until,
      breakdown,
      noCache,
      userId: req.user?.userId || 'anonymous'
    });

    // Get user's Facebook credentials
    let accessToken = config.facebook.accessToken;
    let adAccountId = config.facebook.adAccountId;
    let accountIdForCache = config.facebook.adAccountId;

    // If user is authenticated, use their Facebook credentials
    if (req.user && req.user.userId) {
      const user = userManager.getUser(req.user.userId);
      if (user && user.facebook && user.facebook.accessToken) {
        accessToken = user.facebook.accessToken;
        adAccountId = user.facebook.selectedAdAccountId || user.facebook.adAccounts?.[0]?.id || null;
        accountIdForCache = adAccountId || config.facebook.adAccountId;
        
        logger.info('Using user-specific Facebook credentials', {
          userId: req.user.userId,
          hasAccessToken: !!accessToken,
          hasAdAccountId: !!adAccountId
        });
      } else {
        // User is authenticated but doesn't have Facebook connected
        return res.status(400).json({
          error: {
            message: 'Facebook account not connected. Please connect your Facebook account first.',
            status: 400,
            hint: 'Call GET /api/facebook/auth to initiate Facebook OAuth'
          }
        });
      }
    } else {
      // No authentication - use default credentials (backward compatibility)
      logger.warn('No authentication - using default Facebook credentials', {
        hasAccessToken: !!accessToken,
        hasAdAccountId: !!adAccountId
      });
    }

    if (!accessToken || !adAccountId) {
      return res.status(400).json({
        error: {
          message: 'Facebook credentials not configured',
          status: 400,
          hint: req.user ? 'Please connect your Facebook account' : 'Please configure FACEBOOK_ACCESS_TOKEN and FACEBOOK_AD_ACCOUNT_ID or authenticate and connect Facebook'
        }
      });
    }

    // Compute date range
    const range = computeRange(preset, since, until);
    const sinceDate = range.sinceDate;
    const untilDate = range.untilDate;

    // Create cache key (include userId for user-specific cache)
    const cacheKey = cacheService.generateKey('fb_audience', {
      accountId: accountIdForCache,
      userId: req.user?.userId || 'default',
      preset,
      since: sinceDate,
      until: untilDate,
      breakdown
    });

    // Check cache if not forcing refresh
    if (!noCache) {
      const cached = cacheService.get(cacheKey);
      if (cached) {
        cacheService.updateAccessTime(cacheKey);
        logger.debug('Using cached data', { cacheKey });
        return res.json(cached);
      }
    }

    // Fetch audience data from Facebook API
    logger.info('Fetching audience data from Facebook API', {
      userId: req.user?.userId || 'anonymous'
    });

    // Create FacebookService instance with user-specific credentials
    const facebookService = FacebookService.createForUser(accessToken, adAccountId);
    const audience = await facebookService.fetchAudience(sinceDate, untilDate, breakdown);

    if (!audience) {
      return res.json({
        demographics: [],
        regions: [],
        devices: [],
        placements: [],
        since: sinceDate,
        until: untilDate,
        cached_at: new Date().toISOString()
      });
    }

    // Parse audience rows
    let parsedAudience = {
      demographics: [],
      regions: [],
      devices: [],
      placements: []
    };

    // Convert age_gender to demographics format (frontend expects demographics with age and gender)
    if (audience.age_gender && Array.isArray(audience.age_gender)) {
      parsedAudience.demographics = audience.age_gender
        .map(row => parseAudienceRow(row, 'age_gender'))
        .filter(Boolean);
    } else if (audience.age && Array.isArray(audience.age) && audience.gender && Array.isArray(audience.gender)) {
      // If no age_gender, combine age and gender
      const ageMap = {};
      audience.age.forEach(row => {
        const parsed = parseAudienceRow(row, 'demographics');
        ageMap[parsed.age] = parsed;
      });
      
      audience.gender.forEach(row => {
        const parsed = parseAudienceRow(row, 'demographics');
        // Try to match with age data
        Object.keys(ageMap).forEach(age => {
          parsedAudience.demographics.push({
            ...ageMap[age],
            gender: parsed.gender
          });
        });
      });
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

    // Save to cache
    cacheService.set(cacheKey, result);

    logger.success('Audience data processed successfully', {
      demographics: parsedAudience.demographics.length,
      regions: parsedAudience.regions.length,
      devices: parsedAudience.devices.length,
      placements: parsedAudience.placements.length
    });
    res.json(result);
  } catch (error) {
    logger.error('Error in /api/audience', error, {
      query: req.query,
      url: req.url
    });
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/audience/detailed-targeting
 * Get detailed targeting data (interests, behaviors, demographics, etc.)
 * Query params:
 *   - preset: Date preset (today, yesterday, last_7d, etc.)
 *   - since: Start date (YYYY-MM-DD)
 *   - until: End date (YYYY-MM-DD)
 *   - noCache: Force refresh (true/false)
 */
router.get('/detailed-targeting', validateAudienceQuery, async (req, res) => {
  try {
    const preset = req.query.preset || 'last_7d';
    const since = req.query.since || '';
    const until = req.query.until || '';
    const noCache = req.query.noCache === 'true';

    logger.info('GET /api/audience/detailed-targeting', {
      preset,
      since,
      until,
      noCache
    });

    // Compute date range
    const range = computeRange(preset, since, until);
    const sinceDate = range.sinceDate;
    const untilDate = range.untilDate;

    // Create cache key
    const cacheKey = cacheService.generateKey('fb_detailed_targeting', {
      accountId: config.facebook.adAccountId,
      preset,
      since: sinceDate,
      until: untilDate
    });

    // Check cache if not forcing refresh
    if (!noCache) {
      const cached = cacheService.get(cacheKey);
      if (cached) {
        cacheService.updateAccessTime(cacheKey);
        logger.debug('Using cached data', { cacheKey });
        return res.json(cached);
      }
    }

    // Fetch data needed for detailed targeting
    logger.info('Fetching data for detailed targeting');

    const timeRange = { since: sinceDate, until: untilDate };
    const insights = await facebookService.fetchInsights(timeRange);

    if (!insights || insights.length === 0) {
      return res.json({
        interests: [],
        behaviors: [],
        demographics: [],
        custom_audiences: [],
        lookalike_audiences: [],
        since: sinceDate,
        until: untilDate,
        cached_at: new Date().toISOString()
      });
    }

    // Map Ad ID to AdSet ID and collect unique AdSet IDs
    const adsetIds = [];
    const adToAdsetMap = {};
    insights.forEach(r => {
      if (r.adset_id && r.ad_id) {
        adToAdsetMap[r.ad_id] = r.adset_id;
        if (!adsetIds.includes(r.adset_id)) {
          adsetIds.push(r.adset_id);
        }
      }
    });

    // Fetch creatives, statuses, and targeting in parallel
    logger.info('Fetching creatives, statuses, and targeting in parallel', {
      adsCount: insights.length,
      adsetsCount: adsetIds.length
    });
    
    const adIds = insights.map(r => r.ad_id).filter(Boolean);
    
    const [creativeMap, statusMap, targetingMap] = await Promise.all([
      facebookService.fetchCreatives(adIds),
      facebookService.fetchAdStatuses(adIds),
      facebookService.fetchTargetingData(adsetIds)
    ]);

    logger.info('Fetched data for detailed targeting', {
      creativesCount: Object.keys(creativeMap).length,
      statusesCount: Object.keys(statusMap).length,
      targetingCount: Object.keys(targetingMap).length,
      adsetIdsCount: adsetIds.length
    });

    // Parse ads data
    const { parseAdRow } = require('../services/dataProcessingService');
    const ads = insights
      .map(r => {
        const adRow = parseAdRow(r, creativeMap[r.ad_id], statusMap[r.ad_id]);
        if (adRow && r.adset_id) {
          adRow.adset_id = r.adset_id;
        }
        return adRow;
      })
      .filter(Boolean);

    logger.info('Parsed ads data', {
      adsCount: ads.length,
      adsWithAdsetId: ads.filter(ad => ad.adset_id).length,
      adsWithTargeting: ads.filter(ad => ad.adset_id && targetingMap[ad.adset_id]).length
    });

    // Process detailed targeting
    const detailedTargeting = processDetailedTargeting(ads, targetingMap, insights);

    const result = {
      ...detailedTargeting,
      since: sinceDate,
      until: untilDate,
      cached_at: new Date().toISOString(),
      cache_duration: config.cache.time
    };

    // Save to cache
    cacheService.set(cacheKey, result);

    logger.success('Detailed targeting processed successfully', {
      interests: detailedTargeting.interests.length,
      behaviors: detailedTargeting.behaviors.length,
      demographics: detailedTargeting.demographics.length,
      customAudiences: detailedTargeting.custom_audiences.length,
      lookalikeAudiences: detailedTargeting.lookalike_audiences.length
    });
    res.json(result);
  } catch (error) {
    logger.error('Error in /api/audience/detailed-targeting', error, {
      query: req.query,
      url: req.url
    });
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

module.exports = router;

