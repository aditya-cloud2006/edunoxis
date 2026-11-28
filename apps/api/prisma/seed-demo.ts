import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Missing DIRECT_URL or DATABASE_URL environment variable.');
  process.exit(1);
}

const superEmail = (process.env.SEED_SUPER_EMAIL || 'owner@edunoxis-demo.local').trim().toLowerCase();
const superPassword = (process.env.SEED_SUPER_PASSWORD || '').trim();
const demoPassword = (process.env.SEED_DEMO_PASSWORD || '').trim();

if (superPassword.length < 10) {
  console.error('Set SEED_SUPER_PASSWORD (at least 10 characters) before running seed:demo.');
  process.exit(1);
}
if (demoPassword.length < 8) {
  console.error('Set SEED_DEMO_PASSWORD (at least 8 characters) before running seed:demo.');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

function pastIsoWeekday(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() - 2);
  if (d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

const STUDENT_NAMES = [
  'Aarav Sharma', 'Ananya Verma', 'Vihaan Nair', 'Diya Patel', 'Kabir Joshi',
  'Priya Gupta', 'Rohan Gupta', 'Ishita Tiwari', 'Reyansh Dubey', 'Saanvi Kulkarni',
  'Arjun Mehta', 'Meera Saxena', 'Vivaan Deshmukh', 'Kavya Thakur', 'Aditya Bhatt',
  'Niharika Jain', 'Devansh Chauhan', 'Myra Rao', 'Siddharth Kapoor', 'Pari Malhotra',
  'Krishiv Agrawal', 'Aadhya Pandey', 'Rudra Sengupta', 'Navya Mishra', 'Atharv Kulkarni',
  'Ira Chaturvedi', 'Yug Bansal', 'Tanya Trivedi', 'Harshvardhan Soni', 'Zoya Khan',
];

const GUARDIAN_NAMES = [
  'Rajesh Sharma', 'Sandeep Verma', 'Suresh Nair', 'Mahesh Patel', 'Alok Joshi',
  'Deepak Gupta', 'Deepak Gupta', 'Prakash Tiwari', 'Vivek Dubey', 'Nitin Kulkarni',
  'Karan Mehta', 'Anil Saxena', 'Ramesh Deshmukh', 'Vinod Thakur', 'Pankaj Bhatt',
  'Amit Jain', 'Manoj Chauhan', 'Srinivas Rao', 'Sanjay Kapoor', 'Rakesh Malhotra',
  'Gaurav Agrawal', 'Dinesh Pandey', 'Subhash Sengupta', 'Ashok Mishra', 'Milind Kulkarni',
  'Rohit Chaturvedi', 'Nikhil Bansal', 'Harish Trivedi', 'Ravindra Soni', 'Imran Khan',
];

async function main() {
  console.log('Seeding Edunoxis DEMO database (fake demo data only)...');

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

  const superHash = await bcrypt.hash(superPassword, 12);
  const existingSuper = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', username: 'superadmin' } });
  if (existingSuper) {
    await prisma.user.update({
      where: { id: existingSuper.id },
      data: { email: superEmail, passwordHash: superHash, mustChangePassword: false, status: 'ACTIVE' },
    });
  } else {
    await prisma.user.create({
      data: {
        role: 'SUPER_ADMIN',
        name: 'Demo Platform Owner',
        username: 'superadmin',
        email: superEmail,
        passwordHash: superHash,
        mustChangePassword: false,
      },
    });
  }

  const demoSchool = await prisma.school.upsert({
    where: { code: 'SVM-01' },
    create: {
      code: 'SVM-01',
      name: 'Saraswati Vidya Mandir (Demo)',
      displayName: 'Saraswati Vidya Mandir',
      shortName: 'SVM',
      tagline: 'Knowledge · Character · Excellence',
      institutionType: 'SCHOOL',
      city: 'Bhopal',
      planId: standard.id,
      status: 'ACTIVE',
      expiryDate: new Date('2027-03-31T00:00:00Z'),
    },
    update: {
      displayName: 'Saraswati Vidya Mandir',
      shortName: 'SVM',
      tagline: 'Knowledge · Character · Excellence',
      institutionType: 'SCHOOL',
    },
  });

  await prisma.subscriptionInvoice.upsert({
    where: { invoiceNo: 'INV-DEMO-1040' },
    create: {
      invoiceNo: 'INV-DEMO-1040',
      schoolId: demoSchool.id,
      planName: standard.name,
      amount: standard.priceMonthly,
      status: 'PAID',
      paidAt: new Date(),
    },
    update: {},
  });

  const demoHash = await bcrypt.hash(demoPassword, 10);
  const staffSeeds = [
    { role: 'PRINCIPAL' as const, name: 'Sunita Rao', username: 'principal', email: 'principal@svm01-demo.local', phone: '9826000001' },
    { role: 'ACCOUNTANT' as const, name: 'Amit Jain', username: 'accounts', email: 'accounts@svm01-demo.local', phone: '9826000002' },
    { role: 'LIBRARIAN' as const, name: 'Geeta Nair', username: 'library', email: 'library@svm01-demo.local', phone: '9826000003' },
    { role: 'CLERK' as const, name: 'Ravi Thakur', username: 'office', email: 'office@svm01-demo.local', phone: '9826000004' },
  ];

  for (const s of staffSeeds) {
    await prisma.user.upsert({
      where: { schoolId_username: { schoolId: demoSchool.id, username: s.username } },
      create: {
        schoolId: demoSchool.id,
        role: s.role,
        name: s.name,
        username: s.username,
        email: s.email,
        phone: s.phone,
        passwordHash: demoHash,
        mustChangePassword: false,
      },
      update: { passwordHash: demoHash, mustChangePassword: false, email: s.email, phone: s.phone },
    });
  }

  const teacherDefs = [
    { name: 'Mahesh Tiwari', username: 't.mahesh', subject: 'Mathematics', phone: '9826011111' },
    { name: 'Rajni Gupta', username: 't.rajni', subject: 'Mathematics', phone: '9826012222' },
    { name: 'Neha Kulkarni', username: 't.neha', subject: 'English', phone: '9826013333' },
    { name: 'Pankaj Dubey', username: 't.pankaj', subject: 'Science', phone: '9826014444' },
    { name: 'Rekha Soni', username: 't.rekha', subject: 'Hindi', phone: '9826015555' },
  ];

  const teachers = [];
  for (const t of teacherDefs) {
    const u = await prisma.user.upsert({
      where: { schoolId_username: { schoolId: demoSchool.id, username: t.username } },
      create: {
        schoolId: demoSchool.id,
        role: 'TEACHER',
        name: t.name,
        username: t.username,
        email: `${t.username}@svm01-demo.local`,
        phone: t.phone,
        subject: t.subject,
        passwordHash: demoHash,
        mustChangePassword: false,
      },
      update: { passwordHash: demoHash, mustChangePassword: false, subject: t.subject, phone: t.phone },
    });
    teachers.push(u);
  }

  const classSpecs = [
    { name: 'Class 6-A', teacher: teachers[0] },
    { name: 'Class 6-B', teacher: teachers[1] },
    { name: 'Class 7-A', teacher: teachers[2] },
    { name: 'Class 8-A', teacher: teachers[3] },
  ];

  const classes = [];
  for (const spec of classSpecs) {
    const cls = await prisma.classSection.upsert({
      where: { schoolId_name: { schoolId: demoSchool.id, name: spec.name } },
      create: { schoolId: demoSchool.id, name: spec.name, classTeacherId: spec.teacher.id },
      update: { classTeacherId: spec.teacher.id },
    });
    classes.push(cls);
  }

  const subjectsForAll = [
    { subject: 'Mathematics', teacherIdx: 0 },
    { subject: 'English', teacherIdx: 2 },
    { subject: 'Science', teacherIdx: 3 },
    { subject: 'Hindi', teacherIdx: 4 },
    { subject: 'Social Science', teacherIdx: 1 },
  ];

  for (let c = 0; c < classes.length; c++) {
    const cls = classes[c];
    for (let s = 0; s < subjectsForAll.length; s++) {
      const def = subjectsForAll[s];
      const teacher = c === 1 && def.subject === 'Mathematics' ? teachers[1] : teachers[def.teacherIdx];
      await prisma.subjectAllocation.upsert({
        where: { schoolId_classId_subject: { schoolId: demoSchool.id, classId: cls.id, subject: def.subject } },
        create: { schoolId: demoSchool.id, classId: cls.id, subject: def.subject, teacherId: teacher.id },
        update: { teacherId: teacher.id },
      });
    }
  }

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const times = ['08:30', '09:20', '10:15', '11:10', '12:00'];
  for (const cls of classes) {
    for (const day of days) {
      for (let p = 0; p < times.length; p++) {
        const sub = subjectsForAll[(days.indexOf(day) + p) % subjectsForAll.length];
        const teacher = cls.id === classes[1].id && sub.subject === 'Mathematics' ? teachers[1] : teachers[sub.teacherIdx];
        await prisma.timetableSlot.upsert({
          where: { schoolId_classId_day_time: { schoolId: demoSchool.id, classId: cls.id, day, time: times[p] } },
          create: {
            schoolId: demoSchool.id,
            classId: cls.id,
            day,
            time: times[p],
            subject: sub.subject,
            teacherId: teacher.id,
          },
          update: { subject: sub.subject, teacherId: teacher.id },
        });
      }
    }
  }

  let route1 = await prisma.transportRoute.findFirst({ where: { schoolId: demoSchool.id, name: 'Route 1 · Arera Colony' } });
  if (!route1) {
    route1 = await prisma.transportRoute.create({
      data: {
        schoolId: demoSchool.id,
        name: 'Route 1 · Arera Colony',
        busNumber: 'MP04 AB 1234',
        driverName: 'Ramprasad Yadav',
        driverPhone: '9826100001',
        pickupTime: '07:10',
        dropTime: '14:40',
        stops: ['Arera Colony', 'E-5 Market', 'Shahpura', 'School Campus'],
      },
    });
  }

  let route2 = await prisma.transportRoute.findFirst({ where: { schoolId: demoSchool.id, name: 'Route 2 · MP Nagar' } });
  if (!route2) {
    route2 = await prisma.transportRoute.create({
      data: {
        schoolId: demoSchool.id,
        name: 'Route 2 · MP Nagar',
        busNumber: 'MP04 CD 5678',
        driverName: 'Harish Patel',
        driverPhone: '9826100002',
        pickupTime: '07:20',
        dropTime: '14:50',
        stops: ['Board Office', 'MP Nagar Zone II', 'Habibganj', 'School Campus'],
      },
    });
  }

  const students = [];
  for (let i = 0; i < STUDENT_NAMES.length; i++) {
    const cls = classes[i % classes.length];
    const roll = Math.floor(i / classes.length) + 1;
    const admNo = `ADM${2401 + i}`;
    const phone = i === 5 || i === 6 ? '9827010685' : `98270${String(10000 + i).padStart(5, '0')}`;
    const st = await prisma.student.upsert({
      where: { schoolId_admNo: { schoolId: demoSchool.id, admNo } },
      create: {
        schoolId: demoSchool.id,
        admNo,
        name: STUDENT_NAMES[i],
        classId: cls.id,
        roll,
        guardianName: GUARDIAN_NAMES[i],
        guardianPhone: phone,
        attendancePct: 84 + (i % 15),
        routeId: i % 2 === 0 ? route1.id : route2.id,
      },
      update: {
        classId: cls.id,
        guardianPhone: phone,
        routeId: i % 2 === 0 ? route1.id : route2.id,
      },
    });
    students.push(st);
  }

  // Seed 7 recent school days of attendance
  const attDates = [0, 1, 2, 3, 4, 5, 6].map(pastIsoWeekday);
  for (const date of attDates) {
    for (let i = 0; i < students.length; i++) {
      const st = students[i];
      const status = (i + attDates.indexOf(date)) % 11 === 0 ? 'ABSENT' : 'PRESENT';
      await prisma.attendanceRecord.upsert({
        where: { schoolId_studentId_date: { schoolId: demoSchool.id, studentId: st.id, date } },
        create: {
          schoolId: demoSchool.id,
          classId: st.classId,
          studentId: st.id,
          date,
          status,
          markedById: teachers[i % classes.length].id,
        },
        update: { status },
      });
    }
  }

  // Seed Fee Invoices & Receipts
  for (let i = 0; i < students.length; i++) {
    const st = students[i];
    const oct = await prisma.feeInvoice.upsert({
      where: { schoolId_studentId_month: { schoolId: demoSchool.id, studentId: st.id, month: 'October 2026' } },
      create: {
        schoolId: demoSchool.id,
        studentId: st.id,
        month: 'October 2026',
        total: 4500,
        paid: 4500,
        status: 'PAID',
        dueDate: '2026-10-10',
        mode: 'UPI',
        receiptNo: `RCP-OCT-${2401 + i}`,
        paidAt: new Date('2026-10-08T10:00:00Z'),
      },
      update: {},
    });
    await prisma.feePayment.upsert({
      where: { schoolId_receiptNo: { schoolId: demoSchool.id, receiptNo: `RCP-OCT-${2401 + i}` } },
      create: {
        schoolId: demoSchool.id,
        invoiceId: oct.id,
        amount: 4500,
        mode: 'UPI',
        receiptNo: `RCP-OCT-${2401 + i}`,
      },
      update: {},
    });

    const novPaid = i % 3 === 0 ? 4500 : i % 3 === 1 ? 2000 : 0;
    const novStatus = novPaid === 4500 ? 'PAID' : novPaid > 0 ? 'PARTIAL' : 'OVERDUE';
    const nov = await prisma.feeInvoice.upsert({
      where: { schoolId_studentId_month: { schoolId: demoSchool.id, studentId: st.id, month: 'November 2026' } },
      create: {
        schoolId: demoSchool.id,
        studentId: st.id,
        month: 'November 2026',
        total: 4500,
        paid: novPaid,
        status: novStatus,
        dueDate: '2026-11-10',
        mode: novPaid > 0 ? 'Card' : '-',
        receiptNo: novPaid > 0 ? `RCP-NOV-${2401 + i}` : null,
      },
      update: {},
    });
    if (novPaid > 0) {
      await prisma.feePayment.upsert({
        where: { schoolId_receiptNo: { schoolId: demoSchool.id, receiptNo: `RCP-NOV-${2401 + i}` } },
        create: {
          schoolId: demoSchool.id,
          invoiceId: nov.id,
          amount: novPaid,
          mode: 'Card',
          receiptNo: `RCP-NOV-${2401 + i}`,
        },
        update: {},
      });
    }
  }

  // Seed ExamMarks & ExamResults
  const examSubjects = ['Mathematics', 'English', 'Science', 'Hindi', 'Social Science'];
  for (let i = 0; i < students.length; i++) {
    const st = students[i];
    const marks: number[] = [];
    for (let s = 0; s < examSubjects.length; s++) {
      const score = 70 + ((i * 3 + s * 7) % 28);
      marks.push(score);
      await prisma.examMark.upsert({
        where: {
          schoolId_academicYear_examName_studentId_subject: {
            schoolId: demoSchool.id,
            academicYear: '2026-27',
            examName: 'Half Yearly',
            studentId: st.id,
            subject: examSubjects[s],
          },
        },
        create: {
          schoolId: demoSchool.id,
          academicYear: '2026-27',
          examName: 'Half Yearly',
          studentId: st.id,
          subject: examSubjects[s],
          score,
          maxScore: 100,
          enteredById: teachers[s % teachers.length].id,
        },
        update: { score },
      });
    }
    const total = marks.reduce((a, b) => a + b, 0);
    const pct = Math.round((total / (examSubjects.length * 100)) * 100);
    const grade = pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B' : 'C';
    await prisma.examResult.upsert({
      where: { schoolId_examName_studentId: { schoolId: demoSchool.id, examName: 'Half Yearly', studentId: st.id } },
      create: { schoolId: demoSchool.id, examName: 'Half Yearly', studentId: st.id, marks, total, pct, grade },
      update: { marks, total, pct, grade },
    });
  }

  // Assignments, Notices, Events, Library Books
  const existingAssignments = await prisma.assignment.count({ where: { schoolId: demoSchool.id } });
  if (existingAssignments === 0) {
    await prisma.assignment.createMany({
      data: [
        { schoolId: demoSchool.id, classId: classes[0].id, teacherId: teachers[0].id, title: 'Fractions & Decimals Practice Sheet', subject: 'Mathematics', dueDate: '2026-12-05' },
        { schoolId: demoSchool.id, classId: classes[1].id, teacherId: teachers[1].id, title: 'Linear Equations Exercise 4B', subject: 'Mathematics', dueDate: '2026-12-06' },
        { schoolId: demoSchool.id, classId: classes[0].id, teacherId: teachers[3].id, title: 'Photosynthesis Lab Diagram', subject: 'Science', dueDate: '2026-12-07' },
      ],
    });
  }

  const existingNotices = await prisma.notice.count({ where: { schoolId: demoSchool.id } });
  if (existingNotices === 0) {
    await prisma.notice.createMany({
      data: [
        { schoolId: demoSchool.id, title: 'Half-Yearly Exam Schedule Released', body: 'Examinations begin 10 Dec 2026. Download timetables from your portal.', audience: 'ALL' },
        { schoolId: demoSchool.id, title: 'Parent-Teacher Meeting (PTM)', body: 'PTM scheduled this Saturday from 09:30 AM to 01:00 PM in respective classrooms.', audience: 'PARENTS' },
        { schoolId: demoSchool.id, title: 'Marks Verification Deadline', body: 'All faculty must finalize Half-Yearly marks before Friday 5 PM.', audience: 'STAFF' },
      ],
    });
  }

  const existingEvents = await prisma.event.count({ where: { schoolId: demoSchool.id } });
  if (existingEvents === 0) {
    await prisma.event.createMany({
      data: [
        { schoolId: demoSchool.id, title: 'Parent-Teacher Meeting', date: '2026-12-05', type: 'PTM' },
        { schoolId: demoSchool.id, title: 'Half-Yearly Examinations Begin', date: '2026-12-10', type: 'EXAM' },
        { schoolId: demoSchool.id, title: 'Annual Sports Day', date: '2026-12-20', type: 'EVENT' },
      ],
    });
  }

  const existingBooks = await prisma.libraryBook.count({ where: { schoolId: demoSchool.id } });
  if (existingBooks === 0) {
    const book = await prisma.libraryBook.create({
      data: { schoolId: demoSchool.id, title: 'Concepts of Physics Vol 1', author: 'H.C. Verma', category: 'Science', copies: 10, available: 9 },
    });
    await prisma.libraryIssue.create({
      data: {
        schoolId: demoSchool.id,
        bookId: book.id,
        studentId: students[5].id, // Priya Gupta
        issuedDate: pastIsoWeekday(5),
        dueDate: '2026-12-15',
        status: 'ISSUED',
      },
    });
  }

  console.log(
    `Demo seed complete: 1 Super Admin (${superEmail}), School SVM-01 (${classes.length} classes, ${teachers.length} teachers, ${students.length} students).`
  );
  console.log('Guardian demo OTP login: School SVM-01, Mobile 9827010685 (Priya & Rohan Gupta), OTP 1234 (when ALLOW_DEMO_OTP=true).');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
