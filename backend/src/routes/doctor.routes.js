const express = require('express');
const { authenticate } = require('../middleware/auth');
const availabilityService = require('../services/availability.service');
const prisma = require('../config/database');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();

// GET /api/doctors/specialisations — Public: list specialisations for search filters
router.get('/specialisations', asyncHandler(async (req, res) => {
  const specialisations = await prisma.specialisation.findMany({
    include: { _count: { select: { doctors: { where: { isActive: true } } } } },
    orderBy: { name: 'asc' },
  });
  res.json(specialisations);
}));

// GET /api/doctors — Public: list active doctors
router.get('/', asyncHandler(async (req, res) => {
  const { specialisation, search, page = '1', limit = '20' } = req.query;
  const where = {
    isActive: true,
    user: { isActive: true },
  };

  if (specialisation) {
    where.specialisation = { name: { equals: specialisation, mode: 'insensitive' } };
  }

  if (search && search.trim()) {
    const terms = search.trim().split(/\s+/);
    where.user = {
      isActive: true,
      AND: terms.map((term) => ({
        OR: [
          { firstName: { contains: term, mode: 'insensitive' } },
          { lastName: { contains: term, mode: 'insensitive' } },
        ],
      })),
    };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const take = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * take;

  const [doctors, total] = await Promise.all([
    prisma.doctor.findMany({
      where,
      include: {
        user: { select: { firstName: true, lastName: true, email: true } },
        specialisation: true,
        workingHours: { orderBy: { dayOfWeek: 'asc' } },
      },
      skip, take,
      orderBy: { user: { firstName: 'asc' } },
    }),
    prisma.doctor.count({ where }),
  ]);

  res.json({ doctors, total, page: pageNum, totalPages: Math.ceil(total / take) });
}));

// ─── Prescriptions (patient view) ───
router.get('/prescriptions/my', authenticate, asyncHandler(async (req, res) => {
  if (!req.user.patientId) return res.status(403).json({ error: 'Patient access only' });
  const prescriptionService = require('../services/prescription.service');
  const { page, limit } = req.query;
  const result = await prescriptionService.getPatientPrescriptions(
    req.user.patientId, parseInt(page) || 1, parseInt(limit) || 20
  );
  res.json(result);
}));

// GET /api/doctors/:id — Public: doctor details
router.get('/:id', asyncHandler(async (req, res) => {
  const todayUtc = new Date(`${new Date().toISOString().split('T')[0]}T00:00:00.000Z`);
  const doctor = await prisma.doctor.findUnique({
    where: { id: req.params.id },
    include: {
      user: { select: { firstName: true, lastName: true, email: true, isActive: true } },
      specialisation: true,
      workingHours: { orderBy: { dayOfWeek: 'asc' } },
      leaves: { where: { leaveDate: { gte: todayUtc } }, orderBy: { leaveDate: 'asc' } },
    },
  });
  if (!doctor || !doctor.isActive || !doctor.user?.isActive) {
    return res.status(404).json({ error: 'Doctor not found' });
  }
  res.json(doctor);
}));

// GET /api/doctors/:id/availability?date=YYYY-MM-DD — Public: available slots
router.get('/:id/availability', asyncHandler(async (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ error: 'Date query parameter is required' });
  const result = await availabilityService.getAvailableSlots(req.params.id, date);
  res.json(result);
}));

// GET /api/doctors/:id/schedule — Working hours
router.get('/:id/schedule', asyncHandler(async (req, res) => {
  const schedule = await availabilityService.getDoctorSchedule(req.params.id);
  res.json(schedule);
}));

// GET /api/doctors/:id/leaves — Upcoming leaves
router.get('/:id/leaves', asyncHandler(async (req, res) => {
  const leaves = await availabilityService.getDoctorLeaves(req.params.id);
  res.json(leaves);
}));

module.exports = router;
