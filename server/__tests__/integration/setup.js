/**
 * Integration test setup
 * Provides test utilities and helpers
 */

const request = require('supertest');
const app = require('../../server');

// Test configuration
const TEST_CONFIG = {
  baseUrl: 'http://localhost:3000',
  apiBaseUrl: '/api',
  timeout: 10000
};

// Helper function to create test app instance
function createTestApp() {
  return request(app);
}

// Helper function to wait for async operations
function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Helper function to generate test date range
function generateTestDateRange(preset = 'last_7d') {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  
  let sinceDate, untilDate;
  
  switch (preset) {
    case 'today':
      sinceDate = formatDate(today);
      untilDate = formatDate(today);
      break;
    case 'yesterday':
      sinceDate = formatDate(yesterday);
      untilDate = formatDate(yesterday);
      break;
    case 'last_7d':
      const last7d = new Date(today);
      last7d.setDate(today.getDate() - 7);
      sinceDate = formatDate(last7d);
      untilDate = formatDate(yesterday);
      break;
    default:
      const defaultDate = new Date(today);
      defaultDate.setDate(today.getDate() - 7);
      sinceDate = formatDate(defaultDate);
      untilDate = formatDate(yesterday);
  }
  
  return { sinceDate, untilDate };
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Helper function to check API response structure
function validateApiResponse(response) {
  expect(response).toHaveProperty('status');
  expect(response.status).toBeGreaterThanOrEqual(200);
  expect(response.status).toBeLessThan(600);
  
  if (response.status < 400) {
    expect(response.body).toBeDefined();
  }
}

// Helper function to check error response structure
function validateErrorResponse(response, expectedStatus = 400) {
  expect(response.status).toBe(expectedStatus);
  expect(response.body).toHaveProperty('error');
  expect(response.body.error).toHaveProperty('message');
  expect(response.body.error).toHaveProperty('status');
}

module.exports = {
  createTestApp,
  wait,
  generateTestDateRange,
  validateApiResponse,
  validateErrorResponse,
  TEST_CONFIG
};

