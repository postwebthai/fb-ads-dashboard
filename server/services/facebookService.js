const axios = require('axios');
const config = require('../config/config');
const logger = require('../utils/logger');

class FacebookService {
  constructor(accessToken = null, adAccountId = null) {
    this.graphVersion = config.facebook.graphVersion;
    // Use provided accessToken and adAccountId, or fallback to config
    this.accessToken = accessToken || config.facebook.accessToken;
    this.adAccountId = adAccountId || config.facebook.adAccountId;
    this.baseUrl = `https://graph.facebook.com/${this.graphVersion}`;
    this.limit = config.cache.limit;
    this.maxRetries = 3; // Maximum number of retries
    this.retryDelay = 1000; // Initial retry delay in milliseconds
    this.requestTimeout = 30000; // Request timeout in milliseconds (30 seconds)
  }

  /**
   * Create a new instance with user-specific credentials
   * @param {String} accessToken - User's Facebook access token
   * @param {String} adAccountId - User's selected ad account ID
   * @returns {FacebookService} New instance
   */
  static createForUser(accessToken, adAccountId) {
    return new FacebookService(accessToken, adAccountId);
  }

  /**
   * Sleep for specified milliseconds
   * @param {Number} ms - Milliseconds to sleep
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Make a request to Facebook Graph API with retry logic and exponential backoff
   * @param {String} url - API URL
   * @param {Object} options - Request options
   * @param {Number} retryCount - Current retry count (internal use)
   * @returns {Promise} API response data
   */
  async makeRequest(url, options = {}, retryCount = 0) {
    const startTime = Date.now();
    let success = false;
    
    try {
      const response = await axios.get(url, {
        ...options,
        timeout: this.requestTimeout,
        params: {
          ...options.params,
          access_token: this.accessToken
        }
      });
      
      success = true;
      const responseTime = Date.now() - startTime;
      
      // Record metrics
      if (require.cache[require.resolve('../utils/metrics')]) {
        const metrics = require('../utils/metrics');
        metrics.recordFacebookAPICall(true, responseTime);
      }
      
      return response.data;
    } catch (error) {
      success = false;
      const responseTime = Date.now() - startTime;
      
      // Check if error is retryable
      const isRetryable = this.isRetryableError(error);
      
      // Retry logic with exponential backoff
      if (isRetryable && retryCount < this.maxRetries) {
        const delay = this.retryDelay * Math.pow(2, retryCount); // Exponential backoff
        logger.warn(`Facebook API request failed, retrying... (${retryCount + 1}/${this.maxRetries})`, {
          url,
          error: error.message,
          status: error.response?.status,
          delay: `${delay}ms`
        });
        
        await this.sleep(delay);
        return this.makeRequest(url, options, retryCount + 1);
      }
      
      // Record metrics
      if (require.cache[require.resolve('../utils/metrics')]) {
        const metrics = require('../utils/metrics');
        metrics.recordFacebookAPICall(false, responseTime);
      }
      
      logger.error('Facebook API Error', error, {
        url,
        status: error.response?.status,
        errorDetails: error.response?.data,
        retryCount
      });
      
      throw error;
    }
  }

  /**
   * Check if error is retryable
   * @param {Error} error - Error object
   * @returns {Boolean} True if error is retryable
   */
  isRetryableError(error) {
    // Retry on network errors, timeouts, and 5xx server errors
    if (!error.response) {
      // Network error or timeout
      return true;
    }
    
    const status = error.response.status;
    // Retry on 5xx server errors and 429 (rate limit)
    return status >= 500 || status === 429;
  }

  /**
   * Fetch insights from Facebook Graph API
   * @param {Object} timeRange - { since: 'YYYY-MM-DD', until: 'YYYY-MM-DD' }
   * @returns {Array} Array of insights data
   */
  async fetchInsights(timeRange) {
    const url = `${this.baseUrl}/act_${this.adAccountId}/insights`;
    
    const fields = [
      'ad_id', 'ad_name', 'campaign_name', 'adset_name', 'adset_id',
      'spend', 'impressions', 'clicks', 'reach', 'frequency',
      'ctr', 'cpc', 'cpm', 'cpp',
      'inline_link_clicks', 'inline_link_click_ctr',
      'cost_per_inline_link_click',
      'unique_clicks', 'unique_ctr', 'cost_per_unique_click',
      'inline_post_engagement', 'cost_per_inline_post_engagement',
      'video_thruplay_watched_actions', 'cost_per_thruplay',
      'video_play_actions', 'video_30_sec_watched_actions',
      'video_p25_watched_actions', 'video_p50_watched_actions',
      'video_p75_watched_actions', 'video_p95_watched_actions', 'video_p100_watched_actions',
      'video_avg_time_watched_actions',
      'video_15_sec_watched_actions',
      'actions', 'action_values', 'cost_per_action_type',
      'conversions', 'conversion_values', 'cost_per_conversion',
      'website_purchase_roas',
      'quality_ranking', 'engagement_rate_ranking', 'conversion_rate_ranking',
      'outbound_clicks', 'outbound_clicks_ctr', 'cost_per_outbound_click',
      'unique_outbound_clicks', 'unique_outbound_clicks_ctr', 'cost_per_unique_outbound_click'
    ].join(',');

    const params = {
      level: 'ad',
      limit: this.limit,
      fields: fields,
      time_range: JSON.stringify(timeRange)
    };

    try {
      logger.debug('Fetching insights from Facebook API', {
        url,
        params: {
          level: params.level,
          limit: params.limit,
          time_range: params.time_range
        }
      });
      
      const data = await this.makeRequest(url, { params });
      
      logger.debug('Facebook API response received', {
        hasData: !!data.data,
        dataLength: data.data?.length || 0,
        hasPaging: !!data.paging,
        hasError: !!data.error
      });
      
      if (data.error) {
        logger.error('Facebook API returned error', null, { error: data.error });
        throw new Error(`Facebook API Error: ${data.error.message} (Code: ${data.error.code})`);
      }
      
      if (!data.data) {
        logger.warn('No insights data from Facebook', { response: data });
        return [];
      }

      logger.info('Insights fetched successfully', {
        count: data.data.length
      });
      
      // Handle pagination if needed (optimized with parallel pagination)
      let allData = data.data || [];
      let nextUrl = data.paging?.next;
      const maxPages = 20; // Limit to prevent excessive requests
      let pageCount = 1;
      
      // Collect all pagination URLs first (up to maxPages)
      const paginationUrls = [];
      while (nextUrl && pageCount < maxPages) {
        paginationUrls.push(nextUrl);
        // We'll fetch the next URL to get the next page URL
        // But for now, we'll process sequentially to avoid rate limits
        try {
          const nextResponse = await axios.get(nextUrl, {
            timeout: this.requestTimeout,
            params: {
              access_token: this.accessToken
            }
          });
          const nextData = nextResponse.data;
          allData = allData.concat(nextData.data || []);
          nextUrl = nextData.paging?.next;
          pageCount++;
        } catch (error) {
          logger.error('Pagination error', error);
          break;
        }
      }

      return allData;
    } catch (error) {
      logger.error('Error fetching insights', error);
      throw error; // Re-throw to let the route handle it
    }
  }

  /**
   * Fetch ad statuses using batch requests (optimized with parallel batches)
   * @param {Array} adIds - Array of ad IDs
   * @returns {Object} Map of ad_id to status object
   */
  async fetchAdStatuses(adIds) {
    if (!adIds || adIds.length === 0) {
      return {};
    }

    const statusMap = {};
    const batchSize = 50; // Facebook API limit is 50 IDs per request
    const maxConcurrentBatches = 5; // Process up to 5 batches in parallel

    // Split into batches
    const batches = [];
    for (let i = 0; i < adIds.length; i += batchSize) {
      batches.push(adIds.slice(i, i + batchSize));
    }

    // Process batches in parallel (with concurrency limit)
    for (let i = 0; i < batches.length; i += maxConcurrentBatches) {
      const batchGroup = batches.slice(i, i + maxConcurrentBatches);
      
      const batchPromises = batchGroup.map(async (batch) => {
        const ids = batch.join(',');
        
        try {
          const url = `${this.baseUrl}/`;
          const params = {
            ids: ids,
            fields: 'id,status,effective_status'
          };

          const data = await this.makeRequest(url, { params });
          
          const batchResult = {};
          if (data) {
            batch.forEach(adId => {
              if (data[adId]) {
                batchResult[adId] = {
                  status: data[adId].status || 'UNKNOWN',
                  effective_status: data[adId].effective_status || 'UNKNOWN'
                };
              }
            });
          }
          
          return batchResult;
        } catch (error) {
          logger.error(`Error fetching statuses for batch`, error, { batchSize: batch.length });
          return {};
        }
      });

      const batchResults = await Promise.all(batchPromises);
      
      // Merge results
      batchResults.forEach(result => {
        Object.assign(statusMap, result);
      });
    }

    logger.success('Fetched ad statuses', { count: Object.keys(statusMap).length });
    return statusMap;
  }

  /**
   * Fetch creatives (post IDs) using batch requests (optimized with parallel batches)
   * @param {Array} adIds - Array of ad IDs
   * @returns {Object} Map of ad_id to creative object
   */
  async fetchCreatives(adIds) {
    if (!adIds || adIds.length === 0) {
      return {};
    }

    const creativeMap = {};
    const batchSize = 50; // Facebook API limit is 50 IDs per request
    const maxConcurrentBatches = 5; // Process up to 5 batches in parallel

    // Split into batches
    const batches = [];
    for (let i = 0; i < adIds.length; i += batchSize) {
      batches.push(adIds.slice(i, i + batchSize));
    }

    // Process batches in parallel (with concurrency limit)
    for (let i = 0; i < batches.length; i += maxConcurrentBatches) {
      const batchGroup = batches.slice(i, i + maxConcurrentBatches);
      
      const batchPromises = batchGroup.map(async (batch) => {
        const ids = batch.join(',');
        
        try {
          // First, fetch effective_object_story_id
          const url = `${this.baseUrl}/`;
          const params = {
            ids: ids,
            fields: 'id,effective_object_story_id'
          };

          const data = await this.makeRequest(url, { params });
          
          const batchResult = {};
          if (data) {
            batch.forEach(adId => {
              if (data[adId] && data[adId].effective_object_story_id) {
                batchResult[adId] = {
                  effective_object_story_id: data[adId].effective_object_story_id
                };
              }
            });
          }
          
          return batchResult;
        } catch (error) {
          logger.error(`Error fetching creatives for batch`, error, { batchSize: batch.length });
          return {};
        }
      });

      const batchResults = await Promise.all(batchPromises);
      
      // Merge results
      batchResults.forEach(result => {
        Object.assign(creativeMap, result);
      });
    }

    // Now fetch creative details (image_url, thumbnail_url) for ads that have effective_object_story_id
    const adIdsWithStoryId = Object.keys(creativeMap);
    if (adIdsWithStoryId.length > 0) {
      logger.info('Fetching creative details', { count: adIdsWithStoryId.length });
      
      for (let i = 0; i < adIdsWithStoryId.length; i += batchSize) {
        const batch = adIdsWithStoryId.slice(i, i + batchSize);
        
        // Fetch creative data for each ad
        await Promise.all(batch.map(async (adId) => {
          try {
            const creativeUrl = `${this.baseUrl}/${adId}`;
            const creativeParams = {
              fields: 'creative{image_url,thumbnail_url,object_story_spec{link_data{picture,image_hash},video_data{image_url}}}'
            };

            const creativeData = await this.makeRequest(creativeUrl, { params: creativeParams });
            
            if (creativeData && creativeData.creative) {
              const creative = creativeData.creative;
              
              // Try to get image_url or thumbnail_url
              let imageUrl = null;
              
              if (creative.image_url) {
                imageUrl = creative.image_url;
              } else if (creative.thumbnail_url) {
                imageUrl = creative.thumbnail_url;
              } else if (creative.object_story_spec) {
                const spec = creative.object_story_spec;
                
                // Try link_data
                if (spec.link_data) {
                  if (spec.link_data.picture) {
                    imageUrl = spec.link_data.picture;
                  } else if (spec.link_data.image_hash) {
                    imageUrl = `https://scontent.xx.fbcdn.net/v/t45.1600-4/${spec.link_data.image_hash}`;
                  }
                }
                
                // Try video_data
                if (!imageUrl && spec.video_data && spec.video_data.image_url) {
                  imageUrl = spec.video_data.image_url;
                }
              }
              
              if (imageUrl && creativeMap[adId]) {
                creativeMap[adId].image_url = imageUrl;
              }
            }
          } catch (error) {
            logger.debug(`Error fetching creative details for ad ${adId}`, error);
            // Continue with other ads even if one fails
          }
        }));
      }
    }

    logger.success('Fetched ad creatives', { 
      count: Object.keys(creativeMap).length,
      withImageUrl: Object.values(creativeMap).filter(c => c.image_url).length
    });
    return creativeMap;
  }

  /**
   * Fetch targeting data for adsets (optimized with parallel batches)
   * @param {Array} adsetIds - Array of adset IDs
   * @returns {Object} Map of adset_id to targeting object
   */
  async fetchTargetingData(adsetIds) {
    if (!adsetIds || adsetIds.length === 0) {
      logger.warn('fetchTargetingData: No adsetIds provided');
      return {};
    }

    const targetingMap = {};
    const batchSize = 50; // Facebook API limit is 50 IDs per request
    const maxConcurrentBatches = 5; // Process up to 5 batches in parallel

    logger.info('Fetching targeting data', {
      adsetIdsCount: adsetIds.length,
      batches: Math.ceil(adsetIds.length / batchSize)
    });

    // Split into batches
    const batches = [];
    for (let i = 0; i < adsetIds.length; i += batchSize) {
      batches.push(adsetIds.slice(i, i + batchSize));
    }

    // Process batches in parallel (with concurrency limit)
    for (let i = 0; i < batches.length; i += maxConcurrentBatches) {
      const batchGroup = batches.slice(i, i + maxConcurrentBatches);
      const batchIndex = i;
      
      const batchPromises = batchGroup.map(async (batch, groupIndex) => {
        const ids = batch.join(',');
        const currentBatchIndex = batchIndex + groupIndex;
        
        try {
          const url = `${this.baseUrl}/`;
          const params = {
            ids: ids,
            fields: 'id,targeting'
          };

          logger.debug(`Fetching targeting batch ${currentBatchIndex + 1}`, {
            batchSize: batch.length,
            adsetIds: batch.slice(0, 3) // Log first 3 IDs for debugging
          });

          const data = await this.makeRequest(url, { params });
          
          const batchResult = {};
          let batchTargetingCount = 0;
          
          if (data) {
            batch.forEach(adsetId => {
              if (data[adsetId]) {
                if (data[adsetId].targeting) {
                  batchResult[adsetId] = data[adsetId].targeting;
                  batchTargetingCount++;
                  
                  // Log targeting structure for first adset
                  if (batchTargetingCount === 1 && currentBatchIndex === 0) {
                    logger.debug('Sample targeting data structure', {
                      adsetId,
                      hasInterests: !!(data[adsetId].targeting.interests),
                      hasFlexibleSpec: !!(data[adsetId].targeting.flexible_spec),
                      hasCustomAudiences: !!(data[adsetId].targeting.custom_audiences),
                      targetingKeys: Object.keys(data[adsetId].targeting)
                    });
                  }
                } else {
                  logger.debug(`No targeting data for adset ${adsetId}`, {
                    availableFields: Object.keys(data[adsetId])
                  });
                }
              } else {
                logger.debug(`No data returned for adset ${adsetId}`);
              }
            });
            
            logger.debug(`Batch ${currentBatchIndex + 1} completed`, {
              targetingCount: batchTargetingCount
            });
          } else {
            logger.warn(`No data returned for batch ${currentBatchIndex + 1}`);
          }
          
          return batchResult;
        } catch (error) {
          logger.error(`Error fetching targeting for batch`, error, {
            batchSize: batch.length,
            errorMessage: error.message,
            errorResponse: error.response?.data
          });
          return {};
        }
      });

      const batchResults = await Promise.all(batchPromises);
      
      // Merge results
      batchResults.forEach(result => {
        Object.assign(targetingMap, result);
      });
    }

    logger.success('Fetched targeting data', { 
      count: Object.keys(targetingMap).length,
      totalRequested: adsetIds.length,
      successRate: `${((Object.keys(targetingMap).length / adsetIds.length) * 100).toFixed(1)}%`
    });
    return targetingMap;
  }

  /**
   * Fetch audience insights (demographics, regions, devices, placements)
   * @param {String} sinceDate - Start date (YYYY-MM-DD)
   * @param {String} untilDate - End date (YYYY-MM-DD)
   * @param {String} breakdown - Breakdown types (age,gender,region,device,placement)
   * @returns {Object} Audience data object
   */
  async fetchAudience(sinceDate, untilDate, breakdown = 'age,gender') {
    try {
      const timeRange = {
        since: sinceDate,
        until: untilDate
      };

      const results = {
        age: [],
        gender: [],
        age_gender: [],
        regions: [],
        devices: [],
        placements: []
      };

      // Common fields for all audience breakdowns
      const fields = [
        'spend', 'impressions', 'clicks', 'reach', 'frequency', 'ctr', 'cpc', 'cpm', 'cpp',
        'inline_link_clicks', 'inline_link_click_ctr', 'cost_per_inline_link_click',
        'unique_clicks', 'unique_ctr', 'cost_per_unique_click',
        'outbound_clicks', 'outbound_clicks_ctr', 'cost_per_outbound_click',
        'inline_post_engagement', 'cost_per_inline_post_engagement',
        'actions', 'action_values', 'cost_per_action_type',
        'conversions', 'conversion_values', 'cost_per_conversion'
      ].join(',');

      // Parse breakdown parameter
      const breakdowns = breakdown.split(',').map(b => b.trim());

      // Build parallel requests array for all breakdowns
      const requests = [];

      // Fetch Age breakdown
      if (breakdowns.includes('age')) {
        requests.push({
          key: 'age',
          url: `${this.baseUrl}/act_${this.adAccountId}/insights`,
          params: {
            level: 'account',
            limit: 100,
            fields: fields,
            breakdowns: 'age',
            time_range: JSON.stringify(timeRange)
          }
        });
      }

      // Fetch Gender breakdown
      if (breakdowns.includes('gender')) {
        requests.push({
          key: 'gender',
          url: `${this.baseUrl}/act_${this.adAccountId}/insights`,
          params: {
            level: 'account',
            limit: 100,
            fields: fields,
            breakdowns: 'gender',
            time_range: JSON.stringify(timeRange)
          }
        });
      }

      // Fetch Age + Gender combined breakdown
      if (breakdowns.includes('age') && breakdowns.includes('gender')) {
        requests.push({
          key: 'age_gender',
          url: `${this.baseUrl}/act_${this.adAccountId}/insights`,
          params: {
            level: 'account',
            limit: 100,
            fields: fields,
            breakdowns: 'age,gender',
            time_range: JSON.stringify(timeRange)
          }
        });
      }

      // Fetch Regions breakdown
      if (breakdowns.includes('region')) {
        requests.push({
          key: 'regions',
          url: `${this.baseUrl}/act_${this.adAccountId}/insights`,
          params: {
            level: 'account',
            limit: 100,
            fields: fields,
            breakdowns: 'region',
            time_range: JSON.stringify(timeRange)
          }
        });
      }

      // Fetch Devices breakdown
      if (breakdowns.includes('device')) {
        requests.push({
          key: 'devices',
          url: `${this.baseUrl}/act_${this.adAccountId}/insights`,
          params: {
            level: 'account',
            limit: 100,
            fields: fields,
            breakdowns: 'device_platform',
            time_range: JSON.stringify(timeRange)
          }
        });
      }

      // Fetch Placements breakdown
      if (breakdowns.includes('placement')) {
        requests.push({
          key: 'placements',
          url: `${this.baseUrl}/act_${this.adAccountId}/insights`,
          params: {
            level: 'account',
            limit: 100,
            fields: fields,
            breakdowns: 'publisher_platform,platform_position',
            time_range: JSON.stringify(timeRange)
          }
        });
      }

      // Execute all requests in parallel
      if (requests.length > 0) {
        logger.info(`Fetching ${requests.length} audience breakdowns in parallel`);
        
        const requestPromises = requests.map(async (req) => {
          try {
            const data = await this.makeRequest(req.url, { params: req.params });
            return { key: req.key, data: data.data || [], success: true };
          } catch (error) {
            logger.error(`Error fetching ${req.key} breakdown`, error);
            return { key: req.key, data: [], success: false };
          }
        });

        const responses = await Promise.all(requestPromises);

        // Map responses to results
        responses.forEach(response => {
          if (response.success) {
            results[response.key] = response.data;
            logger.success(`${response.key} breakdown fetched`, { count: response.data.length });
          }
        });
      }

      return results;
    } catch (error) {
      logger.error('Error fetching audience', error);
      return {
        age: [],
        gender: [],
        age_gender: [],
        regions: [],
        devices: [],
        placements: []
      };
    }
  }
}

module.exports = new FacebookService();

