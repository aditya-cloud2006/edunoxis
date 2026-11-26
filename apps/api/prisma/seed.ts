import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  console.log('Seeding multi-tenant School ERP PostgreSQL database...');

  const basic = await prisma.plan.upsert({
    where: { code: 'basic' },
    create: {
      code: 'basic',
      name: 'Basic',
      priceMonthly: 4999,
      studentLimit: 300,
      features: ['Students & Staff Management', 'Daily Attendance', 'Notice Board', 'Student & Parent Mobile App'],
    },
    update: { priceMonthly: 4999 },
  });

  const standard = await prisma.plan.upsert({
    where: { code: 'standard' },
    create: {
      code: 'standard',
      name: 'Standard',
      priceMonthly: 9999,
      studentLimit: 1000,
      features: ['Everything in Basic', 'Dedicated Teacher Logins', 'Fee Collection & Receipts', 'Exams & Report Cards', 'Assignments & Timetable'],
    },
    update: { priceMonthly: 9999 },
  });

  const premium = await prisma.plan.upsert({
    where: { code: 'premium' },
    create: {
      code: 'premium',
      name: 'Premium',
      priceMonthly: 19999,
      studentLimit: 3000,
      features: ['Everything in Standard', 'Online Payment Gateway', 'SMS & WhatsApp Alerts', 'Transport & Library Modules', 'Priority Support'],
    },
    update: { priceMonthly: 19999 },
  });

  // ---- Platform owner. Production: password MUST come from the environment. Never a hard-coded credential. ----
  const isProd = process.env.NODE_ENV === 'production';
  const superEmail = (process.env.SEED_SUPER_EMAIL || 'superadmin@schoolerp.local').toLowerCase();
  const superPassword = process.env.SEED_SUPER_PASSWORD || (isProd ? '' : 'Super@Demo12345');
  if (isProd && (superPassword.length < 12 || !/[a-z]/.test(superPassword) || !/[A-Z]/.test(superPassword) || !/\d/.test(superPassword))) {
    throw new Error('Production seed requires SEED_SUPER_EMAIL and a strong SEED_SUPER_PASSWORD (12+ chars, upper, lower, digit).');
  }
  const existingSuper = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', username: 'superadmin' } });
  if (!existingSuper) {
    await prisma.user.create({
      data: { role: 'SUPER_ADMIN', name: 'Platform Owner', username: 'superadmin', email: superEmail, passwordHash: await bcrypt.hash(superPassword, 12), mustChangePassword: isProd },
    });
    console.log(`Created Super Admin (${superEmail})${isProd ? ' - must change password at first login' : ''}.`);
  }
  if (isProd) {
    console.log('Production seed done (plans + super admin only). No demo data created.');
    return;
  }

  const svm = await prisma.school.upsert({
    where: { code: 'SVM-01' },
    create: {
      code: 'SVM-01',
      name: 'Saraswati Vidya Mandir',
      city: 'Bhopal',
      planId: standard.id,
      status: 'ACTIVE',
      expiryDate: new Date('2027-03-31T00:00:00Z'),
    },
    update: {},
  });

  const lfs = await prisma.school.upsert({
    where: { code: 'LFS-02' },
    create: {
      code: 'LFS-02',
      name: 'Little Flower School',
      city: 'Indore',
      planId: premium.id,
      status: 'ACTIVE',
      expiryDate: new Date('2027-06-30T00:00:00Z'),
    },
    update: {},
  });

  await prisma.subscriptionInvoice.upsert({
    where: { invoiceNo: 'INV-1040' },
    create: { invoiceNo: 'INV-1040', schoolId: svm.id, planName: 'Standard', amount: 3999, status: 'PAID', paidAt: new Date() },
    update: {},
  });
  await prisma.subscriptionInvoice.upsert({
    where: { invoiceNo: 'INV-1042' },
    create: { invoiceNo: 'INV-1042', schoolId: lfs.id, planName: 'Premium', amount: 6999, status: 'PAID', paidAt: new Date() },
    update: {},
  });

  const adminHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || 'Demo@12345', 10);
  const accHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || 'Demo@12345', 10);
  const libHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || 'Demo@12345', 10);
  const officeHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || 'Demo@12345', 10);
  const teacherHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || 'Demo@12345', 10);

  const officeSeeds = [
    { role: 'PRINCIPAL' as const, name: 'Sunita Rao', username: 'principal', email: 'principal@svm01.edu.in', phone: '9826000001', hash: adminHash },
    { role: 'ACCOUNTANT' as const, name: 'Amit Jain', username: 'accounts', email: 'accounts@svm01.edu.in', phone: '9826000002', hash: accHash },
    { role: 'LIBRARIAN' as const, name: 'Geeta Nair', username: 'library', email: 'library@svm01.edu.in', phone: '9826000003', hash: libHash },
    { role: 'CLERK' as const, name: 'Ravi Thakur', username: 'office', email: 'office@svm01.edu.in', phone: '9826000004', hash: officeHash },
  ];

  for (const s of officeSeeds) {
    await prisma.user.upsert({
      where: { schoolId_username: { schoolId: svm.id, username: s.username } },
      create: {
        schoolId: svm.id,
        role: s.role,
        name: s.name,
        username: s.username,
        email: s.email,
        passwordHash: s.hash,
        phone: s.phone,
      },
      update: { email: s.email, phone: s.phone },
    });
  }

  const teacherSeeds = [
    ['Mahesh Tiwari', 'Mathematics'],
    ['Rajni Gupta', 'Mathematics'],
    ['Neha Kulkarni', 'English'],
    ['Peter DSouza', 'English'],
    ['Pankaj Dubey', 'Science'],
    ['Smita Joshi', 'Science'],
    ['Rekha Soni', 'Hindi'],
    ['Om Prakash', 'Hindi'],
    ['Anjali Verma', 'Social Science'],
    ['Suresh Patel', 'Social Science'],
    ['Kiran Bhatt', 'Computer Science'],
    ['Tarun Saxena', 'Computer Science'],
  ] as const;

  const teacherUsers = [];
  for (let i = 0; i < teacherSeeds.length; i++) {
    const [name, subject] = teacherSeeds[i];
    const first = name.split(' ')[0].toLowerCase();
    const username = `t.${first}`;
    const email = `${first}@svm01.edu.in`;
    const phone = `98260${11111 + i * 1111}`;
    const user = await prisma.user.upsert({
      where: { schoolId_username: { schoolId: svm.id, username } },
      create: {
        schoolId: svm.id,
        role: 'TEACHER',
        name,
        username,
        email,
        subject,
        passwordHash: teacherHash,
        phone,
      },
      update: { email, phone },
    });
    teacherUsers.push(user);
  }
  const mahesh = teacherUsers[0];
  const rajni = teacherUsers[1];

  const class6A = await prisma.classSection.upsert({
    where: { schoolId_name: { schoolId: svm.id, name: 'Class 6-A' } },
    create: { schoolId: svm.id, name: 'Class 6-A', classTeacherId: mahesh.id },
    update: {},
  });

  const class6B = await prisma.classSection.upsert({
    where: { schoolId_name: { schoolId: svm.id, name: 'Class 6-B' } },
    create: { schoolId: svm.id, name: 'Class 6-B', classTeacherId: rajni.id },
    update: {},
  });

  await prisma.subjectAllocation.upsert({
    where: { schoolId_classId_subject: { schoolId: svm.id, classId: class6A.id, subject: 'Mathematics' } },
    create: { schoolId: svm.id, classId: class6A.id, subject: 'Mathematics', teacherId: mahesh.id },
    update: {},
  });

  await prisma.subjectAllocation.upsert({
    where: { schoolId_classId_subject: { schoolId: svm.id, classId: class6B.id, subject: 'Mathematics' } },
    create: { schoolId: svm.id, classId: class6B.id, subject: 'Mathematics', teacherId: rajni.id },
    update: {},
  });

  const route1 = await prisma.transportRoute.create({
    data: {
      schoolId: svm.id,
      name: 'Route 1 · Arera Colony',
      busNumber: 'MP04 AB 1234',
      driverName: 'Ramprasad',
      driverPhone: '9826100001',
      pickupTime: '07:10',
      dropTime: '14:40',
      stops: ['Arera Colony', 'E-5 Market', 'Shahpura', 'School'],
    },
  });

  const priya = await prisma.student.upsert({
    where: { schoolId_admNo: { schoolId: svm.id, admNo: 'ADM2406' } },
    create: {
      schoolId: svm.id,
      admNo: 'ADM2406',
      name: 'Priya Gupta',
      classId: class6A.id,
      roll: 1,
      guardianName: 'Deepak Gupta',
      guardianPhone: '9827010685',
      attendancePct: 94,
      routeId: route1.id,
    },
    update: {},
  });

  await prisma.student.upsert({
    where: { schoolId_admNo: { schoolId: svm.id, admNo: 'ADM2401' } },
    create: {
      schoolId: svm.id,
      admNo: 'ADM2401',
      name: 'Aarav Sharma',
      classId: class6A.id,
      roll: 2,
      guardianName: 'Rajesh Sharma',
      guardianPhone: '9827010000',
      attendancePct: 91,
      routeId: route1.id,
    },
    update: {},
  });

  await prisma.student.upsert({
    where: { schoolId_admNo: { schoolId: svm.id, admNo: 'ADM2418' } },
    create: {
      schoolId: svm.id,
      admNo: 'ADM2418',
      name: 'Vihaan Sharma',
      classId: class6B.id,
      roll: 1,
      guardianName: 'Manoj Sharma',
      guardianPhone: '9827012329',
      attendancePct: 89,
      routeId: route1.id,
    },
    update: {},
  });

  // Second tenant school admin & student to prove strict multi-tenant isolation
  await prisma.user.upsert({
    where: { schoolId_username: { schoolId: lfs.id, username: 'principal' } },
    create: { schoolId: lfs.id, role: 'PRINCIPAL', name: 'Dr. Kavita Mehta', username: 'principal', passwordHash: adminHash },
    update: {},
  });

  await prisma.feeInvoice.upsert({
    where: { schoolId_studentId_month: { schoolId: svm.id, studentId: priya.id, month: 'November 2026' } },
    create: { schoolId: svm.id, studentId: priya.id, month: 'November 2026', total: 4500, paid: 0, status: 'OVERDUE', dueDate: '2026-11-10' },
    update: {},
  });

  await prisma.examResult.upsert({
    where: { schoolId_examName_studentId: { schoolId: svm.id, examName: 'Half Yearly', studentId: priya.id } },
    create: { schoolId: svm.id, examName: 'Half Yearly', studentId: priya.id, marks: [85, 89, 94, 83, 87, 92], total: 530, pct: 88, grade: 'A' },
    update: {},
  });

  const demoSubjects = ['English', 'Hindi', 'Maths', 'Science', 'Social Science', 'Computer'];
  const demoScores = [85, 89, 94, 83, 87, 92];
  for (let i = 0; i < demoSubjects.length; i++) {
    await prisma.examMark.upsert({
      where: { schoolId_academicYear_examName_studentId_subject: { schoolId: svm.id, academicYear: '2026-27', examName: 'Half Yearly', studentId: priya.id, subject: demoSubjects[i] } },
      create: { schoolId: svm.id, academicYear: '2026-27', examName: 'Half Yearly', studentId: priya.id, subject: demoSubjects[i], score: demoScores[i], maxScore: 100 },
      update: {},
    });
  }

  await prisma.notice.create({
    data: {
      schoolId: svm.id,
      title: 'Half-Yearly Exam Schedule Released',
      body: 'Examinations commence from 10 December 2026.',
      audience: 'ALL',
    },
  });

  console.log('Demo logins (DEV ONLY): school SVM-01 principal / accounts / library / office / t.<firstname>, password = SEED_DEMO_PASSWORD (default Demo@12345).');
  console.log('Seed complete. Demo School Codes: SVM-01 (Saraswati Vidya Mandir), LFS-02 (Little Flower School).');
  console.log('Seeded Plans:', basic.name, standard.name, premium.name);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
