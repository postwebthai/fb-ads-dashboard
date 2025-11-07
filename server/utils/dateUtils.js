/**
 * Date utility functions
 */

/**
 * Compute date range based on preset
 * @param {String} preset - Date preset (today, yesterday, last_7d, etc.)
 * @param {String} since - Custom since date (optional)
 * @param {String} until - Custom until date (optional)
 * @returns {Object} { sinceDate, untilDate }
 */
function computeRange(preset, since, until) {
  const tz = 'Asia/Bangkok';
  const now = new Date();
  
  // Get today in Bangkok timezone
  const today = new Date(now.toLocaleString('en-US', { timeZone: tz }));
  today.setHours(0, 0, 0, 0);
  
  let untilDate = until;
  let sinceDate = since;

  if (!since && !until) {
    switch (preset) {
      case 'today':
        sinceDate = formatDate(today);
        untilDate = formatDate(today);
        break;

      case 'yesterday':
        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);
        sinceDate = formatDate(yesterday);
        untilDate = formatDate(yesterday);
        break;

      case 'last_7d':
        const last7d = new Date(today);
        last7d.setDate(today.getDate() - 7);
        sinceDate = formatDate(last7d);
        const yesterday7d = new Date(today);
        yesterday7d.setDate(today.getDate() - 1);
        untilDate = formatDate(yesterday7d);
        break;

      case 'last_14d':
        const last14d = new Date(today);
        last14d.setDate(today.getDate() - 14);
        sinceDate = formatDate(last14d);
        const yesterday14d = new Date(today);
        yesterday14d.setDate(today.getDate() - 1);
        untilDate = formatDate(yesterday14d);
        break;

      case 'last_30d':
        const last30d = new Date(today);
        last30d.setDate(today.getDate() - 30);
        sinceDate = formatDate(last30d);
        const yesterday30d = new Date(today);
        yesterday30d.setDate(today.getDate() - 1);
        untilDate = formatDate(yesterday30d);
        break;

      case 'this_month':
        const thisMonth = new Date(today);
        thisMonth.setDate(1);
        sinceDate = formatDate(thisMonth);
        const yesterdayMonth = new Date(today);
        yesterdayMonth.setDate(today.getDate() - 1);
        untilDate = formatDate(yesterdayMonth);
        break;

      case 'last_month':
        const lastMonth = new Date(today);
        lastMonth.setMonth(today.getMonth() - 1);
        lastMonth.setDate(1);
        sinceDate = formatDate(lastMonth);
        const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 0);
        untilDate = formatDate(lastDayOfMonth);
        break;

      case 'lifetime':
        const lifetime = new Date(2020, 0, 1);
        sinceDate = formatDate(lifetime);
        const yesterdayLife = new Date(today);
        yesterdayLife.setDate(today.getDate() - 1);
        untilDate = formatDate(yesterdayLife);
        break;

      default:
        const defaultDate = new Date(today);
        defaultDate.setDate(today.getDate() - 7);
        sinceDate = formatDate(defaultDate);
        const yesterdayDef = new Date(today);
        yesterdayDef.setDate(today.getDate() - 1);
        untilDate = formatDate(yesterdayDef);
    }
  } else {
    if (!untilDate) {
      untilDate = formatDate(today);
    }
  }

  // Log date range (using logger if available, otherwise console)
  if (require.cache[require.resolve('./logger')]) {
    const logger = require('./logger');
    logger.debug(`Date range computed: ${preset}`, { sinceDate, untilDate });
  }
  return { sinceDate, untilDate };
}

/**
 * Format date to YYYY-MM-DD
 * @param {Date} date - Date object
 * @returns {String} Formatted date string
 */
function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

module.exports = {
  computeRange,
  formatDate
};

