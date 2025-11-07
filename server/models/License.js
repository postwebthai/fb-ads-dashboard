/**
 * License Model
 * MongoDB schema for license keys
 */

const mongoose = require('mongoose');

const licenseSchema = new mongoose.Schema({
  licenseKey: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  licenseHash: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  userId: {
    type: String,
    default: null,
    index: true
  },
  plan: {
    type: String,
    enum: ['free', 'basic', 'pro', 'enterprise'],
    default: 'free',
    index: true
  },
  status: {
    type: String,
    enum: ['inactive', 'active', 'expired', 'revoked'],
    default: 'inactive',
    index: true
  },
  isActive: {
    type: Boolean,
    default: false,
    index: true
  },
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  activatedAt: {
    type: Date,
    default: null
  },
  expiresAt: {
    type: Date,
    default: null,
    index: true
  },
  maxUsage: {
    type: Number,
    default: null
  },
  usageCount: {
    type: Number,
    default: 0
  },
  lastUsed: {
    type: Date,
    default: null
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  collection: 'licenses'
});

// Indexes for performance
licenseSchema.index({ licenseKey: 1 });
licenseSchema.index({ licenseHash: 1 });
licenseSchema.index({ userId: 1 });
licenseSchema.index({ status: 1 });
licenseSchema.index({ plan: 1 });
licenseSchema.index({ expiresAt: 1 });
licenseSchema.index({ createdAt: -1 });

// Compound index for common queries
licenseSchema.index({ userId: 1, status: 1 });
licenseSchema.index({ status: 1, expiresAt: 1 });

const License = mongoose.model('License', licenseSchema);

module.exports = License;

