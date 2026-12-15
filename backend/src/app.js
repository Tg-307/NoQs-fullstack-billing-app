const path = require('path');
const express = require('express');
const helmet = require('helmet');
const { createCorsMiddleware } = require('./middleware/corsConfig');
const { createBillingRouter } = require('./routes/billingRoutes');
const { BillingRepository } = require('./repositories/billingRepository');

function createApp({ repository = new BillingRepository(), corsOptions = {} } = {}) {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '100kb' }));
  app.use(createCorsMiddleware(corsOptions));

  // Serve the customer billing portal under an authorized subdirectory
  const frontendDir = path.resolve(__dirname, '../../frontend');
  app.use('/billing', express.static(frontendDir));
  app.get('/', (_req, res) => res.redirect('/billing'));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'secure-billing-api' });
  });

  app.use('/api', createBillingRouter(repository));

  // Centralized error handler (including CORS rejections & validation errors)
  app.use((err, _req, res, _next) => {
    const status = err.statusCode || 500;
    const payload = {
      error: status >= 500 ? 'Internal server error.' : err.message,
    };
    if (err.code) {
      payload.code = err.code;
    }
    res.status(status).json(payload);
  });

  return app;
}

module.exports = { createApp };
