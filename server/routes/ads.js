/**
 * Ads API Routes
 * Handles all ads-related API endpoints
 */

const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { validateAdsQuery, sanitizeQuery } = require('../middleware/validator');
const { requireAuth, optionalAuth } = require('../middleware/jwtAuth');
const userManager = require('../utils/userManager');

// Apply stricter rate limiting for data-heavy endpoints
const dataLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // limit each IP to 50 requests per windowMs
  message: {
    error: {
      message: 'Too many requests to ads endpoint, please try again later.',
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
const { parseAdRow, sumTotals } = require('../services/dataProcessingService');
const { computeRange } = require('../utils/dateUtils');
const config = require('../config/config');
const logger = require('../utils/logger');

// Use centralized cache service
const cacheService = require('../services/cacheService');

/**
 * GET /api/ads
 * Get Facebook Ads report
 * Query params:
 *   - preset: Date preset (today, yesterday, last_7d, etc.)
 *   - since: Start date (YYYY-MM-DD)
 *   - until: End date (YYYY-MM-DD)
 *   - noCache: Force refresh (true/false)
 * Requires: Authentication (JWT) - User must have Facebook connected
 */
router.get('/', optionalAuth, validateAdsQuery, async (req, res) => {
  try {
    const preset = req.query.preset || 'last_7d';
    const since = req.query.since || '';
    const until = req.query.until || '';
    const noCache = req.query.noCache === 'true';

    logger.info('GET /api/ads', {
      preset,
      since,
      until,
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
    const cacheKey = cacheService.generateKey('fb_ads', {
      accountId: accountIdForCache,
      userId: req.user?.userId || 'default',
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

    // Fetch data from Facebook API
    logger.info('Fetching data from Facebook API', {
      dateRange: { since: sinceDate, until: untilDate },
      hasAccessToken: !!accessToken,
      hasAdAccountId: !!adAccountId,
      userId: req.user?.userId || 'anonymous'
    });

    // Create FacebookService instance with user-specific credentials
    const facebookService = FacebookService.createForUser(accessToken, adAccountId);
    const timeRange = { since: sinceDate, until: untilDate };
    
    try {
      const insights = await facebookService.fetchInsights(timeRange);
      
      logger.info('Insights received', {
        count: insights ? insights.length : 0
      });
      
      if (!insights || insights.length === 0) {
        logger.warn('No insights data returned from Facebook API', {
          possibleReasons: [
            'No ads in the specified date range',
            'Access Token does not have permission',
            'Ad Account ID is incorrect',
            'Date range is in the future or invalid'
          ]
        });
        return res.json({
          ads: [],
          total: {},
          since: sinceDate,
          until: untilDate,
          cached_at: new Date().toISOString(),
          error: 'No data found for the specified date range',
          suggestions: [
            'Try a different date range (e.g., last_30d)',
            'Check if you have ads in this date range in Ads Manager',
            'Verify your Access Token has ads_read permission',
            'Verify your Ad Account ID is correct'
          ]
        });
      }

    const adIds = insights.map(r => r.ad_id).filter(Boolean);

    // Map Ad ID to AdSet ID
    const adToAdsetMap = {};
    const adsetIds = [];
    insights.forEach(r => {
      if (r.adset_id && r.ad_id) {
        adToAdsetMap[r.ad_id] = r.adset_id;
        if (!adsetIds.includes(r.adset_id)) {
          adsetIds.push(r.adset_id);
        }
      }
    });

    // Fetch creatives, statuses, and targeting in parallel
    logger.info('Fetching creatives and statuses in parallel', {
      adsCount: adIds.length
    });
    
    const [creativeMap, statusMap] = await Promise.all([
      facebookService.fetchCreatives(adIds),
      facebookService.fetchAdStatuses(adIds)
    ]);

    // Parse ads data
    const ads = insights
      .map(r => {
        const adRow = parseAdRow(r, creativeMap[r.ad_id], statusMap[r.ad_id]);
        if (adRow && r.adset_id) {
          adRow.adset_id = r.adset_id;
        }
        return adRow;
      })
      .filter(Boolean);

    // Calculate totals
    const total = sumTotals(ads);

    const result = {
      ads: ads,
      total: total,
      since: sinceDate,
      until: untilDate,
      cached_at: new Date().toISOString(),
      cache_duration: config.cache.time
    };

    // Save to cache
    cacheService.set(cacheKey, result);

      logger.success('Ads processed successfully', {
        adsCount: ads.length,
        totalSpend: total.spend,
        totalImpressions: total.impressions
      });
      res.json(result);
    } catch (apiError) {
      logger.error('Facebook API Error', apiError);
      throw apiError; // Re-throw to be caught by outer catch
    }
  } catch (error) {
    logger.error('Error in /api/ads', error, {
      query: req.query,
      url: req.url
    });
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500,
        details: error.response?.data || null
      }
    });
  }
});

module.exports = router;

