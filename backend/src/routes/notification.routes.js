const express = require('express');
const { authenticate } = require('../middleware/auth');
const prisma = require('../config/database');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate);

// GET /api/notifications — User's notifications
router.get('/', asyncHandler(async (req, res) => {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json(notifications);
}));

// PUT /api/notifications/:id/read — Mark as read (by updating sentAt)
router.put('/:id/read', asyncHandler(async (req, res) => {
  await prisma.notification.update({
    where: { id: req.params.id },
    data: { sentAt: new Date() },
  });
  res.json({ message: 'Marked as read' });
}));

module.exports = router;
