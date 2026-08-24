const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/database');
const logger = require('../config/logger');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required. Provide a Bearer token.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.JWT_SECRET);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        isActive: true,
        patient: { select: { id: true } },
        doctor: { select: { id: true } },
      },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'User account not found or inactive.' });
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      patientId: user.patient?.id || null,
      doctorId: user.doctor?.id || null,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired. Please refresh.' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token.' });
    }
    logger.error('Auth middleware error:', err);
    return res.status(500).json({ error: 'Authentication failed.' });
  }
}

module.exports = { authenticate };
