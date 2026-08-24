const express = require('express');
const { authenticate } = require('../middleware/auth');
const calendarService = require('../services/calendar.service');
const env = require('../config/env');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();

// GET /api/calendar/auth — Start Google Calendar OAuth flow
router.get('/auth', authenticate, asyncHandler(async (req, res) => {
  const url = calendarService.getAuthUrl(req.user.id);
  res.json({ authUrl: url });
}));

// GET /api/calendar/callback — OAuth callback
router.get('/callback', asyncHandler(async (req, res) => {
  const { code, state: userId } = req.query;
  if (!code || !userId) return res.status(400).json({ error: 'Missing code or state' });

  await calendarService.handleCallback(code, userId);
  res.redirect(`${env.FRONTEND_URL}/settings?calendar=connected`);
}));

module.exports = router;
