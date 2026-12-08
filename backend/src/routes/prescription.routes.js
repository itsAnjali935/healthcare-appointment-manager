const express = require('express');
const { authenticate } = require('../middleware/auth');
const prescriptionService = require('../services/prescription.service');
const { asyncHandler } = require('../utils/helpers');

const router = express.Router();
router.use(authenticate);

// GET /api/prescriptions — Patient's prescriptions
router.get('/', asyncHandler(async (req, res) => {
  if (!req.user.patientId) return res.status(403).json({ error: 'Patient access only' });
  const { page, limit } = req.query;
  const result = await prescriptionService.getPatientPrescriptions(
    req.user.patientId, parseInt(page) || 1, parseInt(limit) || 20
  );
  res.json(result);
}));

// GET /api/prescriptions/reminders — Patient's upcoming medication reminders
router.get('/reminders', asyncHandler(async (req, res) => {
  if (!req.user.patientId) return res.status(403).json({ error: 'Patient access only' });
  const reminders = await prescriptionService.getPatientReminders(req.user.patientId);
  res.json(reminders);
}));

// GET /api/prescriptions/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const prescription = await prescriptionService.getPrescriptionById(req.params.id);
  const isOwnerPatient = req.user.patientId && prescription.patientId === req.user.patientId;
  const isPrescribingDoctor = req.user.doctorId && prescription.doctorId === req.user.doctorId;
  const isAdmin = req.user.role === 'ADMIN';
  if (!isOwnerPatient && !isPrescribingDoctor && !isAdmin) {
    return res.status(403).json({ error: 'Not authorized to view this prescription' });
  }
  res.json(prescription);
}));

module.exports = router;
