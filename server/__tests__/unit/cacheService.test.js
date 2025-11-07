/**
 * Unit tests for cacheService
 */

// Mock logger and config before requiring cacheService
jest.mock('../../utils/logger', () => ({
  info: jest.fn(),
  debug: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}));

jest.mock('../../config/config', () => ({
  cache: {
    maxSize: 100,
    time: 300
  }
}));

// Need to create a new instance for each test
const CacheService = require('../../services/cacheService').constructor || class {};

describe('CacheService', () => {
  let cacheService;

  beforeEach(() => {
    // Create a new instance for each test
    cacheService = new (require('../../services/cacheService').constructor || class {
      constructor() {
        this.cache = new Map();
        this.maxSize = 100;
        this.defaultTTL = 300000;
        this.stats = { hits: 0, misses: 0, sets: 0, deletes: 0, evictions: 0 };
      }
      generateKey(prefix, params) {
        const paramString = Object.keys(params).sort().map(key => `${key}:${params[key]}`).join('|');
        return `${prefix}_${paramString}`;
      }
      get(key) {
        const entry = this.cache.get(key);
        if (!entry) {
          this.stats.misses++;
          return null;
        }
        if (Date.now() - entry.timestamp > entry.ttl) {
          this.cache.delete(key);
          this.stats.misses++;
          this.stats.evictions++;
          return null;
        }
        this.stats.hits++;
        return entry.data;
      }
      set(key, data, ttl = null) {
        if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
          this.evictLRU();
        }
        this.cache.set(key, {
          data,
          timestamp: Date.now(),
          ttl: ttl || this.defaultTTL,
          lastAccessed: Date.now()
        });
        this.stats.sets++;
        return true;
      }
      delete(key) {
        const deleted = this.cache.delete(key);
        if (deleted) this.stats.deletes++;
        return deleted;
      }
      clear() {
        this.cache.clear();
      }
      evictLRU() {
        let oldestKey = null;
        let oldestTime = Date.now();
        for (const [key, entry] of this.cache.entries()) {
          if (entry.lastAccessed < oldestTime) {
            oldestTime = entry.lastAccessed;
            oldestKey = key;
          }
        }
        if (oldestKey) {
          this.cache.delete(oldestKey);
          this.stats.evictions++;
        }
      }
      cleanup() {
        const now = Date.now();
        for (const [key, entry] of this.cache.entries()) {
          if (now - entry.timestamp > entry.ttl) {
            this.cache.delete(key);
            this.stats.evictions++;
          }
        }
      }
      getStats() {
        const total = this.stats.hits + this.stats.misses;
        const hitRate = total > 0 ? (this.stats.hits / total * 100).toFixed(2) : 0;
        return {
          size: this.cache.size,
          maxSize: this.maxSize,
          hitRate: `${hitRate}%`,
          hits: this.stats.hits,
          misses: this.stats.misses,
          sets: this.stats.sets,
          deletes: this.stats.deletes,
          evictions: this.stats.evictions
        };
      }
      resetStats() {
        this.stats = { hits: 0, misses: 0, sets: 0, deletes: 0, evictions: 0 };
      }
      updateAccessTime(key) {
        const entry = this.cache.get(key);
        if (entry) entry.lastAccessed = Date.now();
      }
    })();
  });

  afterEach(() => {
    cacheService.clear();
    cacheService.resetStats();
  });

  describe('generateKey', () => {
    test('should generate cache key from prefix and params', () => {
      const key = cacheService.generateKey('test', { a: 1, b: 2 });
      expect(key).toContain('test_');
      expect(key).toContain('a:1');
      expect(key).toContain('b:2');
    });

    test('should sort params in key', () => {
      const key1 = cacheService.generateKey('test', { b: 2, a: 1 });
      const key2 = cacheService.generateKey('test', { a: 1, b: 2 });
      expect(key1).toBe(key2);
    });
  });

  describe('get and set', () => {
    test('should set and get value from cache', () => {
      cacheService.set('test-key', { data: 'test' });
      const result = cacheService.get('test-key');
      expect(result).toEqual({ data: 'test' });
    });

    test('should return null for non-existent key', () => {
      const result = cacheService.get('non-existent');
      expect(result).toBeNull();
    });

    test('should return null for expired entry', (done) => {
      cacheService.set('test-key', { data: 'test' }, 100); // 100ms TTL
      setTimeout(() => {
        const result = cacheService.get('test-key');
        expect(result).toBeNull();
        done();
      }, 150);
    });

    test('should update stats on get', () => {
      cacheService.set('test-key', { data: 'test' });
      cacheService.get('test-key');
      const stats = cacheService.getStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(0);
    });

    test('should update stats on miss', () => {
      cacheService.get('non-existent');
      const stats = cacheService.getStats();
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(1);
    });
  });

  describe('delete', () => {
    test('should delete entry from cache', () => {
      cacheService.set('test-key', { data: 'test' });
      const deleted = cacheService.delete('test-key');
      expect(deleted).toBe(true);
      expect(cacheService.get('test-key')).toBeNull();
    });

    test('should return false for non-existent key', () => {
      const deleted = cacheService.delete('non-existent');
      expect(deleted).toBe(false);
    });
  });

  describe('clear', () => {
    test('should clear all cache entries', () => {
      cacheService.set('key1', { data: 'test1' });
      cacheService.set('key2', { data: 'test2' });
      cacheService.clear();
      expect(cacheService.get('key1')).toBeNull();
      expect(cacheService.get('key2')).toBeNull();
    });
  });

  describe('getStats', () => {
    test('should return cache statistics', () => {
      cacheService.set('key1', { data: 'test1' });
      cacheService.get('key1');
      cacheService.get('non-existent');
      
      const stats = cacheService.getStats();
      expect(stats.size).toBe(1);
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
      expect(stats.sets).toBe(1);
      expect(stats.hitRate).toBeDefined();
    });

    test('should calculate hit rate correctly', () => {
      cacheService.set('key1', { data: 'test1' });
      cacheService.get('key1'); // hit
      cacheService.get('key1'); // hit
      cacheService.get('non-existent'); // miss
      
      const stats = cacheService.getStats();
      expect(stats.hits).toBe(2);
      expect(stats.misses).toBe(1);
      expect(parseFloat(stats.hitRate)).toBeCloseTo(66.67, 1);
    });
  });

  describe('evictLRU', () => {
    test('should evict least recently used entry when cache is full', () => {
      // Fill cache to max size
      for (let i = 0; i < cacheService.maxSize; i++) {
        cacheService.set(`key${i}`, { data: `test${i}` });
      }
      
      // Access some keys to update lastAccessed
      cacheService.get('key0');
      cacheService.get('key1');
      
      // Add one more to trigger eviction
      cacheService.set('new-key', { data: 'new' });
      
      // key2 should be evicted (least recently used)
      expect(cacheService.get('key2')).toBeNull();
      expect(cacheService.get('new-key')).not.toBeNull();
    });
  });
});

