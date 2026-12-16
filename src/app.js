const express = require('express');
const billingRoutes = require('./routes/billingRoutes');

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api', billingRoutes);

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: 'Route not found',
    });
  });

  return app;
}

module.exports = createApp;
