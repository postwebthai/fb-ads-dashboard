/**
 * Subscription Manager
 * Manages user subscriptions, plans, billing, and usage limits
 * Uses MongoDB for persistent storage
 */

const logger = require('./logger');
const licenseManager = require('./licenseManager');
const Subscription = require('../models/Subscription');

class SubscriptionManager {
  constructor() {
    // Subscription plans configuration
    this.plans = {
      free: {
        name: 'Free',
        price: 0,
        currency: 'THB',
        billingCycle: 'monthly', // monthly, yearly
        features: {
          maxRequestsPerDay: 100,
          maxRequestsPerMonth: 3000,
          apiAccess: false,
          exportData: false,
          support: 'community'
        },
        limits: {
          requestsPerDay: 100,
          requestsPerMonth: 3000
        }
      },
      basic: {
        name: 'Basic',
        price: 299,
        currency: 'THB',
        billingCycle: 'monthly',
        features: {
          maxRequestsPerDay: 1000,
          maxRequestsPerMonth: 30000,
          apiAccess: true,
          exportData: true,
          support: 'email'
        },
        limits: {
          requestsPerDay: 1000,
          requestsPerMonth: 30000
        }
      },
      pro: {
        name: 'Pro',
        price: 999,
        currency: 'THB',
        billingCycle: 'monthly',
        features: {
          maxRequestsPerDay: 10000,
          maxRequestsPerMonth: 300000,
          apiAccess: true,
          exportData: true,
          support: 'priority'
        },
        limits: {
          requestsPerDay: 10000,
          requestsPerMonth: 300000
        }
      },
      enterprise: {
        name: 'Enterprise',
        price: null, // Custom pricing
        currency: 'THB',
        billingCycle: 'monthly',
        features: {
          maxRequestsPerDay: -1, // Unlimited
          maxRequestsPerMonth: -1, // Unlimited
          apiAccess: true,
          exportData: true,
          support: 'dedicated'
        },
        limits: {
          requestsPerDay: -1, // Unlimited
          requestsPerMonth: -1 // Unlimited
        }
      }
    };
  }

  /**
   * Get subscription plan details
   * @param {String} planId - Plan ID (free, basic, pro, enterprise)
   * @returns {Object|null} Plan details or null if not found
   */
  getPlan(planId) {
    return this.plans[planId] || null;
  }

  /**
   * List all subscription plans
   * @returns {Object} All plans
   */
  listPlans() {
    return this.plans;
  }

  /**
   * Create a subscription
   * @param {String} userId - User ID
   * @param {String} planId - Plan ID (free, basic, pro, enterprise)
   * @param {Object} options - Subscription options
   * @param {Date} options.startDate - Start date (default: now)
   * @param {Date} options.endDate - End date (optional)
   * @param {String} options.paymentMethod - Payment method (optional)
   * @param {Object} options.metadata - Additional metadata
   * @returns {Object} Subscription data
   */
  async createSubscription(userId, planId, options = {}) {
    // Validate plan
    const plan = this.getPlan(planId);
    if (!plan) {
      throw new Error('Invalid subscription plan');
    }

    // Check if user already has an active subscription
    const existingSubscription = await this.getActiveSubscription(userId);
    if (existingSubscription) {
      throw new Error('User already has an active subscription');
    }

    // Generate subscription ID
    const subscriptionId = this.generateSubscriptionId();

    // Calculate dates
    const startDate = options.startDate || new Date();
    const endDate = options.endDate || this.calculateEndDate(startDate, plan.billingCycle);

    // Create subscription data
    const subscriptionData = {
      subscriptionId,
      userId,
      planId,
      status: 'active', // active, cancelled, expired, suspended
      billingCycle: plan.billingCycle,
      price: plan.price,
      currency: plan.currency,
      startedAt: startDate,
      expiresAt: endDate,
      nextBillingDate: this.calculateNextBillingDate(startDate, plan.billingCycle),
      cancelledAt: null,
      paymentStatus: 'pending', // pending, paid, failed, refunded
      lastPaymentDate: null,
      metadata: options.metadata || {},
      usage: {
        requestsPerDay: 0,
        requestsPerMonth: 0,
        lastResetDate: new Date()
      }
    };

    // Save subscription to database
    const subscription = new Subscription(subscriptionData);
    await subscription.save();

    // Generate license key for subscription
    const licenseKey = await licenseManager.generateLicenseKey({
      userId,
      plan: planId,
      expiresAt: endDate,
      metadata: {
        subscriptionId,
        planId
      }
    });

    // Activate license
    await licenseManager.activateLicense(licenseKey, userId);

    logger.info('Subscription created', {
      subscriptionId,
      userId,
      planId,
      licenseKey: licenseKey.substring(0, 12) + '...'
    });

    return {
      ...subscription.toObject(),
      licenseKey
    };
  }

  /**
   * Get subscription by ID
   * @param {String} subscriptionId - Subscription ID
   * @returns {Object|null} Subscription data or null if not found
   */
  async getSubscription(subscriptionId) {
    const subscription = await Subscription.findOne({ subscriptionId });
    if (!subscription) {
      return null;
    }

    return subscription.toObject();
  }

  /**
   * Get active subscription for user
   * @param {String} userId - User ID
   * @returns {Object|null} Active subscription or null if not found
   */
  async getActiveSubscription(userId) {
    const subscription = await Subscription.findOne({
      userId,
      status: 'active'
    }).sort({ startedAt: -1 });

    if (!subscription) {
      return null;
    }

    // Check if subscription is still valid
    if (subscription.expiresAt && new Date() > new Date(subscription.expiresAt)) {
      subscription.status = 'expired';
      await subscription.save();
      return null;
    }

    return subscription.toObject();
  }

  /**
   * Get all subscriptions for user
   * @param {String} userId - User ID
   * @returns {Array} Array of subscriptions
   */
  async getUserSubscriptions(userId) {
    const subscriptions = await Subscription.find({ userId }).sort({ startedAt: -1 });
    return subscriptions.map(sub => sub.toObject());
  }

  /**
   * Update subscription status
   * @param {String} subscriptionId - Subscription ID
   * @param {String} status - New status (active, cancelled, expired, suspended)
   * @returns {Object|null} Updated subscription or null if not found
   */
  async updateSubscriptionStatus(subscriptionId, status) {
    const subscription = await Subscription.findOne({ subscriptionId });
    if (!subscription) {
      return null;
    }

    const validStatuses = ['active', 'cancelled', 'expired', 'suspended'];
    if (!validStatuses.includes(status)) {
      throw new Error('Invalid subscription status');
    }

    subscription.status = status;

    if (status === 'cancelled') {
      subscription.cancelledAt = new Date();
    }

    await subscription.save();

    logger.info('Subscription status updated', {
      subscriptionId,
      status
    });

    return subscription.toObject();
  }

  /**
   * Cancel subscription
   * @param {String} subscriptionId - Subscription ID
   * @param {Boolean} immediate - Cancel immediately or at end of billing period
   * @returns {Object|null} Updated subscription or null if not found
   */
  async cancelSubscription(subscriptionId, immediate = false) {
    const subscription = await Subscription.findOne({ subscriptionId });
    if (!subscription) {
      return null;
    }

    if (immediate) {
      subscription.status = 'cancelled';
      subscription.expiresAt = new Date();
      subscription.cancelledAt = new Date();
    } else {
      // Cancel at end of billing period
      subscription.status = 'cancelled';
      subscription.cancelledAt = new Date();
      // Keep expiresAt as is
    }

    await subscription.save();

    logger.info('Subscription cancelled', {
      subscriptionId,
      immediate
    });

    return subscription.toObject();
  }

  /**
   * Renew subscription
   * @param {String} subscriptionId - Subscription ID
   * @returns {Object|null} Updated subscription or null if not found
   */
  async renewSubscription(subscriptionId) {
    const subscription = await Subscription.findOne({ subscriptionId });
    if (!subscription) {
      return null;
    }

    const plan = this.getPlan(subscription.planId);
    if (!plan) {
      throw new Error('Plan not found');
    }

    const newExpiresAt = this.calculateEndDate(new Date(), plan.billingCycle);
    const newNextBillingDate = this.calculateNextBillingDate(new Date(), plan.billingCycle);

    subscription.status = 'active';
    subscription.expiresAt = newExpiresAt;
    subscription.nextBillingDate = newNextBillingDate;
    subscription.paymentStatus = 'paid';
    subscription.lastPaymentDate = new Date();

    // Reset usage
    subscription.usage.requestsPerDay = 0;
    subscription.usage.requestsPerMonth = 0;
    subscription.usage.lastResetDate = new Date();

    await subscription.save();

    logger.info('Subscription renewed', {
      subscriptionId,
      newExpiresAt
    });

    return subscription.toObject();
  }

  /**
   * Update payment status
   * @param {String} subscriptionId - Subscription ID
   * @param {String} paymentStatus - Payment status (pending, paid, failed, refunded)
   * @returns {Object|null} Updated subscription or null if not found
   */
  async updatePaymentStatus(subscriptionId, paymentStatus) {
    const subscription = await Subscription.findOne({ subscriptionId });
    if (!subscription) {
      return null;
    }

    const validStatuses = ['pending', 'paid', 'failed', 'refunded'];
    if (!validStatuses.includes(paymentStatus)) {
      throw new Error('Invalid payment status');
    }

    subscription.paymentStatus = paymentStatus;

    // If payment failed, suspend subscription
    if (paymentStatus === 'failed') {
      subscription.status = 'suspended';
    }

    // If payment paid, activate subscription
    if (paymentStatus === 'paid' && subscription.status === 'suspended') {
      subscription.status = 'active';
      subscription.lastPaymentDate = new Date();
    }

    await subscription.save();

    logger.info('Payment status updated', {
      subscriptionId,
      paymentStatus
    });

    return subscription.toObject();
  }

  /**
   * Check usage limits
   * @param {String} userId - User ID
   * @param {String} type - Usage type (daily, monthly)
   * @returns {Object} Usage status
   */
  async checkUsageLimits(userId, type = 'daily') {
    const subscription = await this.getActiveSubscription(userId);
    
    if (!subscription) {
      return {
        allowed: false,
        message: 'No active subscription',
        limit: 0,
        used: 0,
        remaining: 0
      };
    }

    const plan = this.getPlan(subscription.planId);
    if (!plan) {
      return {
        allowed: false,
        message: 'Plan not found',
        limit: 0,
        used: 0,
        remaining: 0
      };
    }

    const usage = subscription.usage;
    
    // Reset daily usage if needed
    await this.resetDailyUsageIfNeeded(subscription);
    
    // Reset monthly usage if needed
    await this.resetMonthlyUsageIfNeeded(subscription);

    // Reload subscription to get updated usage
    const updatedSubscription = await Subscription.findOne({ subscriptionId: subscription.subscriptionId });
    const updatedUsage = updatedSubscription.usage;

    let limit, used, remaining;
    
    if (type === 'daily') {
      limit = plan.limits.requestsPerDay;
      used = updatedUsage.requestsPerDay;
    } else {
      limit = plan.limits.requestsPerMonth;
      used = updatedUsage.requestsPerMonth;
    }

    // Unlimited (-1)
    if (limit === -1) {
      return {
        allowed: true,
        message: 'Unlimited',
        limit: -1,
        used: used,
        remaining: -1
      };
    }

    remaining = limit - used;
    const allowed = remaining > 0;

    return {
      allowed,
      message: allowed ? 'Within limits' : 'Usage limit exceeded',
      limit,
      used,
      remaining: Math.max(0, remaining)
    };
  }

  /**
   * Record usage
   * @param {String} userId - User ID
   * @param {Number} count - Usage count (default: 1)
   * @returns {Object} Usage status after recording
   */
  async recordUsage(userId, count = 1) {
    const subscription = await this.getActiveSubscription(userId);
    
    if (!subscription) {
      throw new Error('No active subscription');
    }

    // Get subscription from database
    const sub = await Subscription.findOne({ subscriptionId: subscription.subscriptionId });
    if (!sub) {
      throw new Error('Subscription not found');
    }

    // Reset usage if needed
    await this.resetDailyUsageIfNeeded(sub);
    await this.resetMonthlyUsageIfNeeded(sub);

    // Record usage
    sub.usage.requestsPerDay += count;
    sub.usage.requestsPerMonth += count;
    await sub.save();

    // Check limits
    const dailyStatus = await this.checkUsageLimits(userId, 'daily');
    const monthlyStatus = await this.checkUsageLimits(userId, 'monthly');

    logger.info('Usage recorded', {
      userId,
      subscriptionId: subscription.subscriptionId,
      count,
      dailyUsed: sub.usage.requestsPerDay,
      monthlyUsed: sub.usage.requestsPerMonth
    });

    return {
      daily: dailyStatus,
      monthly: monthlyStatus
    };
  }

  /**
   * Reset daily usage if needed
   * @param {Object} subscription - Subscription document
   */
  async resetDailyUsageIfNeeded(subscription) {
    const now = new Date();
    const lastReset = new Date(subscription.usage.lastResetDate);
    
    // Reset if new day
    if (now.getDate() !== lastReset.getDate() || 
        now.getMonth() !== lastReset.getMonth() || 
        now.getFullYear() !== lastReset.getFullYear()) {
      subscription.usage.requestsPerDay = 0;
      subscription.usage.lastResetDate = now;
      await subscription.save();
    }
  }

  /**
   * Reset monthly usage if needed
   * @param {Object} subscription - Subscription document
   */
  async resetMonthlyUsageIfNeeded(subscription) {
    const now = new Date();
    const lastReset = new Date(subscription.usage.lastResetDate);
    
    // Reset if new month
    if (now.getMonth() !== lastReset.getMonth() || 
        now.getFullYear() !== lastReset.getFullYear()) {
      subscription.usage.requestsPerMonth = 0;
      subscription.usage.lastResetDate = now;
      await subscription.save();
    }
  }

  /**
   * Calculate end date based on billing cycle
   * @param {Date} startDate - Start date
   * @param {String} billingCycle - Billing cycle (monthly, yearly)
   * @returns {Date} End date
   */
  calculateEndDate(startDate, billingCycle) {
    const endDate = new Date(startDate);
    
    if (billingCycle === 'monthly') {
      endDate.setMonth(endDate.getMonth() + 1);
    } else if (billingCycle === 'yearly') {
      endDate.setFullYear(endDate.getFullYear() + 1);
    }
    
    return endDate;
  }

  /**
   * Calculate next billing date
   * @param {Date} startDate - Start date
   * @param {String} billingCycle - Billing cycle (monthly, yearly)
   * @returns {Date} Next billing date
   */
  calculateNextBillingDate(startDate, billingCycle) {
    return this.calculateEndDate(startDate, billingCycle);
  }

  /**
   * Generate subscription ID
   * @returns {String} Subscription ID
   */
  generateSubscriptionId() {
    return 'SUB-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  /**
   * Get subscription statistics
   * @returns {Object} Statistics
   */
  async getStats() {
    const total = await Subscription.countDocuments();
    
    const byStatus = await Subscription.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const byPlan = await Subscription.aggregate([
      {
        $group: {
          _id: '$planId',
          count: { $sum: 1 }
        }
      }
    ]);

    const byPaymentStatus = await Subscription.aggregate([
      {
        $group: {
          _id: '$paymentStatus',
          count: { $sum: 1 }
        }
      }
    ]);

    const statusStats = {
      active: 0,
      cancelled: 0,
      expired: 0,
      suspended: 0
    };

    const planStats = {
      free: 0,
      basic: 0,
      pro: 0,
      enterprise: 0
    };

    const paymentStats = {
      pending: 0,
      paid: 0,
      failed: 0,
      refunded: 0
    };

    byStatus.forEach(item => {
      statusStats[item._id] = item.count;
    });

    byPlan.forEach(item => {
      planStats[item._id] = item.count;
    });

    byPaymentStatus.forEach(item => {
      paymentStats[item._id] = item.count;
    });

    return {
      total,
      byStatus: statusStats,
      byPlan: planStats,
      byPaymentStatus: paymentStats
    };
  }

  /**
   * Cleanup expired subscriptions
   * @returns {Number} Number of subscriptions cleaned up
   */
  async cleanupExpiredSubscriptions() {
    const now = new Date();
    const result = await Subscription.updateMany(
      { 
        expiresAt: { $lt: now },
        status: 'active'
      },
      {
        $set: {
          status: 'expired'
        }
      }
    );
    
    const cleaned = result.modifiedCount || 0;

    if (cleaned > 0) {
      logger.info('Expired subscriptions cleaned up', { cleaned });
    }

    return cleaned;
  }
}

// Singleton instance
const subscriptionManager = new SubscriptionManager();

// Cleanup expired subscriptions every hour
setInterval(async () => {
  try {
    await subscriptionManager.cleanupExpiredSubscriptions();
  } catch (error) {
    logger.error('Error cleaning up expired subscriptions', error);
  }
}, 60 * 60 * 1000); // 1 hour

module.exports = subscriptionManager;
