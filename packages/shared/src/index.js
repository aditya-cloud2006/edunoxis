// Shared seed data and domain helpers for the School ERP demo.
// Designed to mirror backend API contracts for seamless integration.

export const schoolInfo = {
  name: 'Saraswati Vidya Mandir',
  city: 'Bhopal',
  session: '2026-27',
};

export const subjects = [
  'Hindi',
  'English',
  'Mathematics',
  'Science',
  'Social Science',
  'Computer Science',
];

export const classes = [
  'Class 1-A', 'Class 2-A', 'Class 3-A', 'Class 4-A', 'Class 5-A', 'Class 6-A',
  'Class 6-B', 'Class 7-A', 'Class 8-A', 'Class 8-B', 'Class 9-A', 'Class 10-A',
];

// ---------- Students ----------
const firstNames = [
  'Aarav', 'Vihaan', 'Ananya', 'Diya', 'Rohan', 'Priya', 'Kabir', 'Ishita',
  'Arjun', 'Saanvi', 'Aditya', 'Meera', 'Yash', 'Kavya', 'Harsh', 'Riya',
];
const lastNames = ['Sharma', 'Verma', 'Patel', 'Singh', 'Gupta', 'Joshi', 'Yadav', 'Mishra'];
const parentFirstNames = ['Rajesh', 'Sunil', 'Manoj', 'Anil', 'Vikas', 'Deepak', 'Ramesh', 'Sanjay'];

export const students = Array.from({ length: 72 }, (_, i) => {
  const lastName = lastNames[(i * 3 + Math.floor(i / 16)) % lastNames.length];
  return {
    id: i + 1,
    admNo: `ADM${2400 + i + 1}`,
    name: `${firstNames[i % 16]} ${lastName}`,
    cls: classes[i % classes.length],
    roll: Math.floor(i / classes.length) + 1,
    guardian: `${parentFirstNames[i % parentFirstNames.length]} ${lastName}`,
    phone: `98270${String(10000 + i * 137).slice(0, 5)}`,
    attendance: 82 + ((i * 7) % 17),
    routeId: (i % 3) + 1,
  };
});

export const studentsOf = (cls) => students.filter((s) => s.cls === cls);

// ---------- Teachers, Staff & Allocation ----------
const teacherSeeds = [
  ['Mahesh Tiwari', 'Mathematics'], ['Rajni Gupta', 'Mathematics'],
  ['Neha Kulkarni', 'English'], ['Peter DSouza', 'English'],
  ['Pankaj Dubey', 'Science'], ['Smita Joshi', 'Science'],
  ['Rekha Soni', 'Hindi'], ['Om Prakash', 'Hindi'],
  ['Anjali Verma', 'Social Science'], ['Suresh Patel', 'Social Science'],
  ['Kiran Bhatt', 'Computer Science'], ['Tarun Saxena', 'Computer Science'],
];

export const teachers = teacherSeeds.map(([name, subject], i) => ({
  id: i + 1,
  name,
  role: 'Teacher',
  subject,
  phone: `98260${11111 + i * 1111}`,
  status: i === 6 ? 'On Leave' : 'Active',
  username: `t.${name.split(' ')[0].toLowerCase()}`,
  password: 'teacher@123',
}));

export const staff = [
  ...teachers,
  { id: 13, name: 'Sunita Rao', role: 'Principal', subject: '-', phone: '9826000001', status: 'Active', username: 'principal', password: 'admin@123' },
  { id: 14, name: 'Amit Jain', role: 'Accountant', subject: '-', phone: '9826000002', status: 'Active', username: 'accounts', password: 'acc@123' },
  { id: 15, name: 'Geeta Nair', role: 'Librarian', subject: '-', phone: '9826000003', status: 'Active', username: 'library', password: 'lib@123' },
  { id: 16, name: 'Ravi Thakur', role: 'Office Clerk', subject: '-', phone: '9826000004', status: 'Active', username: 'office', password: 'office@123' },
];

const bySubject = Object.fromEntries(subjects.map((s) => [s, teachers.filter((t) => t.subject === s)]));

export const allocation = classes.map((cls, ci) => ({
  cls,
  classTeacherId: teachers[(ci * 5) % 12].id,
  subjects: subjects.map((s) => ({
    subject: s,
    teacherId: bySubject[s][ci < 6 ? 0 : 1].id,
  })),
}));

export const teacherName = (id) => staff.find((t) => t.id === id)?.name || '-';
export const teacherClasses = (tid) =>
  allocation.flatMap((a) =>
    a.subjects.filter((x) => x.teacherId === tid).map((x) => ({ cls: a.cls, subject: x.subject }))
  );
export const classTeacherOf = (tid) => allocation.filter((a) => a.classTeacherId === tid).map((a) => a.cls);

// ---------- Timetable ----------
export const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const periodTimes = ['08:00', '08:45', '09:30', '10:30', '11:15', '12:00'];

export function timetableFor(cls) {
  const ci = classes.indexOf(cls);
  const a = allocation[ci];
  return days.map((d, di) => ({
    day: d,
    periods: periodTimes.map((t, pi) => {
      const subject = subjects[(di + pi + ci) % 6];
      return {
        time: t,
        subject,
        teacher: teacherName(a.subjects.find((x) => x.subject === subject).teacherId),
      };
    }),
  }));
}

export function teacherTimetable(tid) {
  const mine = teacherClasses(tid);
  return days.map((d, di) => ({
    day: d,
    periods: periodTimes.map((t, pi) => {
      for (const m of mine) {
        if (subjects[(di + pi + classes.indexOf(m.cls)) % 6] === m.subject) {
          return { time: t, subject: m.subject, cls: m.cls };
        }
      }
      return { time: t, subject: 'Free', cls: '' };
    }),
  }));
}

// ---------- Fees & Results ----------
const feeStatusSeed = ['Paid', 'Paid', 'Due', 'Partial', 'Paid', 'Overdue'];
export const fees = students.map((s, i) => {
  const status = feeStatusSeed[i % feeStatusSeed.length];
  const total = 4500;
  const paid = status === 'Paid' ? total : status === 'Partial' ? 2000 : 0;
  return {
    id: s.id,
    student: s.name,
    cls: s.cls,
    month: 'November 2026',
    total,
    paid,
    status,
    due: '10 Nov 2026',
  };
});

export const examList = ['Unit Test 1', 'Half Yearly'];
export const calcGrade = (pct) =>
  pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : pct >= 33 ? 'C' : 'F';

export const makeExamResults = (offset = 0) =>
  students.map((s, i) => {
    const marks = subjects.map((_, j) => Math.min(99, 42 + ((i * 13 + j * 17 + offset) % 54)));
    const total = marks.reduce((a, b) => a + b, 0);
    const pct = Math.round((total / (subjects.length * 100)) * 100);
    return { id: s.id, student: s.name, cls: s.cls, marks, total, pct, grade: calcGrade(pct) };
  });

export const results = makeExamResults(0);
export const examResultsSeed = {
  'Unit Test 1': makeExamResults(7),
  'Half Yearly': results,
};

// ---------- Assignments ----------
const homeworkSeeds = [
  ['Fractions Practice (20 Problems)', 'Mathematics'],
  ['Essay: My Native Village', 'English'],
  ['Photosynthesis Diagram Chart', 'Science'],
  ['Hindi Grammar Worksheet', 'Hindi'],
  ['Map of India Activity', 'Social Science'],
  ['Basic HTML Page Exercise', 'Computer Science'],
];

export const assignments = classes.flatMap((cls, ci) =>
  [0, 1].map((k) => {
    const [title, subject] = homeworkSeeds[(ci + k * 3) % 6];
    const teacherId = allocation[ci].subjects.find((x) => x.subject === subject).teacherId;
    const total = studentsOf(cls).length;
    const submitted = (ci * 2 + k * 3) % (total + 1);
    return {
      id: ci * 2 + k + 1,
      title,
      subject,
      cls,
      teacherId,
      due: `${27 + k} Nov 2026`,
      submitted,
      total,
      status: submitted === total ? 'Submitted' : 'Pending',
    };
  })
);

// ---------- Notices & Events ----------
export const notices = [
  {
    id: 1,
    title: 'Half-Yearly Exam Schedule Released',
    body: 'Examinations will commence from 10 December 2026. The complete date sheet is available in the Timetable & Events section.',
    date: '24 Nov 2026',
    audience: 'All',
  },
  {
    id: 2,
    title: 'Parent-Teacher Meeting (PTM)',
    body: 'The Parent-Teacher Meeting will be held on Saturday, 29 November 2026 from 10:00 AM to 01:00 PM.',
    date: '23 Nov 2026',
    audience: 'Parents',
  },
  {
    id: 3,
    title: 'Mandatory Winter Uniform',
    body: 'All students are requested to wear the prescribed winter uniform starting 1 December 2026.',
    date: '20 Nov 2026',
    audience: 'All',
  },
  {
    id: 4,
    title: 'Monthly Staff Review Meeting',
    body: 'All teaching and administrative staff are requested to attend a brief review meeting on Friday at 02:30 PM.',
    date: '19 Nov 2026',
    audience: 'Staff',
  },
];

export const events = [
  { id: 1, date: '29 Nov 2026', title: 'Parent-Teacher Meeting', type: 'PTM' },
  { id: 2, date: '05 Dec 2026', title: 'Annual Science Exhibition', type: 'Event' },
  { id: 3, date: '10 Dec 2026', title: 'Half-Yearly Examinations Begin', type: 'Exam' },
  { id: 4, date: '25 Dec 2026', title: 'Christmas Holiday', type: 'Holiday' },
  { id: 5, date: '26 Jan 2027', title: 'Republic Day Celebration', type: 'Holiday' },
];

// ---------- Leaves ----------
export const studentLeaves = [
  { id: 1, student: students[5].name, cls: students[5].cls, from: '27 Nov 2026', to: '28 Nov 2026', reason: 'Fever and viral cold', status: 'Pending' },
  { id: 2, student: students[17].name, cls: students[17].cls, from: '26 Nov 2026', to: '26 Nov 2026', reason: 'Family wedding ceremony', status: 'Pending' },
  { id: 3, student: students[2].name, cls: students[2].cls, from: '20 Nov 2026', to: '21 Nov 2026', reason: 'Urgent family work', status: 'Approved' },
  { id: 4, student: students[30].name, cls: students[30].cls, from: '18 Nov 2026', to: '18 Nov 2026', reason: 'Doctor appointment', status: 'Approved' },
];

export const staffLeaves = [
  { id: 1, name: 'Rekha Soni', type: 'Medical', from: '24 Nov 2026', to: '29 Nov 2026', status: 'Approved' },
  { id: 2, name: 'Kiran Bhatt', type: 'Casual', from: '30 Nov 2026', to: '30 Nov 2026', status: 'Pending' },
  { id: 3, name: 'Smita Joshi', type: 'Casual', from: '02 Dec 2026', to: '03 Dec 2026', status: 'Pending' },
];

// ---------- Transport, Library, Help Desk & Diary ----------
export const routes = [
  { id: 1, name: 'Route 1 · Arera Colony', bus: 'MP04 AB 1234', driver: 'Ramprasad', phone: '9826100001', pickup: '07:10', drop: '14:40', stops: ['Arera Colony', 'E-5 Market', 'Shahpura', 'School'], students: 38 },
  { id: 2, name: 'Route 2 · Kolar Road', bus: 'MP04 CD 5678', driver: 'Shyamlal', phone: '9826100002', pickup: '07:00', drop: '14:50', stops: ['Kolar Chauraha', 'Lalghati', 'Bhopal Talkies', 'School'], students: 31 },
  { id: 3, name: 'Route 3 · Misrod', bus: 'MP04 EF 9012', driver: 'Bablu Khan', phone: '9826100003', pickup: '07:15', drop: '14:35', stops: ['Misrod', 'Ratnagiri', 'Habibganj', 'School'], students: 27 },
];

export const libraryCatalog = [
  { id: 1, title: 'Panchatantra Tales', author: 'Vishnu Sharma', category: 'Literature', copies: 5, available: 4 },
  { id: 2, title: 'Wings of Fire', author: 'A.P.J. Abdul Kalam', category: 'Biography', copies: 4, available: 3 },
  { id: 3, title: 'Mathematics Magic', author: 'NCERT', category: 'Mathematics', copies: 8, available: 7 },
  { id: 4, title: 'NCERT Science Lab Manual', author: 'NCERT', category: 'Science', copies: 6, available: 6 },
  { id: 5, title: 'Discovery of India', author: 'Jawaharlal Nehru', category: 'History', copies: 3, available: 3 },
  { id: 6, title: 'Computer Fundamentals', author: 'P.K. Sinha', category: 'Computer Science', copies: 5, available: 5 },
];

export const libraryIssues = [
  { id: 1, student: students[5].name, cls: students[5].cls, book: 'Panchatantra Tales', issued: '15 Nov 2026', due: '29 Nov 2026', status: 'Issued' },
  { id: 2, student: students[5].name, cls: students[5].cls, book: 'Wings of Fire', issued: '02 Nov 2026', due: '16 Nov 2026', status: 'Overdue' },
  { id: 3, student: students[9].name, cls: students[9].cls, book: 'Mathematics Magic', issued: '20 Nov 2026', due: '04 Dec 2026', status: 'Issued' },
  { id: 4, student: students[20].name, cls: students[20].cls, book: 'NCERT Science Lab Manual', issued: '10 Nov 2026', due: '24 Nov 2026', status: 'Returned' },
];

export const helpdesk = [
  { id: 1, from: `${students[5].guardian} (Parent)`, studentId: students[5].id, subject: 'Morning Bus Delay', text: 'Route 1 bus has been arriving 15 minutes late for the past 3 days.', date: '24 Nov 2026', status: 'Open', reply: '' },
  { id: 2, from: `${students[12].guardian} (Parent)`, studentId: students[12].id, subject: 'October Fee Receipt Missing', text: 'Unable to locate the October fee receipt in the parent app.', date: '23 Nov 2026', status: 'Open', reply: '' },
  { id: 3, from: 'Neha Kulkarni (Teacher)', studentId: null, subject: 'Classroom Projector Issue', text: 'The projector in Class 8-A is not powering on.', date: '22 Nov 2026', status: 'Resolved', reply: 'Maintenance technician replaced the power cable and verified operation.' },
];

export const diaryEntries = [
  { id: 1, cls: 'Class 6-A', teacherId: allocation[5].subjects[2].teacherId, subject: 'Mathematics', toStudentId: null, toLabel: 'Entire Class', text: 'Please bring your geometry box and Mathematics notebook tomorrow.', date: '24 Nov 2026' },
  { id: 2, cls: 'Class 6-A', teacherId: allocation[5].subjects[1].teacherId, subject: 'English', toStudentId: students[5].id, toLabel: `${students[5].name} (Parent)`, text: `${students[5].name} wrote an excellent essay in today's English period.`, date: '23 Nov 2026' },
  { id: 3, cls: 'Class 6-A', teacherId: allocation[5].classTeacherId, subject: 'Class Teacher', toStudentId: null, toLabel: 'Entire Class', text: 'Reminder: Parent-Teacher Meeting is scheduled for Saturday at 10:00 AM.', date: '22 Nov 2026' },
];

// ---------- Super Admin Seed Data ----------
export const plans = [
  { id: 'basic', name: 'Basic', price: 4999, studentLimit: 300, features: ['Students & Staff Management', 'Daily Attendance', 'Notice Board', 'Student & Parent Mobile App'] },
  { id: 'standard', name: 'Standard', price: 9999, studentLimit: 1000, features: ['Everything in Basic', 'Dedicated Teacher Logins', 'Fee Collection & Receipts', 'Exams & Report Cards', 'Assignments & Timetable'] },
  { id: 'premium', name: 'Premium', price: 19999, studentLimit: 3000, features: ['Everything in Standard', 'Online Payment Gateway', 'SMS & WhatsApp Alerts', 'Transport & Library Modules', 'Priority Support'] },
];

export const schools = [
  { id: 1, code: 'SVM-01', name: 'Saraswati Vidya Mandir', city: 'Bhopal', plan: 'Standard', students: 842, status: 'Active', expiry: '31 Mar 2027' },
  { id: 2, code: 'LFS-02', name: 'Little Flower School', city: 'Indore', plan: 'Premium', students: 1630, status: 'Active', expiry: '30 Jun 2027' },
  { id: 3, code: 'GBP-03', name: 'Gyan Bharti Public School', city: 'Jabalpur', plan: 'Basic', students: 254, status: 'Active', expiry: '15 Dec 2026' },
  { id: 4, code: 'SMC-04', name: 'St. Mary Convent', city: 'Gwalior', plan: 'Standard', students: 710, status: 'Trial', expiry: '05 Dec 2026' },
  { id: 5, code: 'ASN-05', name: 'Adarsh Shiksha Niketan', city: 'Ujjain', plan: 'Basic', students: 198, status: 'Expired', expiry: '30 Oct 2026' },
  { id: 6, code: 'DPA-06', name: 'Delhi Public Academy', city: 'Sagar', plan: 'Premium', students: 1204, status: 'Active', expiry: '28 Feb 2027' },
];

export const payments = [
  { id: 'INV-1042', school: 'Little Flower School', plan: 'Premium', amount: 19999, date: '22 Nov 2026', status: 'Paid' },
  { id: 'INV-1041', school: 'Delhi Public Academy', plan: 'Premium', amount: 19999, date: '18 Nov 2026', status: 'Paid' },
  { id: 'INV-1040', school: 'Saraswati Vidya Mandir', plan: 'Standard', amount: 9999, date: '10 Nov 2026', status: 'Paid' },
  { id: 'INV-1039', school: 'Adarsh Shiksha Niketan', plan: 'Basic', amount: 4999, date: '30 Oct 2026', status: 'Overdue' },
  { id: 'INV-1038', school: 'Gyan Bharti Public School', plan: 'Basic', amount: 4999, date: '15 Oct 2026', status: 'Paid' },
];

export const revenueByMonth = [
  { m: 'Jun', v: 14 }, { m: 'Jul', v: 17 }, { m: 'Aug', v: 19 }, { m: 'Sep', v: 22 }, { m: 'Oct', v: 24 }, { m: 'Nov', v: 28 },
];

export const weeklyAttendance = [
  { m: 'Mon', v: 94 }, { m: 'Tue', v: 92 }, { m: 'Wed', v: 95 }, { m: 'Thu', v: 90 }, { m: 'Fri', v: 93 }, { m: 'Sat', v: 88 },
];
