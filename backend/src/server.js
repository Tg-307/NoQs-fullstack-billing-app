require('dotenv').config();
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 4000);
const app = createApp();

app.listen(PORT, () => {
  console.log(`Secure Billing API running at http://localhost:${PORT}/billing`);
});
