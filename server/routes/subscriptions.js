/**
 * Subscription Management API Routes
 * Handles subscription creation, management, billing, and usage tracking
 */

const express = require('express');
const router = express.Router();
const subscriptionManager = require('../utils/subscriptionManager');
const { requireAuth, requireAdmin } = require('../middleware/jwtAuth');
const { requireAPIKey } = require('../middleware/apiKeyAuth');
const logger = require('../utils/logger');

/**
 * GET /api/subscriptions/plans
 * List all subscription plans
 */
router.get('/plans', (req, res) => {
  try {
    const plans = subscriptionManager.listPlans();
    
    logger.info('Subscription plans listed via API');
    
    res.json({
      status: 'success',
      message: 'Subscription plans retrieved',
      plans
    });
  } catch (error) {
    logger.error('Error listing subscription plans', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/subscriptions/plans/:planId
 * Get subscription plan details
 */
router.get('/plans/:planId', (req, res) => {
  try {
    const { planId } = req.params;
    
    const plan = subscriptionManager.getPlan(planId);
    
    if (!plan) {
      return res.status(404).json({
        error: {
          message: 'Subscription plan not found',
          status: 404
        }
      });
    }
    
    res.json({
      status: 'success',
      message: 'Subscription plan retrieved',
      plan
    });
  } catch (error) {
    logger.error('Error getting subscription plan', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/subscriptions
 * Create a new subscription (requires authentication)
 * Body: { planId, startDate, endDate, paymentMethod, metadata }
 */
router.post('/', requireAuth, (req, res) => {
  try {
    const { planId, startDate, endDate, paymentMethod, metadata } = req.body;
    const userId = req.user.userId;
    
    if (!planId) {
      return res.status(400).json({
        error: {
          message: 'Plan ID is required',
          status: 400
        }
      });
    }

    const options = {};
    if (startDate) options.startDate = new Date(startDate);
    if (endDate) options.endDate = new Date(endDate);
    if (paymentMethod) options.paymentMethod = paymentMethod;
    if (metadata) options.metadata = metadata;

    const subscription = subscriptionManager.createSubscription(userId, planId, options);
    
    logger.info('Subscription created via API', {
      subscriptionId: subscription.subscriptionId,
      userId,
      planId
    });
    
    res.status(201).json({
      status: 'success',
      message: 'Subscription created successfully',
      subscription
    });
  } catch (error) {
    logger.error('Error creating subscription', error);
    
    if (error.message === 'User already has an active subscription') {
      return res.status(409).json({
        error: {
          message: error.message,
          status: 409
        }
      });
    }
    
    res.status(400).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 400
      }
    });
  }
});

/**
 * GET /api/subscriptions/me
 * Get current user's active subscription (requires authentication)
 */
router.get('/me', requireAuth, (req, res) => {
  try {
    const userId = req.user.userId;
    
    const subscription = subscriptionManager.getActiveSubscription(userId);
    
    if (!subscription) {
      return res.status(404).json({
        error: {
          message: 'No active subscription found',
          status: 404
        }
      });
    }
    
    res.json({
      status: 'success',
      message: 'Active subscription retrieved',
      subscription
    });
  } catch (error) {
    logger.error('Error getting active subscription', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/subscriptions/me/all
 * Get all subscriptions for current user (requires authentication)
 */
router.get('/me/all', requireAuth, (req, res) => {
  try {
    const userId = req.user.userId;
    
    const subscriptions = subscriptionManager.getUserSubscriptions(userId);
    
    res.json({
      status: 'success',
      message: 'User subscriptions retrieved',
      count: subscriptions.length,
      subscriptions
    });
  } catch (error) {
    logger.error('Error getting user subscriptions', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/subscriptions/usage
 * Check usage limits for current user (requires authentication)
 */
router.get('/usage', requireAuth, (req, res) => {
  try {
    const userId = req.user.userId;
    const { type } = req.query; // daily or monthly
    
    const usageStatus = subscriptionManager.checkUsageLimits(userId, type || 'daily');
    
    res.json({
      status: 'success',
      message: 'Usage limits checked',
      usage: usageStatus
    });
  } catch (error) {
    logger.error('Error checking usage limits', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/subscriptions/usage/record
 * Record usage for current user (requires authentication)
 * Body: { count }
 */
router.post('/usage/record', requireAuth, (req, res) => {
  try {
    const userId = req.user.userId;
    const { count } = req.body;
    
    const usageStatus = subscriptionManager.recordUsage(userId, count || 1);
    
    res.json({
      status: 'success',
      message: 'Usage recorded',
      usage: usageStatus
    });
  } catch (error) {
    logger.error('Error recording usage', error);
    
    if (error.message === 'No active subscription') {
      return res.status(404).json({
        error: {
          message: error.message,
          status: 404
        }
      });
    }
    
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/subscriptions/:subscriptionId/cancel
 * Cancel subscription (requires authentication)
 * Body: { immediate }
 */
router.post('/:subscriptionId/cancel', requireAuth, (req, res) => {
  try {
    const { subscriptionId } = req.params;
    const { immediate } = req.body;
    const userId = req.user.userId;
    
    const subscription = subscriptionManager.getSubscription(subscriptionId);
    
    if (!subscription) {
      return res.status(404).json({
        error: {
          message: 'Subscription not found',
          status: 404
        }
      });
    }
    
    // Check if user owns this subscription
    if (subscription.userId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Access denied',
          status: 403
        }
      });
    }
    
    const cancelledSubscription = subscriptionManager.cancelSubscription(
      subscriptionId,
      immediate || false
    );
    
    logger.info('Subscription cancelled via API', {
      subscriptionId,
      userId,
      immediate
    });
    
    res.json({
      status: 'success',
      message: 'Subscription cancelled',
      subscription: cancelledSubscription
    });
  } catch (error) {
    logger.error('Error cancelling subscription', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * POST /api/subscriptions/:subscriptionId/renew
 * Renew subscription (requires authentication)
 */
router.post('/:subscriptionId/renew', requireAuth, (req, res) => {
  try {
    const { subscriptionId } = req.params;
    const userId = req.user.userId;
    
    const subscription = subscriptionManager.getSubscription(subscriptionId);
    
    if (!subscription) {
      return res.status(404).json({
        error: {
          message: 'Subscription not found',
          status: 404
        }
      });
    }
    
    // Check if user owns this subscription
    if (subscription.userId !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Access denied',
          status: 403
        }
      });
    }
    
    const renewedSubscription = subscriptionManager.renewSubscription(subscriptionId);
    
    logger.info('Subscription renewed via API', {
      subscriptionId,
      userId
    });
    
    res.json({
      status: 'success',
      message: 'Subscription renewed',
      subscription: renewedSubscription
    });
  } catch (error) {
    logger.error('Error renewing subscription', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * PUT /api/subscriptions/:subscriptionId/payment
 * Update payment status (requires admin or API key)
 * Body: { paymentStatus }
 */
router.put('/:subscriptionId/payment', requireAPIKey, (req, res) => {
  try {
    const { subscriptionId } = req.params;
    const { paymentStatus } = req.body;
    
    // Check if user is admin (if authenticated via JWT)
    if (req.user && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Admin access required',
          status: 403
        }
      });
    }
    
    if (!paymentStatus) {
      return res.status(400).json({
        error: {
          message: 'Payment status is required',
          status: 400
        }
      });
    }
    
    const subscription = subscriptionManager.updatePaymentStatus(subscriptionId, paymentStatus);
    
    if (!subscription) {
      return res.status(404).json({
        error: {
          message: 'Subscription not found',
          status: 404
        }
      });
    }
    
    logger.info('Payment status updated via API', {
      subscriptionId,
      paymentStatus
    });
    
    res.json({
      status: 'success',
      message: 'Payment status updated',
      subscription
    });
  } catch (error) {
    logger.error('Error updating payment status', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/subscriptions
 * List all subscriptions (requires admin or API key)
 */
router.get('/', requireAPIKey, (req, res) => {
  try {
    // Check if user is admin (if authenticated via JWT)
    if (req.user && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Admin access required',
          status: 403
        }
      });
    }

    const subscriptions = [];
    for (const subscription of subscriptionManager.subscriptions.values()) {
      subscriptions.push(subscription);
    }
    
    logger.info('Subscriptions listed via API');
    
    res.json({
      status: 'success',
      message: 'Subscriptions retrieved',
      count: subscriptions.length,
      subscriptions
    });
  } catch (error) {
    logger.error('Error listing subscriptions', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/subscriptions/stats
 * Get subscription statistics (requires admin or API key)
 */
router.get('/stats', requireAPIKey, (req, res) => {
  try {
    // Check if user is admin (if authenticated via JWT)
    if (req.user && req.user.role !== 'admin') {
      return res.status(403).json({
        error: {
          message: 'Admin access required',
          status: 403
        }
      });
    }

    const stats = subscriptionManager.getStats();
    
    logger.info('Subscription stats retrieved via API');
    
    res.json({
      status: 'success',
      message: 'Subscription statistics',
      stats
    });
  } catch (error) {
    logger.error('Error getting subscription stats', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/subscriptions/:subscriptionId
 * Get subscription by ID (requires admin or API key)
 */
router.get('/:subscriptionId', requireAPIKey, (req, res) => {
  try {
    const { subscriptionId } = req.params;
    
    // Check if user is admin or owns subscription (if authenticated via JWT)
    if (req.user) {
      const subscription = subscriptionManager.getSubscription(subscriptionId);
      if (subscription && subscription.userId !== req.user.userId && req.user.role !== 'admin') {
        return res.status(403).json({
          error: {
            message: 'Access denied',
            status: 403
          }
        });
      }
    }

    const subscription = subscriptionManager.getSubscription(subscriptionId);
    
    if (!subscription) {
      return res.status(404).json({
        error: {
          message: 'Subscription not found',
          status: 404
        }
      });
    }
    
    res.json({
      status: 'success',
      message: 'Subscription retrieved',
      subscription
    });
  } catch (error) {
    logger.error('Error getting subscription', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

module.exports = router;

