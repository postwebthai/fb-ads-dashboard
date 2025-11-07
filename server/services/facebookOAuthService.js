/**
 * Facebook OAuth Service
 * Handles Facebook OAuth authentication and token management
 */

const axios = require('axios');
const crypto = require('crypto');
const logger = require('../utils/logger');
const config = require('../config/config');

class FacebookOAuthService {
  constructor() {
    this.appId = process.env.FACEBOOK_APP_ID || '';
    this.appSecret = process.env.FACEBOOK_APP_SECRET || '';
    this.redirectUri = process.env.FACEBOOK_REDIRECT_URI || 'http://localhost:3000/api/facebook/callback';
    this.graphVersion = config.facebook.graphVersion || 'v22.0';
    this.baseUrl = `https://graph.facebook.com/${this.graphVersion}`;
    
    // Required permissions for Facebook Ads API
    this.requiredPermissions = [
      'ads_read',
      'ads_management',
      'business_management'
    ];
    
    // State tokens for OAuth flow (in production, use Redis or database)
    this.oauthStates = new Map(); // Map<state, { userId, expiresAt }>
  }

  /**
   * Generate OAuth authorization URL
   * @param {String} userId - User ID
   * @returns {Object} { url, state }
   */
  getAuthorizationUrl(userId) {
    if (!this.appId) {
      throw new Error('Facebook App ID not configured. Please set FACEBOOK_APP_ID in environment variables.');
    }
    
    if (!this.appSecret) {
      throw new Error('Facebook App Secret not configured. Please set FACEBOOK_APP_SECRET in environment variables.');
    }

    // Generate state token for CSRF protection
    const state = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + (10 * 60 * 1000); // 10 minutes

    // Store state with user ID
    this.oauthStates.set(state, { userId, expiresAt });

    // Build authorization URL
    const params = new URLSearchParams({
      client_id: this.appId,
      redirect_uri: this.redirectUri,
      state: state,
      scope: this.requiredPermissions.join(','),
      response_type: 'code',
      auth_type: 'rerequest' // Force re-authentication if needed
    });

    const url = `https://www.facebook.com/${this.graphVersion}/dialog/oauth?${params.toString()}`;

    logger.info('Facebook OAuth authorization URL generated', {
      userId,
      state: state.substring(0, 8) + '...'
    });

    return { url, state };
  }

  /**
   * Exchange authorization code for access token
   * @param {String} code - Authorization code
   * @param {String} state - State token
   * @returns {Object} { accessToken, expiresIn, tokenType, userId }
   */
  async exchangeCodeForToken(code, state) {
    // Verify state
    const stateData = this.oauthStates.get(state);
    if (!stateData) {
      throw new Error('Invalid state token');
    }

    // Check if state expired
    if (Date.now() > stateData.expiresAt) {
      this.oauthStates.delete(state);
      throw new Error('State token expired');
    }

    const userId = stateData.userId;

    // Clean up state
    this.oauthStates.delete(state);

    if (!this.appId || !this.appSecret) {
      throw new Error('Facebook App credentials not configured');
    }

    try {
      // Exchange code for short-lived access token
      const tokenUrl = `${this.baseUrl}/oauth/access_token`;
      const tokenResponse = await axios.get(tokenUrl, {
        params: {
          client_id: this.appId,
          client_secret: this.appSecret,
          redirect_uri: this.redirectUri,
          code: code
        }
      });

      const shortLivedToken = tokenResponse.data.access_token;
      const expiresIn = tokenResponse.data.expires_in || 3600; // Default 1 hour

      // Exchange short-lived token for long-lived token (60 days)
      const longLivedTokenUrl = `${this.baseUrl}/oauth/access_token`;
      const longLivedResponse = await axios.get(longLivedTokenUrl, {
        params: {
          grant_type: 'fb_exchange_token',
          client_id: this.appId,
          client_secret: this.appSecret,
          fb_exchange_token: shortLivedToken
        }
      });

      const accessToken = longLivedResponse.data.access_token;
      const longLivedExpiresIn = longLivedResponse.data.expires_in || 5184000; // 60 days in seconds
      const tokenExpiresAt = new Date(Date.now() + (longLivedExpiresIn * 1000));

      logger.info('Facebook OAuth token exchanged', {
        userId,
        expiresIn: longLivedExpiresIn
      });

      return {
        accessToken,
        expiresIn: longLivedExpiresIn,
        tokenExpiresAt,
        tokenType: 'bearer',
        userId: userId
      };
    } catch (error) {
      logger.error('Facebook OAuth token exchange failed', error, {
        userId,
        code: code ? code.substring(0, 10) + '...' : null
      });
      throw error;
    }
  }

  /**
   * Exchange short-lived access token for long-lived token
   * @param {String} shortLivedToken - Short-lived access token from popup
   * @returns {Object} { accessToken, expiresIn, tokenExpiresAt }
   */
  async exchangeShortLivedForLongLived(shortLivedToken) {
    if (!this.appId || !this.appSecret) {
      throw new Error('Facebook App credentials not configured');
    }

    try {
      // Exchange short-lived token for long-lived token (60 days)
      const longLivedTokenUrl = `${this.baseUrl}/oauth/access_token`;
      const longLivedResponse = await axios.get(longLivedTokenUrl, {
        params: {
          grant_type: 'fb_exchange_token',
          client_id: this.appId,
          client_secret: this.appSecret,
          fb_exchange_token: shortLivedToken
        }
      });

      const accessToken = longLivedResponse.data.access_token;
      const longLivedExpiresIn = longLivedResponse.data.expires_in || 5184000; // 60 days in seconds
      const tokenExpiresAt = new Date(Date.now() + (longLivedExpiresIn * 1000));

      logger.info('Facebook short-lived token exchanged for long-lived token', {
        expiresIn: longLivedExpiresIn
      });

      return {
        accessToken,
        expiresIn: longLivedExpiresIn,
        tokenExpiresAt
      };
    } catch (error) {
      logger.error('Error exchanging short-lived token for long-lived token', error);
      throw error;
    }
  }

  /**
   * Get user's Facebook Ad Accounts
   * @param {String} accessToken - Facebook access token
   * @returns {Array} Array of ad accounts
   */
  async getAdAccounts(accessToken) {
    try {
      // First, get user's business accounts
      const meUrl = `${this.baseUrl}/me`;
      const meResponse = await axios.get(meUrl, {
        params: {
          access_token: accessToken,
          fields: 'id,name'
        }
      });

      const userId = meResponse.data.id;

      // Get ad accounts
      const adAccountsUrl = `${this.baseUrl}/me/adaccounts`;
      const adAccountsResponse = await axios.get(adAccountsUrl, {
        params: {
          access_token: accessToken,
          fields: 'id,name,account_id,currency,timezone_name,account_status',
          limit: 100
        }
      });

      const adAccounts = (adAccountsResponse.data.data || []).map(account => ({
        id: account.id,
        name: account.name || `Ad Account ${account.account_id}`,
        account_id: account.account_id,
        currency: account.currency || 'USD',
        timezone: account.timezone_name || 'UTC',
        status: account.account_status || 1,
        permissions: [] // Will be populated later if needed
      }));

      logger.info('Facebook Ad Accounts fetched', {
        userId,
        count: adAccounts.length
      });

      return adAccounts;
    } catch (error) {
      logger.error('Error fetching Facebook Ad Accounts', error);
      throw error;
    }
  }

  /**
   * Verify access token and get token info
   * @param {String} accessToken - Facebook access token
   * @returns {Object} Token info
   */
  async verifyToken(accessToken) {
    try {
      const debugUrl = `${this.baseUrl}/debug_token`;
      const debugResponse = await axios.get(debugUrl, {
        params: {
          input_token: accessToken,
          access_token: `${this.appId}|${this.appSecret}`
        }
      });

      const tokenData = debugResponse.data.data;
      
      return {
        isValid: tokenData.is_valid || false,
        userId: tokenData.user_id || null,
        appId: tokenData.app_id || null,
        expiresAt: tokenData.expires_at ? new Date(tokenData.expires_at * 1000) : null,
        scopes: tokenData.scopes || []
      };
    } catch (error) {
      logger.error('Error verifying Facebook token', error);
      throw error;
    }
  }

  /**
   * Refresh access token if needed
   * @param {String} accessToken - Current access token
   * @returns {Object} { accessToken, expiresAt } or null if no refresh needed
   */
  async refreshTokenIfNeeded(accessToken) {
    try {
      const tokenInfo = await this.verifyToken(accessToken);
      
      // If token is still valid and expires in more than 7 days, no refresh needed
      if (tokenInfo.isValid && tokenInfo.expiresAt) {
        const daysUntilExpiry = (tokenInfo.expiresAt - new Date()) / (1000 * 60 * 60 * 24);
        if (daysUntilExpiry > 7) {
          return null; // No refresh needed
        }
      }

      // Token expired or expiring soon, try to refresh
      const refreshUrl = `${this.baseUrl}/oauth/access_token`;
      const refreshResponse = await axios.get(refreshUrl, {
        params: {
          grant_type: 'fb_exchange_token',
          client_id: this.appId,
          client_secret: this.appSecret,
          fb_exchange_token: accessToken
        }
      });

      const newAccessToken = refreshResponse.data.access_token;
      const expiresIn = refreshResponse.data.expires_in || 5184000;
      const tokenExpiresAt = new Date(Date.now() + (expiresIn * 1000));

      logger.info('Facebook token refreshed', {
        expiresIn
      });

      return {
        accessToken: newAccessToken,
        expiresAt: tokenExpiresAt
      };
    } catch (error) {
      logger.error('Error refreshing Facebook token', error);
      throw error;
    }
  }

  /**
   * Clean up expired OAuth states
   */
  cleanupExpiredStates() {
    const now = Date.now();
    let cleaned = 0;

    for (const [state, data] of this.oauthStates.entries()) {
      if (now > data.expiresAt) {
        this.oauthStates.delete(state);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug('Expired OAuth states cleaned up', { cleaned });
    }
  }
}

// Singleton instance
const facebookOAuthService = new FacebookOAuthService();

// Cleanup expired states every 5 minutes
setInterval(() => {
  facebookOAuthService.cleanupExpiredStates();
}, 5 * 60 * 1000);

module.exports = facebookOAuthService;

