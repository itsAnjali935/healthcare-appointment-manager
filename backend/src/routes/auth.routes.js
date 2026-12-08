const express = require('express');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  updateProfileSchema,
  changePasswordSchema,
} = require('../validators/schemas');
const authService = require('../services/auth.service');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();

// POST /api/auth/register
router.post('/register', validate(registerSchema), asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json({ message: 'Registration successful', ...result });
}));

// POST /api/auth/login
router.post('/login', validate(loginSchema), asyncHandler(async (req, res) => {
  const result = await authService.login(req.body.email, req.body.password);
  res.json({ message: 'Login successful', ...result });
}));

// POST /api/auth/refresh
router.post('/refresh', validate(refreshSchema), asyncHandler(async (req, res) => {
  const result = await authService.refresh(req.body.refreshToken);
  res.json(result);
}));

// GET /api/auth/me
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const profile = await authService.getProfile(req.user.id);
  res.json(profile);
}));

// PUT /api/auth/me
router.put('/me', authenticate, validate(updateProfileSchema), asyncHandler(async (req, res) => {
  const profile = await authService.updateProfile(req.user.id, req.body);
  res.json({ message: 'Profile updated', user: profile });
}));

// PUT /api/auth/password
router.put('/password', authenticate, validate(changePasswordSchema), asyncHandler(async (req, res) => {
  const result = await authService.changePassword(
    req.user.id,
    req.body.currentPassword,
    req.body.newPassword
  );
  res.json(result);
}));

module.exports = router;
