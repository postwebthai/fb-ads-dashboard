/**
 * Security Audit API Routes
 * Handles security audit and vulnerability scanning
 */

const express = require('express');
const router = express.Router();
const SecurityAudit = require('../utils/securityAudit');
const { requireAPIKey } = require('../middleware/apiKeyAuth');
const logger = require('../utils/logger');

// All routes require API key authentication
router.use(requireAPIKey);

/**
 * GET /api/security/audit
 * Perform security audit
 */
router.get('/audit', (req, res) => {
  try {
    const audit = new SecurityAudit();
    const results = audit.performAudit();
    
    logger.info('Security audit performed via API');
    
    res.json({
      status: 'success',
      message: 'Security audit completed',
      ...results
    });
  } catch (error) {
    logger.error('Error performing security audit', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/security/audit/report
 * Get security audit report (markdown format)
 */
router.get('/audit/report', (req, res) => {
  try {
    const audit = new SecurityAudit();
    audit.performAudit();
    const report = audit.generateReport();
    
    logger.info('Security audit report generated via API');
    
    res.set('Content-Type', 'text/markdown');
    res.send(report);
  } catch (error) {
    logger.error('Error generating security audit report', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/security/dependencies
 * Audit dependencies for vulnerabilities
 */
router.get('/dependencies', (req, res) => {
  try {
    const audit = new SecurityAudit();
    const results = audit.auditDependencies();
    
    logger.info('Dependency audit performed via API');
    
    res.json({
      status: 'success',
      message: 'Dependency audit completed',
      ...results
    });
  } catch (error) {
    logger.error('Error auditing dependencies', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/security/headers
 * Audit security headers
 */
router.get('/headers', (req, res) => {
  try {
    const audit = new SecurityAudit();
    const results = audit.auditSecurityHeaders();
    
    logger.info('Security headers audit performed via API');
    
    res.json({
      status: 'success',
      message: 'Security headers audit completed',
      ...results
    });
  } catch (error) {
    logger.error('Error auditing security headers', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/security/authentication
 * Audit authentication and authorization
 */
router.get('/authentication', (req, res) => {
  try {
    const audit = new SecurityAudit();
    const results = audit.auditAuthentication();
    
    logger.info('Authentication audit performed via API');
    
    res.json({
      status: 'success',
      message: 'Authentication audit completed',
      ...results
    });
  } catch (error) {
    logger.error('Error auditing authentication', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

/**
 * GET /api/security/encryption
 * Audit data encryption
 */
router.get('/encryption', (req, res) => {
  try {
    const audit = new SecurityAudit();
    const results = audit.auditEncryption();
    
    logger.info('Encryption audit performed via API');
    
    res.json({
      status: 'success',
      message: 'Encryption audit completed',
      ...results
    });
  } catch (error) {
    logger.error('Error auditing encryption', error);
    res.status(500).json({
      error: {
        message: error.message || 'Internal Server Error',
        status: 500
      }
    });
  }
});

module.exports = router;

