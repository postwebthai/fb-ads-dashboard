/**
 * Facebook OAuth API Routes
 * Handles Facebook OAuth authentication and connection management
 */

const express = require('express');
const router = express.Router();
const facebookOAuthService = require('../services/facebookOAuthService');
const userManager = require('../utils/userManager');
const { requireAuth } = require('../middleware/jwtAuth');
const logger = require('../utils/logger');

/**
 * GET /api/facebook/app-id
 * Get Facebook App ID for popup login
 * Requires: Authentication (JWT)
 */
router.get('/app-id', requireAuth, (req, res) => {
  try {
    const appId = process.env.FACEBOOK_APP_ID || '';
    
    if (!appId) {
      return res.status(400).json({
        error: {
          message: 'Facebook App ID not configured. Please set FACEBOOK_APP_ID in environment variables.',
          status: 400
        }
      });
    }
    
    res.json({
      status: 'success',
      appId: appId
    });
  } catch (error) {
    logger.error('Error getting Facebook App ID', error);
    res.status(500).json({
      error: {
        message: error.message || 'Failed to get Facebook App ID',
        status: 500
      }
    });
  }
});

/**
 * POST /api/facebook/connect
 * Connect Facebook using access token from popup
 * Requires: Authentication (JWT)
 * Body: { accessToken }
 */
router.post('/connect', requireAuth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { accessToken } = req.body;
    
    if (!accessToken) {
      return res.status(400).json({
        error: {
          message: 'Access token is required',
          status: 400
        }
      });
    }
    
    // Exchange short-lived token for long-lived token
    const tokenData = await facebookOAuthService.exchangeShortLivedForLongLived(accessToken);
    
    // Get user's ad accounts
    const adAccounts = await facebookOAuthService.getAdAccounts(tokenData.accessToken);
    
    // Update user's Facebook credentials
    const updatedUser = userManager.updateUser(userId, {
      facebook: {
        accessToken: tokenData.accessToken,
        tokenExpiresAt: tokenData.tokenExpiresAt,
        adAccounts: adAccounts,
        selectedAdAccountId: adAccounts.length > 0 ? adAccounts[0].id : null,
        connectedAt: new Date(),
        lastRefreshed: new Date()
      }
    });
    
    if (!updatedUser) {
      throw new Error('User not found');
    }
    
    logger.info('Facebook connected via popup', {
      userId,
      adAccountsCount: adAccounts.length
    });
    
    res.json({
      status: 'success',
      message: 'Facebook connected successfully',
      adAccounts: adAccounts,
      selectedAdAccountId: adAccounts.length > 0 ? adAccounts[0].id : null
    });
  } catch (error) {
    logger.error('Error connecting Facebook via popup', error);
    res.status(500).json({
      error: {
        message: error.message || 'Failed to connect Facebook',
        status: 500
      }
    });
  }
});

/**
 * GET /api/facebook/auth
 * Initiate Facebook OAuth flow (legacy redirect method)
 * Requires: Authentication (JWT)
 */
router.get('/auth', requireAuth, (req, res) => {
  try {
    const userId = req.user.userId;
    
    const { url, state } = facebookOAuthService.getAuthorizationUrl(userId);
    
    logger.info('Facebook OAuth initiated', {
      userId,
      state: state.substring(0, 8) + '...'
    });
    
    res.json({
      status: 'success',
      message: 'Facebook OAuth URL generated',
      url,
      state
    });
  } catch (error) {
    logger.error('Error initiating Facebook OAuth', error);
    res.status(500).json({
      error: {
        message: error.message || 'Failed to initiate Facebook OAuth',
        status: 500
      }
    });
  }
});

/**
 * GET /api/facebook/callback
 * Handle Facebook OAuth callback
 * Query params: code, state
 */
router.get('/callback', async (req, res) => {
  try {
    const { code, state, error, error_reason, error_description } = req.query;
    
    if (error) {
      logger.warn('Facebook OAuth error', {
        error,
        error_reason,
        error_description
      });
      
      // Redirect to frontend with error
      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
      return res.redirect(`${frontendUrl}/index.html?facebook_error=${encodeURIComponent(error_description || error)}`);
    }
    
    if (!code || !state) {
      return res.status(400).json({
        error: {
          message: 'Missing code or state parameter',
          status: 400
        }
      });
    }
    
    // Exchange code for token
    const tokenData = await facebookOAuthService.exchangeCodeForToken(code, state);
    const userId = tokenData.userId;
    
    if (!userId) {
      return res.status(400).json({
        error: {
          message: 'User ID not found in OAuth state',
          status: 400
        }
      });
    }
    
    // Get user's ad accounts
    const adAccounts = await facebookOAuthService.getAdAccounts(tokenData.accessToken);
    
    // Update user's Facebook credentials
    const updatedUser = userManager.updateUser(userId, {
      facebook: {
        accessToken: tokenData.accessToken,
        tokenExpiresAt: tokenData.tokenExpiresAt,
        adAccounts: adAccounts,
        selectedAdAccountId: adAccounts.length > 0 ? adAccounts[0].id : null,
        connectedAt: new Date(),
        lastRefreshed: new Date()
      }
    });
    
    if (!updatedUser) {
      throw new Error('User not found');
    }
    
    logger.info('Facebook OAuth completed', {
      userId,
      adAccountsCount: adAccounts.length
    });
    
    // Redirect to frontend with success
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    return res.redirect(`${frontendUrl}/index.html?facebook_connected=true&ad_accounts=${adAccounts.length}`);
  } catch (error) {
    logger.error('Error in Facebook OAuth callback', error);
    
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    return res.redirect(`${frontendUrl}/index.html?facebook_error=${encodeURIComponent(error.message || 'OAuth failed')}`);
  }
});

/**
 * GET /api/facebook/status
 * Get user's Facebook connection status
 * Requires: Authentication (JWT)
 */
router.get('/status', requireAuth, (req, res) => {
  try {
    const userId = req.user.userId;
    const user = userManager.getUser(userId);
    
    if (!user) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    const facebookData = user.facebook || {};
    const isConnected = !!facebookData.accessToken;
    
    res.json({
      status: 'success',
      connected: isConnected,
      facebook: {
        connected: isConnected,
        connectedAt: facebookData.connectedAt,
        lastRefreshed: facebookData.lastRefreshed,
        tokenExpiresAt: facebookData.tokenExpiresAt,
        adAccounts: facebookData.adAccounts || [],
        selectedAdAccountId: facebookData.selectedAdAccountId,
        hasToken: !!facebookData.accessToken
      }
    });
  } catch (error) {
    logger.error('Error getting Facebook status', error);
    res.status(500).json({
      error: {
        message: error.message || 'Failed to get Facebook status',
        status: 500
      }
    });
  }
});

/**
 * GET /api/facebook/ad-accounts
 * Get user's Facebook Ad Accounts
 * Requires: Authentication (JWT)
 */
router.get('/ad-accounts', requireAuth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = userManager.getUser(userId);
    
    if (!user) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    const facebookData = user.facebook || {};
    
    if (!facebookData.accessToken) {
      return res.status(400).json({
        error: {
          message: 'Facebook not connected. Please connect your Facebook account first.',
          status: 400
        }
      });
    }
    
    // Refresh token if needed
    const refreshResult = await facebookOAuthService.refreshTokenIfNeeded(facebookData.accessToken);
    let accessToken = facebookData.accessToken;
    
    if (refreshResult) {
      accessToken = refreshResult.accessToken;
      userManager.updateUser(userId, {
        facebook: {
          ...facebookData,
          accessToken: refreshResult.accessToken,
          tokenExpiresAt: refreshResult.expiresAt,
          lastRefreshed: new Date()
        }
      });
    }
    
    // Get ad accounts
    const adAccounts = await facebookOAuthService.getAdAccounts(accessToken);
    
    // Update user's ad accounts
    userManager.updateUser(userId, {
      facebook: {
        ...facebookData,
        adAccounts: adAccounts,
        lastRefreshed: new Date()
      }
    });
    
    res.json({
      status: 'success',
      message: 'Ad accounts retrieved',
      adAccounts
    });
  } catch (error) {
    logger.error('Error fetching ad accounts', error);
    res.status(500).json({
      error: {
        message: error.message || 'Failed to fetch ad accounts',
        status: 500
      }
    });
  }
});

/**
 * POST /api/facebook/select-ad-account
 * Select an Ad Account for the user
 * Requires: Authentication (JWT)
 * Body: { adAccountId }
 */
router.post('/select-ad-account', requireAuth, (req, res) => {
  try {
    const userId = req.user.userId;
    const { adAccountId } = req.body;
    
    if (!adAccountId) {
      return res.status(400).json({
        error: {
          message: 'Ad Account ID is required',
          status: 400
        }
      });
    }
    
    const user = userManager.getUser(userId);
    if (!user) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    const facebookData = user.facebook || {};
    const adAccounts = facebookData.adAccounts || [];
    
    // Verify ad account exists in user's ad accounts
    const adAccount = adAccounts.find(acc => acc.id === adAccountId || acc.account_id === adAccountId);
    if (!adAccount) {
      return res.status(403).json({
        error: {
          message: 'Ad Account not found or not accessible',
          status: 403
        }
      });
    }
    
    // Update selected ad account
    const updatedUser = userManager.updateUser(userId, {
      facebook: {
        ...facebookData,
        selectedAdAccountId: adAccount.id
      }
    });
    
    logger.info('Ad Account selected', {
      userId,
      adAccountId: adAccount.id
    });
    
    res.json({
      status: 'success',
      message: 'Ad Account selected',
      selectedAdAccount: adAccount
    });
  } catch (error) {
    logger.error('Error selecting ad account', error);
    res.status(500).json({
      error: {
        message: error.message || 'Failed to select ad account',
        status: 500
      }
    });
  }
});

/**
 * POST /api/facebook/disconnect
 * Disconnect Facebook account
 * Requires: Authentication (JWT)
 */
router.post('/disconnect', requireAuth, (req, res) => {
  try {
    const userId = req.user.userId;
    const user = userManager.getUser(userId);
    
    if (!user) {
      return res.status(404).json({
        error: {
          message: 'User not found',
          status: 404
        }
      });
    }
    
    // Clear Facebook credentials
    userManager.updateUser(userId, {
      facebook: {
        accessToken: null,
        tokenExpiresAt: null,
        adAccounts: [],
        selectedAdAccountId: null,
        connectedAt: null,
        lastRefreshed: null
      }
    });
    
    logger.info('Facebook disconnected', { userId });
    
    res.json({
      status: 'success',
      message: 'Facebook account disconnected'
    });
  } catch (error) {
    logger.error('Error disconnecting Facebook', error);
    res.status(500).json({
      error: {
        message: error.message || 'Failed to disconnect Facebook',
        status: 500
      }
    });
  }
});

module.exports = router;

