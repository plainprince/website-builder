import pc from 'picocolors';
import { config } from './config.js';

const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

let currentPhase = null;

/**
 * Set the current phase for logging context
 * @param {string} phase - Phase name
 */
export function setPhase(phase) {
  currentPhase = phase;
}

/**
 * Get the current log level threshold
 * @returns {number}
 */
function getLogLevel() {
  return LOG_LEVELS[config.LOG_LEVEL] || LOG_LEVELS.info;
}

/**
 * Format a log message with timestamp and phase
 * @param {string} level - Log level
 * @param {string} message - Log message
 * @returns {string}
 */
function formatMessage(level, message) {
  const timestamp = new Date().toISOString();
  const phasePrefix = currentPhase ? `[${currentPhase}] ` : '';
  return `${pc.gray(timestamp)} ${phasePrefix}${message}`;
}

/**
 * Log a debug message
 * @param {string} message
 */
export function debug(message) {
  if (getLogLevel() <= LOG_LEVELS.debug) {
    console.log(formatMessage('debug', pc.cyan(`[DEBUG] ${message}`)));
  }
}

/**
 * Log an info message
 * @param {string} message
 */
export function info(message) {
  if (getLogLevel() <= LOG_LEVELS.info) {
    console.log(formatMessage('info', pc.blue(`[INFO] ${message}`)));
  }
}

/**
 * Log a success message
 * @param {string} message
 */
export function success(message) {
  if (getLogLevel() <= LOG_LEVELS.info) {
    console.log(formatMessage('info', pc.green(`[SUCCESS] ${message}`)));
  }
}

/**
 * Log a warning message
 * @param {string} message
 */
export function warn(message) {
  if (getLogLevel() <= LOG_LEVELS.warn) {
    console.warn(formatMessage('warn', pc.yellow(`[WARN] ${message}`)));
  }
}

/**
 * Log an error message
 * @param {string} message
 * @param {Error} error - Optional error object
 */
export function error(message, err = null) {
  if (getLogLevel() <= LOG_LEVELS.error) {
    console.error(formatMessage('error', pc.red(`[ERROR] ${message}`)));
    if (err && err.stack) {
      console.error(pc.red(err.stack));
    }
  }
}

/**
 * Log a phase transition
 * @param {string} phase - Phase name
 * @param {string} status - Status (starting, completed, failed)
 */
export function phase(phaseName, status = 'starting') {
  const colors = {
    starting: pc.cyan,
    completed: pc.green,
    failed: pc.red
  };
  
  const color = colors[status] || pc.white;
  const message = `Phase: ${phaseName} - ${status.toUpperCase()}`;
  console.log('\n' + color('='.repeat(60)));
  console.log(color(message));
  console.log(color('='.repeat(60)) + '\n');
}

