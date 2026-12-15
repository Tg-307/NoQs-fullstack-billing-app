const cors = require('cors');

const DEFAULT_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:4000',
  'http://127.0.0.1:4000',
];

const DEFAULT_SUBDIRECTORIES = ['/billing', '/customer-portal'];

function parseCsvEnv(value, fallback) {
  if (!value || !String(value).trim()) {
    return fallback;
  }
  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Checks whether a Referer or X-Client-Subdir path belongs to an authorized subdirectory.
 */
function isAuthorizedSubdirectory(subdirOrReferer, allowedPaths) {
  if (!subdirOrReferer) {
    return true;
  }
  try {
    const pathname = subdirOrReferer.startsWith('http')
      ? new URL(subdirOrReferer).pathname
      : subdirOrReferer;
    return allowedPaths.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
  } catch {
    return false;
  }
}

/**
 * Builds strict CORS middleware isolating API access to authorized origins
 * and domain subdirectories.
 */
function createCorsMiddleware(options = {}) {
  const allowedOrigins = options.allowedOrigins || parseCsvEnv(process.env.ALLOWED_ORIGINS, DEFAULT_ORIGINS);
  const allowedPaths = options.allowedPaths || parseCsvEnv(process.env.ALLOWED_ORIGIN_PATHS, DEFAULT_SUBDIRECTORIES);

  const corsDelegate = (req, callback) => {
    const origin = req.header('Origin');

    // Allow non-browser / same-origin server requests without an Origin header
    if (!origin) {
      return callback(null, { origin: false });
    }

    const requestHost = req.get('host');
    const sameOrigin = requestHost ? `${req.protocol}://${requestHost}` : null;
    const isAllowedOrigin = origin === sameOrigin || allowedOrigins.includes(origin);

    if (!isAllowedOrigin) {
      const err = new Error(`Origin '${origin}' is not allowed by CORS policy.`);
      err.statusCode = 403;
      err.code = 'CORS_ORIGIN_DENIED';
      return callback(err);
    }

    const clientSubdir = req.header('X-Client-Subdir') || req.header('Referer');
    if (clientSubdir && !isAuthorizedSubdirectory(clientSubdir, allowedPaths)) {
      const err = new Error('Request subdirectory is not authorized by CORS policy.');
      err.statusCode = 403;
      err.code = 'CORS_SUBDIR_DENIED';
      return callback(err);
    }

    return callback(null, {
      origin: true,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Subdir'],
      credentials: true,
      maxAge: 600,
    });
  };

  return cors(corsDelegate);
}

module.exports = {
  createCorsMiddleware,
  isAuthorizedSubdirectory,
  parseCsvEnv,
};
