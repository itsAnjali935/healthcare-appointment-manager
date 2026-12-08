const bcrypt = require('bcryptjs');
const prisma = require('../config/database');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');

class AuthService {
  async register(data) {
    const email = data.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new AppError('Email already registered', 409);

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: 'PATIENT',
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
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
    const normalizedEmail = email.trim().toLowerCase();
    const user = await prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
      include: {
        patient: true,
        doctor: { include: { specialisation: true } },
      },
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
        include: {
          patient: true,
          doctor: { include: { specialisation: true } },
        },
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

  async updateProfile(userId, data) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { patient: true, doctor: true },
    });
    if (!user) throw new AppError('User not found', 404);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(data.firstName !== undefined && { firstName: data.firstName.trim() }),
          ...(data.lastName !== undefined && { lastName: data.lastName.trim() }),
          ...(data.phone !== undefined && { phone: data.phone || null }),
        },
      });

      if (user.patient) {
        await tx.patient.update({
          where: { id: user.patient.id },
          data: {
            ...(data.dateOfBirth !== undefined && {
              dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
            }),
            ...(data.gender !== undefined && { gender: data.gender || null }),
            ...(data.address !== undefined && { address: data.address || null }),
            ...(data.medicalHistory !== undefined && { medicalHistory: data.medicalHistory || null }),
          },
        });
      }

      if (user.doctor && data.bio !== undefined) {
        await tx.doctor.update({
          where: { id: user.doctor.id },
          data: { bio: data.bio || null },
        });
      }
    });

    return this.getProfile(userId);
  }

  async changePassword(userId, currentPassword, newPassword) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError('User not found', 404);

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new AppError('Current password is incorrect', 400);

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    logger.info(`Password changed for user: ${user.email}`);
    return { message: 'Password updated successfully' };
  }

  _sanitize(user) {
    const { passwordHash, googleCalendarRefreshToken, ...safe } = user;
    return {
      ...safe,
      calendarConnected: Boolean(googleCalendarRefreshToken),
    };
  }
}

module.exports = new AuthService();
