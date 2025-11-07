/**
 * Unit tests for dateUtils
 */

const { computeRange, formatDate } = require('../../utils/dateUtils');

describe('dateUtils', () => {
  describe('formatDate', () => {
    test('should format date to YYYY-MM-DD', () => {
      const date = new Date(2024, 0, 15); // January 15, 2024
      const formatted = formatDate(date);
      expect(formatted).toBe('2024-01-15');
    });

    test('should pad single digit month and day', () => {
      const date = new Date(2024, 8, 5); // September 5, 2024
      const formatted = formatDate(date);
      expect(formatted).toBe('2024-09-05');
    });

    test('should handle year correctly', () => {
      const date = new Date(2025, 11, 31); // December 31, 2025
      const formatted = formatDate(date);
      expect(formatted).toBe('2025-12-31');
    });
  });

  describe('computeRange', () => {
    // Mock current date for consistent testing
    const mockDate = new Date('2024-01-15T00:00:00Z');
    const originalDate = Date;

    beforeEach(() => {
      global.Date = jest.fn(() => mockDate);
      global.Date.prototype = originalDate.prototype;
      global.Date.now = originalDate.now;
    });

    afterEach(() => {
      global.Date = originalDate;
    });

    test('should compute today range', () => {
      const result = computeRange('today');
      expect(result.sinceDate).toBeDefined();
      expect(result.untilDate).toBeDefined();
      expect(result.sinceDate).toBe(result.untilDate);
    });

    test('should compute yesterday range', () => {
      const result = computeRange('yesterday');
      expect(result.sinceDate).toBeDefined();
      expect(result.untilDate).toBeDefined();
      expect(result.sinceDate).toBe(result.untilDate);
    });

    test('should compute last_7d range', () => {
      const result = computeRange('last_7d');
      expect(result.sinceDate).toBeDefined();
      expect(result.untilDate).toBeDefined();
      expect(result.sinceDate).not.toBe(result.untilDate);
    });

    test('should compute last_30d range', () => {
      const result = computeRange('last_30d');
      expect(result.sinceDate).toBeDefined();
      expect(result.untilDate).toBeDefined();
    });

    test('should compute this_month range', () => {
      const result = computeRange('this_month');
      expect(result.sinceDate).toBeDefined();
      expect(result.untilDate).toBeDefined();
    });

    test('should compute last_month range', () => {
      const result = computeRange('last_month');
      expect(result.sinceDate).toBeDefined();
      expect(result.untilDate).toBeDefined();
    });

    test('should compute lifetime range', () => {
      const result = computeRange('lifetime');
      expect(result.sinceDate).toBeDefined();
      expect(result.untilDate).toBeDefined();
      expect(result.sinceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    test('should use custom since and until dates', () => {
      const result = computeRange('custom', '2024-01-01', '2024-01-31');
      expect(result.sinceDate).toBe('2024-01-01');
      expect(result.untilDate).toBe('2024-01-31');
    });

    test('should default to last_7d for unknown preset', () => {
      const result = computeRange('unknown_preset');
      expect(result.sinceDate).toBeDefined();
      expect(result.untilDate).toBeDefined();
    });

    test('should handle custom since without until', () => {
      const result = computeRange('custom', '2024-01-01', '');
      expect(result.sinceDate).toBe('2024-01-01');
      expect(result.untilDate).toBeDefined();
    });
  });
});

