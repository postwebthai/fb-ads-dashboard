/**
 * Unit tests for validateEnv
 */

// Mock process.env before requiring validateEnv
const originalEnv = process.env;

describe('validateEnv', () => {
  beforeEach(() => {
    // Reset process.env
    process.env = { ...originalEnv };
    // Clear require cache to reload module
    delete require.cache[require.resolve('../../utils/validateEnv')];
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  test('should pass validation with required env variables', () => {
    process.env.FACEBOOK_ACCESS_TOKEN = 'test_token';
    process.env.FACEBOOK_AD_ACCOUNT_ID = '123456789';
    
    const { validateEnvironment } = require('../../utils/validateEnv');
    
    // Should not throw
    expect(() => validateEnvironment()).not.toThrow();
  });

  test('should throw error when FACEBOOK_ACCESS_TOKEN is missing', () => {
    delete process.env.FACEBOOK_ACCESS_TOKEN;
    process.env.FACEBOOK_AD_ACCOUNT_ID = '123456789';
    
    const { validateEnvironment } = require('../../utils/validateEnv');
    
    expect(() => validateEnvironment()).toThrow();
  });

  test('should throw error when FACEBOOK_AD_ACCOUNT_ID is missing', () => {
    process.env.FACEBOOK_ACCESS_TOKEN = 'test_token';
    delete process.env.FACEBOOK_AD_ACCOUNT_ID;
    
    const { validateEnvironment } = require('../../utils/validateEnv');
    
    expect(() => validateEnvironment()).toThrow();
  });

  test('should throw error when both required env variables are missing', () => {
    delete process.env.FACEBOOK_ACCESS_TOKEN;
    delete process.env.FACEBOOK_AD_ACCOUNT_ID;
    
    const { validateEnvironment } = require('../../utils/validateEnv');
    
    expect(() => validateEnvironment()).toThrow();
  });

  test('should throw error when FACEBOOK_ACCESS_TOKEN is empty', () => {
    process.env.FACEBOOK_ACCESS_TOKEN = '';
    process.env.FACEBOOK_AD_ACCOUNT_ID = '123456789';
    
    const { validateEnvironment } = require('../../utils/validateEnv');
    
    expect(() => validateEnvironment()).toThrow();
  });

  test('should throw error when FACEBOOK_AD_ACCOUNT_ID is empty', () => {
    process.env.FACEBOOK_ACCESS_TOKEN = 'test_token';
    process.env.FACEBOOK_AD_ACCOUNT_ID = '';
    
    const { validateEnvironment } = require('../../utils/validateEnv');
    
    expect(() => validateEnvironment()).toThrow();
  });
});

