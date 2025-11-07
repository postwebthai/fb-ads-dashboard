/**
 * Simple Logger Utility
 * Provides structured logging with different log levels
 */

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

class Logger {
  constructor() {
    this.isDevelopment = process.env.NODE_ENV !== 'production';
  }

  formatTimestamp() {
    return new Date().toISOString();
  }

  formatMessage(level, message, data = null) {
    const timestamp = this.formatTimestamp();
    const levelColor = this.getLevelColor(level);
    const resetColor = colors.reset;
    
    let formatted = `${timestamp} [${levelColor}${level}${resetColor}] ${message}`;
    
    if (data && this.isDevelopment) {
      formatted += '\n' + JSON.stringify(data, null, 2);
    }
    
    return formatted;
  }

  getLevelColor(level) {
    const colorMap = {
      'ERROR': colors.red,
      'WARN': colors.yellow,
      'INFO': colors.blue,
      'DEBUG': colors.dim,
      'SUCCESS': colors.green
    };
    return colorMap[level] || colors.reset;
  }

  error(message, error = null, data = null) {
    const logData = data || {};
    if (error) {
      logData.error = {
        message: error.message,
        stack: error.stack,
        ...(error.response && {
          status: error.response.status,
          data: error.response.data
        })
      };
    }
    console.error(this.formatMessage('ERROR', message, logData));
  }

  warn(message, data = null) {
    console.warn(this.formatMessage('WARN', message, data));
  }

  info(message, data = null) {
    console.log(this.formatMessage('INFO', message, data));
  }

  debug(message, data = null) {
    if (this.isDevelopment) {
      console.log(this.formatMessage('DEBUG', message, data));
    }
  }

  success(message, data = null) {
    console.log(this.formatMessage('SUCCESS', message, data));
  }
}

module.exports = new Logger();

