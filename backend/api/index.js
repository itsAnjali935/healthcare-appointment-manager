const app = require('../src/server');

// Export the express app so Vercel can treat it as a serverless function
module.exports = app;
