import React, { createContext, useContext, useMemo, useState } from 'react';
import { DEFAULT_API_BASE } from '@school/ui';

export const SCHOOL_NAME = 'Saraswati Vidya Mandir';
export const SCHOOL_CITY = 'Bhopal';
export const TODAY_LABEL = '25 Nov 2026';

export const SUBJECTS = [
  'Hindi',
  'English',
  'Mathematics',
  'Science',
  'Social Science',
  'Computer Science',
];

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const PERIOD_TIMES = ['08:00', '08:45', '09:30', '10:30', '11:15', '12:00'];
export const EXAM_LIST = ['Unit Test 1', 'Half Yearly'];

export const SEED_STUDENTS = [
  { id: 6, admNo: 'ADM2406', name: 'Priya Gupta', cls: 'Class 6-A', roll: 1, guardian: 'Deepak Gupta', phone: '9827010685', attendance: 94, routeId: 1, classTeacher: 'Rekha Soni' },
  { id: 1, admNo: 'ADM2401', name: 'Aarav Sharma', cls: 'Class 1-A', roll: 1, guardian: 'Rajesh Sharma', phone: '9827010000', attendance: 89, routeId: 2, classTeacher: 'Mahesh Tiwari' },
  { id: 18, admNo: 'ADM2418', name: 'Vihaan Patel', cls: 'Class 6-B', roll: 2, guardian: 'Manoj Patel', phone: '9827012329', attendance: 91, routeId: 3, classTeacher: 'Smita Joshi' },
];

const SEED_FEES = [
  { id: 6, studentId: 6, month: 'November 2026', total: 4500, paid: 0, status: 'Overdue', due: '10 Nov 2026', mode: '-', receiptNo: '' },
  { id: 1, studentId: 1, month: 'November 2026', total: 4500, paid: 4500, status: 'Paid', due: '10 Nov 2026', mode: 'UPI', receiptNo: 'RCP-2601' },
  { id: 18, studentId: 18, month: 'November 2026', total: 4500, paid: 2000, status: 'Partial', due: '10 Nov 2026', mode: 'Cash', receiptNo: 'RCP-2618' },
];

const SEED_HOMEWORK = [
  { id: 1, title: 'Fractions Practice (20 Problems)', subject: 'Mathematics', cls: 'Class 6-A', teacher: 'Mahesh Tiwari', due: '27 Nov 2026', status: 'Pending' },
  { id: 2, title: 'Essay: My Native Village', subject: 'English', cls: 'Class 6-A', teacher: 'Neha Kulkarni', due: '28 Nov 2026', status: 'Pending' },
  { id: 3, title: 'Photosynthesis Diagram Chart', subject: 'Science', cls: 'Class 1-A', teacher: 'Pankaj Dubey', due: '28 Nov 2026', status: 'Pending' },
  { id: 4, title: 'Basic HTML Page Exercise', subject: 'Computer Science', cls: 'Class 6-B', teacher: 'Tarun Saxena', due: '29 Nov 2026', status: 'Pending' },
];

const SEED_EXAM_MARKS = {
  'Unit Test 1': [81, 86, 91, 78, 84, 88],
  'Half Yearly': [85, 89, 94, 83, 87, 92],
};

const SEED_DIARY = [
  { id: 1, cls: 'Class 6-A', teacher: 'Mahesh Tiwari', subject: 'Mathematics', text: 'Please bring your geometry box and Mathematics notebook tomorrow.', date: '24 Nov 2026' },
  { id: 2, cls: 'Class 6-A', teacher: 'Neha Kulkarni', subject: 'English', text: "Priya wrote an excellent essay in today's English period.", date: '23 Nov 2026' },
  { id: 3, cls: 'Class 6-A', teacher: 'Rekha Soni', subject: 'Class Teacher', text: 'Reminder: Parent-Teacher Meeting is scheduled for Saturday at 10:00 AM.', date: '22 Nov 2026' },
];

const SEED_LEAVES = [
  { id: 1, studentId: 6, from: '27 Nov 2026', to: '28 Nov 2026', reason: 'Fever and viral cold', status: 'Pending' },
  { id: 2, studentId: 18, from: '26 Nov 2026', to: '26 Nov 2026', reason: 'Family wedding ceremony', status: 'Pending' },
];

const SEED_ROUTES = [
  { id: 1, name: 'Route 1 · Arera Colony', bus: 'MP04 AB 1234', driver: 'Ramprasad', phone: '9826100001', pickup: '07:10', drop: '14:40', stops: ['Arera Colony', 'E-5 Market', 'Shahpura', 'School'] },
  { id: 2, name: 'Route 2 · Kolar Road', bus: 'MP04 CD 5678', driver: 'Shyamlal', phone: '9826100002', pickup: '07:00', drop: '14:50', stops: ['Kolar Chauraha', 'Lalghati', 'Bhopal Talkies', 'School'] },
  { id: 3, name: 'Route 3 · Misrod', bus: 'MP04 EF 9012', driver: 'Bablu Khan', phone: '9826100003', pickup: '07:15', drop: '14:35', stops: ['Misrod', 'Ratnagiri', 'Habibganj', 'School'] },
];

const SEED_LIBRARY = [
  { id: 1, studentId: 6, book: 'Panchatantra Tales', issued: '15 Nov 2026', due: '29 Nov 2026', status: 'Issued' },
  { id: 2, studentId: 6, book: 'Wings of Fire', issued: '02 Nov 2026', due: '16 Nov 2026', status: 'Overdue' },
  { id: 3, studentId: 1, book: 'Mathematics Magic', issued: '20 Nov 2026', due: '04 Dec 2026', status: 'Issued' },
];

export const SEED_EVENTS = [
  { id: 1, date: '29 Nov 2026', title: 'Parent-Teacher Meeting', type: 'PTM' },
  { id: 2, date: '05 Dec 2026', title: 'Annual Science Exhibition', type: 'Event' },
  { id: 3, date: '10 Dec 2026', title: 'Half-Yearly Examinations Begin', type: 'Exam' },
  { id: 4, date: '25 Dec 2026', title: 'Christmas Holiday', type: 'Holiday' },
  { id: 5, date: '26 Jan 2027', title: 'Republic Day Celebration', type: 'Holiday' },
];

const SEED_TICKETS = [
  { id: 1, studentId: 6, subject: 'Morning Bus Delay', status: 'Open', reply: '' },
];

export const SEED_NOTICES = [
  { id: 1, title: 'Half-Yearly Exam Schedule Released', body: 'Examinations will commence from 10 December 2026. The complete date sheet is available in Events.', date: '24 Nov 2026', audience: 'All' },
  { id: 2, title: 'Parent-Teacher Meeting (PTM)', body: 'The Parent-Teacher Meeting will be held on Saturday, 29 November 2026 from 10:00 AM to 01:00 PM.', date: '23 Nov 2026', audience: 'Parents' },
  { id: 3, title: 'Mandatory Winter Uniform', body: 'All students are requested to wear the prescribed winter uniform starting 1 December 2026.', date: '20 Nov 2026', audience: 'All' },
];

export const SEED_TEACHERS = [
  { id: 1, name: 'Mahesh Tiwari', subject: 'Mathematics', username: 't.mahesh', password: 'teacher@123', assignedClasses: ['Class 1-A', 'Class 6-A'], classTeacherOf: ['Class 1-A'] },
  { id: 2, name: 'Rajni Gupta', subject: 'Mathematics', username: 't.rajni', password: 'teacher@123', assignedClasses: ['Class 6-B', 'Class 8-A'], classTeacherOf: ['Class 6-B'] },
  { id: 3, name: 'Neha Kulkarni', subject: 'English', username: 't.neha', password: 'teacher@123', assignedClasses: ['Class 6-A', 'Class 8-A'], classTeacherOf: [] },
];

export const SEED_CLASS_ROSTER = [
  { id: 101, roll: 1, name: 'Aarav Sharma', cls: 'Class 1-A', guardian: 'Rajesh Sharma', phone: '9827010000', attendance: 92 },
  { id: 102, roll: 2, name: 'Ananya Verma', cls: 'Class 1-A', guardian: 'Sunil Verma', phone: '9827010137', attendance: 95 },
  { id: 103, roll: 3, name: 'Kabir Patel', cls: 'Class 1-A', guardian: 'Manoj Patel', phone: '9827010274', attendance: 88 },
  { id: 6, roll: 1, name: 'Priya Gupta', cls: 'Class 6-A', guardian: 'Deepak Gupta', phone: '9827010685', attendance: 94 },
  { id: 202, roll: 2, name: 'Rohan Joshi', cls: 'Class 6-A', guardian: 'Anil Joshi', phone: '9827010822', attendance: 91 },
  { id: 203, roll: 3, name: 'Diya Singh', cls: 'Class 6-A', guardian: 'Vikas Singh', phone: '9827010959', attendance: 96 },
  { id: 18, roll: 1, name: 'Vihaan Patel', cls: 'Class 6-B', guardian: 'Manoj Patel', phone: '9827012329', attendance: 91 },
  { id: 302, roll: 2, name: 'Ishita Yadav', cls: 'Class 6-B', guardian: 'Ramesh Yadav', phone: '9827012466', attendance: 89 },
  { id: 303, roll: 3, name: 'Aditya Mishra', cls: 'Class 6-B', guardian: 'Sanjay Mishra', phone: '9827012603', attendance: 93 },
  { id: 401, roll: 1, name: 'Meera Sharma', cls: 'Class 8-A', guardian: 'Rajesh Sharma', phone: '9827013011', attendance: 94 },
  { id: 402, roll: 2, name: 'Yash Verma', cls: 'Class 8-A', guardian: 'Sunil Verma', phone: '9827013148', attendance: 87 },
];

export function timetableForDay(dayIndex) {
  const teachers = ['Rekha Soni', 'Neha Kulkarni', 'Mahesh Tiwari', 'Pankaj Dubey', 'Anjali Verma', 'Kiran Bhatt'];
  return PERIOD_TIMES.map((time, pi) => {
    const si = (dayIndex + pi) % SUBJECTS.length;
    return { time, subject: SUBJECTS[si], teacher: teachers[si] };
  });
}

export function formatDateIso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDateLabel(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
}

function buildInitialAttendance() {
  const map = {};
  const now = new Date();
  const recentSchoolDays = [];
  let offset = 1;
  while (recentSchoolDays.length < 4 && offset < 12) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    if (d.getDay() !== 0) recentSchoolDays.push(formatDateIso(d));
    offset += 1;
  }
  const allClasses = [...new Set(SEED_CLASS_ROSTER.map((s) => s.cls))];
  for (const cls of allClasses) {
    const roster = SEED_CLASS_ROSTER.filter((s) => s.cls === cls);
    recentSchoolDays.forEach((dateIso, dIdx) => {
      const marks = {};
      roster.forEach((stu) => {
        marks[stu.id] = (stu.id + dIdx) % 7 === 0 ? 'Absent' : 'Present';
      });
      map[`${cls}|${dateIso}`] = marks;
    });
  }
  return map;
}

const MobileStoreContext = createContext(null);

export function MobileStoreProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('edunoxis_mobile_theme') || 'light'; } catch { return 'light'; }
  });
  const [apiBaseUrl, setApiBaseUrlState] = useState(DEFAULT_API_BASE);
  const [schoolCode, setSchoolCode] = useState('SVM-01');
  const [activeSchoolName, setActiveSchoolName] = useState(SCHOOL_NAME);
  const [currentStudent, setCurrentStudent] = useState(null);
  const [currentTeacher, setCurrentTeacher] = useState(null);

  const [fees, setFees] = useState(SEED_FEES);
  const [homework, setHomework] = useState(SEED_HOMEWORK);
  const [diary, setDiary] = useState(SEED_DIARY);
  const [leaves, setLeaves] = useState(SEED_LEAVES);
  const [tickets, setTickets] = useState(SEED_TICKETS);
  const [staffLeaves, setStaffLeaves] = useState([
    { id: 1, teacherName: 'Rajni Gupta', type: 'Casual', from: '10 Nov 2026', to: '10 Nov 2026', status: 'Approved' },
  ]);
  const [classAttendance, setClassAttendance] = useState(buildInitialAttendance);
  const [teacherMarks, setTeacherMarks] = useState({});
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2600);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('edunoxis_mobile_theme', next); } catch {}
  };

  const setApiBaseUrl = (url) => {
    const trimmed = url.trim().replace(/\/+$/, '');
    if (trimmed) setApiBaseUrlState(trimmed);
  };

  async function apiPost(path, payload) {
    const res = await fetch(`${apiBaseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.error || 'Request failed');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  const sendOtpRemote = async (codeInput, phone) => {
    const cleanPhone = phone.trim();
    const cleanCode = codeInput.trim().toUpperCase() || 'SVM-01';
    if (cleanPhone.length < 5) return { error: 'Please enter a valid mobile number', demoOtp: null };
    setSchoolCode(cleanCode);
    try {
      const data = await apiPost('/public/auth/otp/send', { schoolCode: cleanCode, phone: cleanPhone });
      return { error: null, demoOtp: data?.demoOtp || '1234' };
    } catch (e) {
      if (e.status) return { error: e.message, demoOtp: null };
      return { error: null, demoOtp: '1234' };
    }
  };

  const signInRemote = async (codeInput, phone, otp) => {
    const cleanCode = codeInput.trim().toUpperCase() || 'SVM-01';
    const cleanPhone = phone.trim();
    const cleanOtp = otp.trim();
    if (cleanPhone.length < 5) return 'Please enter a valid mobile number';
    setSchoolCode(cleanCode);
    try {
      const data = await apiPost('/public/auth/login/student', { schoolCode: cleanCode, phone: cleanPhone, otp: cleanOtp });
      if (data?.school?.name) setActiveSchoolName(data.school.name);
      const matched = SEED_STUDENTS.find((s) => s.admNo === data?.student?.admNo || s.phone === cleanPhone) || SEED_STUDENTS[0];
      setCurrentTeacher(null);
      setCurrentStudent(matched);
      return null;
    } catch (e) {
      if (e.status) return e.message;
      if (cleanOtp !== '1234') return 'Invalid OTP. Use demo OTP: 1234';
      const matched = SEED_STUDENTS.find((s) => s.phone === cleanPhone) || SEED_STUDENTS[0];
      setCurrentTeacher(null);
      setCurrentStudent(matched);
      return null;
    }
  };

  const signInTeacherRemote = async (codeInput, username, password) => {
    const cleanCode = codeInput.trim().toUpperCase() || 'SVM-01';
    setSchoolCode(cleanCode);
    try {
      const data = await apiPost('/public/auth/login/teacher', { schoolCode: cleanCode, username: username.trim(), password });
      if (data?.school?.name) setActiveSchoolName(data.school.name);
      const matched = SEED_TEACHERS.find((t) => t.username.toLowerCase() === username.trim().toLowerCase()) || SEED_TEACHERS[0];
      setCurrentStudent(null);
      setCurrentTeacher(matched);
      return null;
    } catch (e) {
      if (e.status) return e.message;
      const matched = SEED_TEACHERS.find((t) => t.username.toLowerCase() === username.trim().toLowerCase() && t.password === password);
      if (!matched) return 'Invalid Teacher Login ID or Password';
      setCurrentStudent(null);
      setCurrentTeacher(matched);
      return null;
    }
  };

  const fetchAuthConfig = async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/public/auth/config`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  };

  const signInWithGoogleTokenRemote = async (idToken, codeInput) => {
    try {
      const data = await apiPost('/public/auth/google', { idToken, schoolCode: codeInput?.trim() || undefined });
      if (data?.user?.role === 'TEACHER') {
        setCurrentStudent(null);
        setCurrentTeacher(SEED_TEACHERS[0]);
      } else {
        setCurrentTeacher(null);
        setCurrentStudent(SEED_STUDENTS[0]);
      }
      return null;
    } catch (e) {
      if (e.status) return e.message;
      return `Unable to reach backend API at ${apiBaseUrl}`;
    }
  };

  const signOut = () => {
    setCurrentStudent(null);
    setCurrentTeacher(null);
  };

  // Student helpers
  const myFee = useMemo(() => {
    if (!currentStudent) return SEED_FEES[0];
    return fees.find((f) => f.studentId === currentStudent.id) || {
      id: currentStudent.id, studentId: currentStudent.id, month: 'November 2026', total: 4500, paid: 0, status: 'Due', due: '10 Nov 2026', mode: '-', receiptNo: '',
    };
  }, [fees, currentStudent]);

  const payCurrentFee = (mode) => {
    const updated = {
      ...myFee,
      paid: myFee.total,
      status: 'Paid',
      mode,
      receiptNo: myFee.receiptNo || `RCP-${2700 + myFee.studentId}`,
    };
    setFees((prev) => prev.map((f) => (f.studentId === myFee.studentId ? updated : f)));
    return updated;
  };

  const submitHomework = (id) => {
    setHomework((prev) => prev.map((h) => (h.id === id ? { ...h, status: 'Submitted' } : h)));
  };

  const applyLeave = ({ from, to, reason }) => {
    setLeaves((prev) => [
      { id: Date.now(), studentId: currentStudent.id, from, to: to || from, reason: reason.trim(), status: 'Pending' },
      ...prev,
    ]);
  };

  const submitTicket = (subject) => {
    setTickets((prev) => [
      { id: Date.now(), studentId: currentStudent.id, subject: subject.trim(), status: 'Open', reply: '' },
      ...prev,
    ]);
  };

  // Teacher helpers
  const rosterFor = (cls) => SEED_CLASS_ROSTER.filter((s) => s.cls === cls);
  const attendanceFor = (cls, dateIso) => classAttendance[`${cls}|${dateIso}`] || {};
  const hasSavedAttendance = (cls, dateIso) => Boolean(classAttendance[`${cls}|${dateIso}`]);
  const saveClassAttendance = (cls, marks, dateIso) => {
    setClassAttendance((prev) => ({ ...prev, [`${cls}|${dateIso}`]: { ...marks } }));
  };

  const attendanceHistoryFor = (cls) => {
    const prefix = `${cls}|`;
    return Object.entries(classAttendance)
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, marks]) => {
        const dateIso = k.slice(prefix.length);
        const vals = Object.values(marks);
        const presentCount = vals.filter((v) => v === 'Present').length;
        const absentCount = vals.filter((v) => v === 'Absent').length;
        const totalCount = vals.length;
        return {
          dateIso,
          dateLabel: formatDateLabel(dateIso),
          presentCount,
          absentCount,
          totalCount,
          pct: totalCount === 0 ? 0 : Math.round((presentCount / totalCount) * 100),
          marks,
        };
      })
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  };

  const publishHomework = ({ cls, title, due }) => {
    setHomework((prev) => [
      {
        id: Date.now(),
        title: title.trim(),
        subject: currentTeacher.subject,
        cls,
        teacher: currentTeacher.name,
        due: due || '30 Nov 2026',
        status: 'Pending',
      },
      ...prev,
    ]);
  };

  const markFor = (exam, cls, studentId) => teacherMarks[`${exam}|${cls}`]?.[studentId] ?? (72 + (studentId % 23));
  const saveClassMarks = (exam, cls, scores) => {
    setTeacherMarks((prev) => ({ ...prev, [`${exam}|${cls}`]: { ...scores } }));
  };

  const sendDiaryNote = ({ cls, text }) => {
    setDiary((prev) => [
      { id: Date.now(), cls, teacher: currentTeacher.name, subject: currentTeacher.subject, text: text.trim(), date: TODAY_LABEL },
      ...prev,
    ]);
  };

  const applyTeacherLeave = ({ type, from, to }) => {
    setStaffLeaves((prev) => [
      { id: Date.now(), teacherName: currentTeacher.name, type, from, to: to || from, status: 'Pending' },
      ...prev,
    ]);
  };

  const updateStudentLeaveStatus = (leaveId, status) => {
    setLeaves((prev) => prev.map((l) => (l.id === leaveId ? { ...l, status } : l)));
  };

  const resultFor = (exam) => {
    const marks = SEED_EXAM_MARKS[exam] || SEED_EXAM_MARKS['Half Yearly'];
    const total = marks.reduce((a, b) => a + b, 0);
    const pct = Math.round((total / (SUBJECTS.length * 100)) * 100);
    const grade = pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : 'C';
    return { exam, marks, total, pct, grade };
  };

  const value = {
    theme,
    toggleTheme,
    apiBaseUrl,
    setApiBaseUrl,
    schoolCode,
    activeSchoolName,
    currentStudent,
    currentTeacher,
    toastMsg,
    showToast,
    sendOtpRemote,
    signInRemote,
    signInTeacherRemote,
    fetchAuthConfig,
    signInWithGoogleTokenRemote,
    signOut,
    // Student data & actions
    myFee,
    payCurrentFee,
    myHomework: currentStudent ? homework.filter((h) => h.cls === currentStudent.cls) : [],
    submitHomework,
    myDiary: currentStudent ? diary.filter((d) => d.cls === currentStudent.cls) : [],
    myLeaves: currentStudent ? leaves.filter((l) => l.studentId === currentStudent.id) : [],
    applyLeave,
    myRoute: currentStudent ? SEED_ROUTES.find((r) => r.id === currentStudent.routeId) || SEED_ROUTES[0] : SEED_ROUTES[0],
    myLibraryBooks: currentStudent ? SEED_LIBRARY.filter((b) => b.studentId === currentStudent.id) : [],
    myTickets: currentStudent ? tickets.filter((t) => t.studentId === currentStudent.id) : [],
    submitTicket,
    visibleNotices: SEED_NOTICES.filter((n) => n.audience !== 'Staff'),
    resultFor,
    // Teacher data & actions
    rosterFor,
    attendanceFor,
    hasSavedAttendance,
    saveClassAttendance,
    attendanceHistoryFor,
    teacherHomework: currentTeacher ? homework.filter((h) => currentTeacher.assignedClasses.includes(h.cls)) : [],
    publishHomework,
    markFor,
    saveClassMarks,
    teacherDiary: currentTeacher ? diary.filter((d) => currentTeacher.assignedClasses.includes(d.cls)) : [],
    sendDiaryNote,
    myStaffLeaves: currentTeacher ? staffLeaves.filter((l) => l.teacherName === currentTeacher.name) : [],
    applyTeacherLeave,
    classTeacherStudentLeaves: currentTeacher?.classTeacherOf?.length
      ? leaves.filter((l) => SEED_STUDENTS.some((s) => currentTeacher.classTeacherOf.includes(s.cls) && s.id === l.studentId))
      : [],
    updateStudentLeaveStatus,
  };

  return <MobileStoreContext.Provider value={value}>{children}</MobileStoreContext.Provider>;
}

export function useMobileStore() {
  return useContext(MobileStoreContext);
}
