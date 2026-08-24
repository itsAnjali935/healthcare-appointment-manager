const bcrypt = require('bcryptjs');
const prisma = require('../config/database');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');

class AuthService {
  async register(data) {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new AppError('Email already registered', 409);

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        role: 'PATIENT',
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone || null,
        patient: {
          create: {
            dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
            gender: data.gender || null,
            address: data.address || null,
          },
        },
      },
      include: { patient: true },
    });

    const accessToken = generateAccessToken(user.id, user.role);
    const refreshToken = generateRefreshToken(user.id);

    logger.info(`New patient registered: ${user.email}`);

    return {
      user: this._sanitize(user),
      accessToken,
      refreshToken,
    };
  }

  async login(email, password) {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { patient: { select: { id: true } }, doctor: { select: { id: true } } },
    });

    if (!user || !user.isActive) throw new AppError('Invalid email or password', 401);

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new AppError('Invalid email or password', 401);

    const accessToken = generateAccessToken(user.id, user.role);
    const refreshToken = generateRefreshToken(user.id);

    logger.info(`User logged in: ${user.email} (${user.role})`);

    return {
      user: this._sanitize(user),
      accessToken,
      refreshToken,
    };
  }

  async refresh(token) {
    try {
      const decoded = verifyRefreshToken(token);
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        include: { patient: { select: { id: true } }, doctor: { select: { id: true } } },
      });

      if (!user || !user.isActive) throw new AppError('Invalid refresh token', 401);

      const accessToken = generateAccessToken(user.id, user.role);
      const refreshToken = generateRefreshToken(user.id);

      return { user: this._sanitize(user), accessToken, refreshToken };
    } catch {
      throw new AppError('Invalid or expired refresh token', 401);
    }
  }

  async getProfile(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        patient: true,
        doctor: { include: { specialisation: true } },
      },
    });
    if (!user) throw new AppError('User not found', 404);
    return this._sanitize(user);
  }

  _sanitize(user) {
    const { passwordHash, googleCalendarRefreshToken, ...safe } = user;
    return safe;
  }
}

module.exports = new AuthService();
