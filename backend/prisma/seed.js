const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...\n');

  // ─── Create Specialisations ───
  const specialisations = [
    { name: 'Cardiology', description: 'Heart and cardiovascular system' },
    { name: 'Dermatology', description: 'Skin, hair, and nail conditions' },
    { name: 'Neurology', description: 'Brain and nervous system disorders' },
    { name: 'Orthopedics', description: 'Bones, joints, and musculoskeletal system' },
    { name: 'Pediatrics', description: 'Medical care for infants, children, and adolescents' },
    { name: 'Psychiatry', description: 'Mental health and behavioral disorders' },
    { name: 'General Practice', description: 'Primary healthcare and general medical conditions' },
    { name: 'Ophthalmology', description: 'Eye and vision care' },
    { name: 'ENT', description: 'Ear, nose, and throat conditions' },
    { name: 'Gynecology', description: 'Female reproductive health' },
  ];

  for (const spec of specialisations) {
    await prisma.specialisation.upsert({
      where: { name: spec.name },
      update: { description: spec.description },
      create: spec,
    });
  }
  console.log(`✅ ${specialisations.length} specialisations created`);

  // ─── Create Admin User ───
  const adminPasswordHash = await bcrypt.hash('Admin@123', 12);
  await prisma.user.upsert({
    where: { email: 'admin@healthcare.com' },
    update: {
      role: 'ADMIN',
      firstName: 'System',
      lastName: 'Admin',
    },
    create: {
      email: 'admin@healthcare.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      firstName: 'System',
      lastName: 'Admin',
      phone: '+1234567890',
    },
  });
  console.log('✅ Admin user created (admin@healthcare.com / Admin@123)');

  // ─── Create Sample Doctor ───
  const cardiology = await prisma.specialisation.findUnique({ where: { name: 'Cardiology' } });
  const doctorPasswordHash = await bcrypt.hash('Doctor@123', 12);

  const doctorUser = await prisma.user.upsert({
    where: { email: 'dr.smith@healthcare.com' },
    update: {
      role: 'DOCTOR',
      firstName: 'John',
      lastName: 'Smith',
    },
    create: {
      email: 'dr.smith@healthcare.com',
      passwordHash: doctorPasswordHash,
      role: 'DOCTOR',
      firstName: 'John',
      lastName: 'Smith',
      phone: '+1234567891',
    },
  });

  const doctor = await prisma.doctor.upsert({
    where: { userId: doctorUser.id },
    update: {
      specialisationId: cardiology.id,
      licenseNumber: 'MED-2024-001',
      bio: 'Experienced cardiologist with 15 years of practice. Specializes in preventive cardiology and heart failure management.',
      isActive: true,
    },
    create: {
      userId: doctorUser.id,
      specialisationId: cardiology.id,
      licenseNumber: 'MED-2024-001',
      bio: 'Experienced cardiologist with 15 years of practice. Specializes in preventive cardiology and heart failure management.',
    },
  });

  // Set working hours (Mon-Fri, 9 AM - 5 PM, 30 min slots)
  for (let day = 1; day <= 5; day++) {
    await prisma.doctorWorkingHours.upsert({
      where: { doctorId_dayOfWeek: { doctorId: doctor.id, dayOfWeek: day } },
      update: {
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 30,
      },
      create: {
        doctorId: doctor.id,
        dayOfWeek: day,
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 30,
      },
    });
  }
  console.log('✅ Sample doctor created (dr.smith@healthcare.com / Doctor@123)');

  // ─── Create Second Doctor ───
  const dermatology = await prisma.specialisation.findUnique({ where: { name: 'Dermatology' } });
  const doctor2PasswordHash = await bcrypt.hash('Doctor@123', 12);

  const doctor2User = await prisma.user.upsert({
    where: { email: 'dr.jones@healthcare.com' },
    update: {
      role: 'DOCTOR',
      firstName: 'Sarah',
      lastName: 'Jones',
    },
    create: {
      email: 'dr.jones@healthcare.com',
      passwordHash: doctor2PasswordHash,
      role: 'DOCTOR',
      firstName: 'Sarah',
      lastName: 'Jones',
      phone: '+1234567892',
    },
  });

  const doctor2 = await prisma.doctor.upsert({
    where: { userId: doctor2User.id },
    update: {
      specialisationId: dermatology.id,
      licenseNumber: 'MED-2024-002',
      bio: 'Board-certified dermatologist specializing in cosmetic and medical dermatology.',
      isActive: true,
    },
    create: {
      userId: doctor2User.id,
      specialisationId: dermatology.id,
      licenseNumber: 'MED-2024-002',
      bio: 'Board-certified dermatologist specializing in cosmetic and medical dermatology.',
    },
  });

  for (let day = 1; day <= 5; day++) {
    await prisma.doctorWorkingHours.upsert({
      where: { doctorId_dayOfWeek: { doctorId: doctor2.id, dayOfWeek: day } },
      update: {
        startTime: '10:00',
        endTime: '18:00',
        slotDurationMinutes: 20,
      },
      create: {
        doctorId: doctor2.id,
        dayOfWeek: day,
        startTime: '10:00',
        endTime: '18:00',
        slotDurationMinutes: 20,
      },
    });
  }
  console.log('✅ Second doctor created (dr.jones@healthcare.com / Doctor@123)');

  // ─── Create Sample Patient ───
  const patientPasswordHash = await bcrypt.hash('Patient@123', 12);
  const patientUser = await prisma.user.upsert({
    where: { email: 'patient@healthcare.com' },
    update: {
      role: 'PATIENT',
      firstName: 'Jane',
      lastName: 'Doe',
    },
    create: {
      email: 'patient@healthcare.com',
      passwordHash: patientPasswordHash,
      role: 'PATIENT',
      firstName: 'Jane',
      lastName: 'Doe',
      phone: '+1234567893',
    },
  });
  
  await prisma.patient.upsert({
    where: { userId: patientUser.id },
    update: {
      dateOfBirth: new Date('1990-05-15'),
      gender: 'Female',
      address: '123 Main Street, Springfield',
    },
    create: {
      userId: patientUser.id,
      dateOfBirth: new Date('1990-05-15'),
      gender: 'Female',
      address: '123 Main Street, Springfield',
    },
  });
  console.log('✅ Sample patient created (patient@healthcare.com / Patient@123)');

  console.log('\n🎉 Seed completed successfully!');
  console.log('\n📋 Login Credentials:');
  console.log('   Admin:   admin@healthcare.com   / Admin@123');
  console.log('   Doctor:  dr.smith@healthcare.com / Doctor@123');
  console.log('   Doctor:  dr.jones@healthcare.com / Doctor@123');
  console.log('   Patient: patient@healthcare.com  / Patient@123');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
