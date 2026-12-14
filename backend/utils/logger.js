// template for logging events
function formatFields(fields = {}) {
  return Object.entries(fields)
    .map(([key, value]) => `${key}=${value}`)
    .join(' ');
}

export const logger = {
  info(message, fields) {
    const details = formatFields(fields);
    console.log(`[INFO] ${message}${details ? ` ${details}` : ''}`);
  },

  error(message, error, fields) {
    const details = formatFields(fields);
    console.error(`[ERROR] ${message}${details ? ` ${details}` : ''}`);
    if (error?.stack) console.error(error.stack);
    else if (error) console.error(error);
  },
};
