// Pure English domain models and seed data mirroring @school/shared.

const String schoolName = 'Saraswati Vidya Mandir';
const String schoolCity = 'Bhopal';
const String academicSession = '2026-27';
const String todayLabel = '25 Nov 2026';

const List<String> subjects = [
  'Hindi',
  'English',
  'Mathematics',
  'Science',
  'Social Science',
  'Computer Science',
];

const List<String> days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const List<String> periodTimes = ['08:00', '08:45', '09:30', '10:30', '11:15', '12:00'];
const List<String> examList = ['Unit Test 1', 'Half Yearly'];

class Student {
  final int id;
  final String admNo;
  final String name;
  final String cls;
  final int roll;
  final String guardian;
  final String phone;
  final int attendance;
  final int routeId;
  final String classTeacher;

  const Student({
    required this.id,
    required this.admNo,
    required this.name,
    required this.cls,
    required this.roll,
    required this.guardian,
    required this.phone,
    required this.attendance,
    required this.routeId,
    required this.classTeacher,
  });
}

class FeeRecord {
  final int id;
  final int studentId;
  final String month;
  final int total;
  final int paid;
  final String status;
  final String due;
  final String mode;
  final String receiptNo;

  const FeeRecord({
    required this.id,
    required this.studentId,
    required this.month,
    required this.total,
    required this.paid,
    required this.status,
    required this.due,
    required this.mode,
    required this.receiptNo,
  });

  FeeRecord copyWith({int? paid, String? status, String? mode, String? receiptNo}) {
    return FeeRecord(
      id: id,
      studentId: studentId,
      month: month,
      total: total,
      paid: paid ?? this.paid,
      status: status ?? this.status,
      due: due,
      mode: mode ?? this.mode,
      receiptNo: receiptNo ?? this.receiptNo,
    );
  }
}

class HomeworkItem {
  final int id;
  final String title;
  final String subject;
  final String cls;
  final String teacher;
  final String due;
  final String status;

  const HomeworkItem({
    required this.id,
    required this.title,
    required this.subject,
    required this.cls,
    required this.teacher,
    required this.due,
    required this.status,
  });

  HomeworkItem copyWith({String? status}) {
    return HomeworkItem(
      id: id,
      title: title,
      subject: subject,
      cls: cls,
      teacher: teacher,
      due: due,
      status: status ?? this.status,
    );
  }
}

class ExamResult {
  final String exam;
  final List<int> marks;
  final int total;
  final int pct;
  final String grade;

  const ExamResult({
    required this.exam,
    required this.marks,
    required this.total,
    required this.pct,
    required this.grade,
  });
}

class PeriodSlot {
  final String time;
  final String subject;
  final String teacher;

  const PeriodSlot({required this.time, required this.subject, required this.teacher});
}

class DiaryNote {
  final int id;
  final String cls;
  final String teacher;
  final String subject;
  final String text;
  final String date;

  const DiaryNote({
    required this.id,
    required this.cls,
    required this.teacher,
    required this.subject,
    required this.text,
    required this.date,
  });
}

class LeaveRequest {
  final int id;
  final int studentId;
  final String from;
  final String to;
  final String reason;
  final String status;

  const LeaveRequest({
    required this.id,
    required this.studentId,
    required this.from,
    required this.to,
    required this.reason,
    required this.status,
  });
}

class TransportRoute {
  final int id;
  final String name;
  final String bus;
  final String driver;
  final String phone;
  final String pickup;
  final String drop;
  final List<String> stops;

  const TransportRoute({
    required this.id,
    required this.name,
    required this.bus,
    required this.driver,
    required this.phone,
    required this.pickup,
    required this.drop,
    required this.stops,
  });
}

class LibraryBook {
  final int id;
  final int studentId;
  final String book;
  final String issued;
  final String due;
  final String status;

  const LibraryBook({
    required this.id,
    required this.studentId,
    required this.book,
    required this.issued,
    required this.due,
    required this.status,
  });
}

class SchoolEvent {
  final int id;
  final String date;
  final String title;
  final String type;

  const SchoolEvent({required this.id, required this.date, required this.title, required this.type});
}

class HelpDeskTicket {
  final int id;
  final int studentId;
  final String subject;
  final String status;
  final String reply;

  const HelpDeskTicket({
    required this.id,
    required this.studentId,
    required this.subject,
    required this.status,
    required this.reply,
  });
}

class NoticeItem {
  final int id;
  final String title;
  final String body;
  final String date;
  final String audience;

  const NoticeItem({
    required this.id,
    required this.title,
    required this.body,
    required this.date,
    required this.audience,
  });
}

const List<Student> seedStudents = [
  Student(
    id: 6,
    admNo: 'ADM2406',
    name: 'Priya Gupta',
    cls: 'Class 6-A',
    roll: 1,
    guardian: 'Deepak Gupta',
    phone: '9827010685',
    attendance: 94,
    routeId: 1,
    classTeacher: 'Rekha Soni',
  ),
  Student(
    id: 1,
    admNo: 'ADM2401',
    name: 'Aarav Sharma',
    cls: 'Class 1-A',
    roll: 1,
    guardian: 'Rajesh Sharma',
    phone: '9827010000',
    attendance: 89,
    routeId: 2,
    classTeacher: 'Mahesh Tiwari',
  ),
  Student(
    id: 18,
    admNo: 'ADM2418',
    name: 'Vihaan Patel',
    cls: 'Class 6-B',
    roll: 2,
    guardian: 'Manoj Patel',
    phone: '9827012329',
    attendance: 91,
    routeId: 3,
    classTeacher: 'Smita Joshi',
  ),
];

const List<FeeRecord> seedFees = [
  FeeRecord(
    id: 6,
    studentId: 6,
    month: 'November 2026',
    total: 4500,
    paid: 0,
    status: 'Overdue',
    due: '10 Nov 2026',
    mode: '-',
    receiptNo: '',
  ),
  FeeRecord(
    id: 1,
    studentId: 1,
    month: 'November 2026',
    total: 4500,
    paid: 4500,
    status: 'Paid',
    due: '10 Nov 2026',
    mode: 'UPI',
    receiptNo: 'RCP-2601',
  ),
  FeeRecord(
    id: 18,
    studentId: 18,
    month: 'November 2026',
    total: 4500,
    paid: 2000,
    status: 'Partial',
    due: '10 Nov 2026',
    mode: 'Cash',
    receiptNo: 'RCP-2618',
  ),
];

const List<HomeworkItem> seedHomework = [
  HomeworkItem(
    id: 1,
    title: 'Fractions Practice (20 Problems)',
    subject: 'Mathematics',
    cls: 'Class 6-A',
    teacher: 'Mahesh Tiwari',
    due: '27 Nov 2026',
    status: 'Pending',
  ),
  HomeworkItem(
    id: 2,
    title: 'Essay: My Native Village',
    subject: 'English',
    cls: 'Class 6-A',
    teacher: 'Neha Kulkarni',
    due: '28 Nov 2026',
    status: 'Pending',
  ),
  HomeworkItem(
    id: 3,
    title: 'Photosynthesis Diagram Chart',
    subject: 'Science',
    cls: 'Class 1-A',
    teacher: 'Pankaj Dubey',
    due: '28 Nov 2026',
    status: 'Pending',
  ),
  HomeworkItem(
    id: 4,
    title: 'Basic HTML Page Exercise',
    subject: 'Computer Science',
    cls: 'Class 6-B',
    teacher: 'Tarun Saxena',
    due: '29 Nov 2026',
    status: 'Pending',
  ),
];

const Map<String, List<int>> seedExamMarks = {
  'Unit Test 1': [81, 86, 91, 78, 84, 88],
  'Half Yearly': [85, 89, 94, 83, 87, 92],
};

const List<DiaryNote> seedDiary = [
  DiaryNote(
    id: 1,
    cls: 'Class 6-A',
    teacher: 'Mahesh Tiwari',
    subject: 'Mathematics',
    text: 'Please bring your geometry box and Mathematics notebook tomorrow.',
    date: '24 Nov 2026',
  ),
  DiaryNote(
    id: 2,
    cls: 'Class 6-A',
    teacher: 'Neha Kulkarni',
    subject: 'English',
    text: 'Priya wrote an excellent essay in today\'s English period.',
    date: '23 Nov 2026',
  ),
  DiaryNote(
    id: 3,
    cls: 'Class 6-A',
    teacher: 'Rekha Soni',
    subject: 'Class Teacher',
    text: 'Reminder: Parent-Teacher Meeting is scheduled for Saturday at 10:00 AM.',
    date: '22 Nov 2026',
  ),
];

const List<LeaveRequest> seedLeaves = [
  LeaveRequest(
    id: 1,
    studentId: 6,
    from: '27 Nov 2026',
    to: '28 Nov 2026',
    reason: 'Fever and viral cold',
    status: 'Pending',
  ),
  LeaveRequest(
    id: 2,
    studentId: 18,
    from: '26 Nov 2026',
    to: '26 Nov 2026',
    reason: 'Family wedding ceremony',
    status: 'Pending',
  ),
];

const List<TransportRoute> seedRoutes = [
  TransportRoute(
    id: 1,
    name: 'Route 1 · Arera Colony',
    bus: 'MP04 AB 1234',
    driver: 'Ramprasad',
    phone: '9826100001',
    pickup: '07:10',
    drop: '14:40',
    stops: ['Arera Colony', 'E-5 Market', 'Shahpura', 'School'],
  ),
  TransportRoute(
    id: 2,
    name: 'Route 2 · Kolar Road',
    bus: 'MP04 CD 5678',
    driver: 'Shyamlal',
    phone: '9826100002',
    pickup: '07:00',
    drop: '14:50',
    stops: ['Kolar Chauraha', 'Lalghati', 'Bhopal Talkies', 'School'],
  ),
  TransportRoute(
    id: 3,
    name: 'Route 3 · Misrod',
    bus: 'MP04 EF 9012',
    driver: 'Bablu Khan',
    phone: '9826100003',
    pickup: '07:15',
    drop: '14:35',
    stops: ['Misrod', 'Ratnagiri', 'Habibganj', 'School'],
  ),
];

const List<LibraryBook> seedLibrary = [
  LibraryBook(
    id: 1,
    studentId: 6,
    book: 'Panchatantra Tales',
    issued: '15 Nov 2026',
    due: '29 Nov 2026',
    status: 'Issued',
  ),
  LibraryBook(
    id: 2,
    studentId: 6,
    book: 'Wings of Fire',
    issued: '02 Nov 2026',
    due: '16 Nov 2026',
    status: 'Overdue',
  ),
  LibraryBook(
    id: 3,
    studentId: 1,
    book: 'Mathematics Magic',
    issued: '20 Nov 2026',
    due: '04 Dec 2026',
    status: 'Issued',
  ),
];

const List<SchoolEvent> seedEvents = [
  SchoolEvent(id: 1, date: '29 Nov 2026', title: 'Parent-Teacher Meeting', type: 'PTM'),
  SchoolEvent(id: 2, date: '05 Dec 2026', title: 'Annual Science Exhibition', type: 'Event'),
  SchoolEvent(id: 3, date: '10 Dec 2026', title: 'Half-Yearly Examinations Begin', type: 'Exam'),
  SchoolEvent(id: 4, date: '25 Dec 2026', title: 'Christmas Holiday', type: 'Holiday'),
  SchoolEvent(id: 5, date: '26 Jan 2027', title: 'Republic Day Celebration', type: 'Holiday'),
];

const List<HelpDeskTicket> seedTickets = [
  HelpDeskTicket(
    id: 1,
    studentId: 6,
    subject: 'Morning Bus Delay',
    status: 'Open',
    reply: '',
  ),
];

const List<NoticeItem> seedNotices = [
  NoticeItem(
    id: 1,
    title: 'Half-Yearly Exam Schedule Released',
    body: 'Examinations will commence from 10 December 2026. The complete date sheet is available in Events.',
    date: '24 Nov 2026',
    audience: 'All',
  ),
  NoticeItem(
    id: 2,
    title: 'Parent-Teacher Meeting (PTM)',
    body: 'The Parent-Teacher Meeting will be held on Saturday, 29 November 2026 from 10:00 AM to 01:00 PM.',
    date: '23 Nov 2026',
    audience: 'Parents',
  ),
  NoticeItem(
    id: 3,
    title: 'Mandatory Winter Uniform',
    body: 'All students are requested to wear the prescribed winter uniform starting 1 December 2026.',
    date: '20 Nov 2026',
    audience: 'All',
  ),
];

List<PeriodSlot> timetableForDay(int dayIndex) {
  const teachers = [
    'Rekha Soni',
    'Neha Kulkarni',
    'Mahesh Tiwari',
    'Pankaj Dubey',
    'Anjali Verma',
    'Kiran Bhatt',
  ];
  return List.generate(periodTimes.length, (pi) {
    final si = (dayIndex + pi) % subjects.length;
    return PeriodSlot(
      time: periodTimes[pi],
      subject: subjects[si],
      teacher: teachers[si],
    );
  });
}

class TeacherUser {
  final int id;
  final String name;
  final String subject;
  final String username;
  final String password;
  final List<String> assignedClasses;
  final List<String> classTeacherOf;

  const TeacherUser({
    required this.id,
    required this.name,
    required this.subject,
    required this.username,
    required this.password,
    required this.assignedClasses,
    required this.classTeacherOf,
  });
}

class ClassStudent {
  final int id;
  final int roll;
  final String name;
  final String cls;
  final String guardian;
  final String phone;
  final int attendance;

  const ClassStudent({
    required this.id,
    required this.roll,
    required this.name,
    required this.cls,
    required this.guardian,
    required this.phone,
    required this.attendance,
  });
}

class StaffLeaveItem {
  final int id;
  final String teacherName;
  final String type;
  final String from;
  final String to;
  final String status;

  const StaffLeaveItem({
    required this.id,
    required this.teacherName,
    required this.type,
    required this.from,
    required this.to,
    required this.status,
  });
}

const List<TeacherUser> seedTeachers = [
  TeacherUser(
    id: 1,
    name: 'Mahesh Tiwari',
    subject: 'Mathematics',
    username: 't.mahesh',
    password: 'teacher@123',
    assignedClasses: ['Class 1-A', 'Class 6-A'],
    classTeacherOf: ['Class 1-A'],
  ),
  TeacherUser(
    id: 2,
    name: 'Rajni Gupta',
    subject: 'Mathematics',
    username: 't.rajni',
    password: 'teacher@123',
    assignedClasses: ['Class 6-B', 'Class 8-A'],
    classTeacherOf: ['Class 6-B'],
  ),
  TeacherUser(
    id: 3,
    name: 'Neha Kulkarni',
    subject: 'English',
    username: 't.neha',
    password: 'teacher@123',
    assignedClasses: ['Class 6-A', 'Class 8-A'],
    classTeacherOf: [],
  ),
];

const List<ClassStudent> seedClassRoster = [
  ClassStudent(id: 101, roll: 1, name: 'Aarav Sharma', cls: 'Class 1-A', guardian: 'Rajesh Sharma', phone: '9827010000', attendance: 92),
  ClassStudent(id: 102, roll: 2, name: 'Ananya Verma', cls: 'Class 1-A', guardian: 'Sunil Verma', phone: '9827010137', attendance: 95),
  ClassStudent(id: 103, roll: 3, name: 'Kabir Patel', cls: 'Class 1-A', guardian: 'Manoj Patel', phone: '9827010274', attendance: 88),
  ClassStudent(id: 6, roll: 1, name: 'Priya Gupta', cls: 'Class 6-A', guardian: 'Deepak Gupta', phone: '9827010685', attendance: 94),
  ClassStudent(id: 202, roll: 2, name: 'Rohan Joshi', cls: 'Class 6-A', guardian: 'Anil Joshi', phone: '9827010822', attendance: 91),
  ClassStudent(id: 203, roll: 3, name: 'Diya Singh', cls: 'Class 6-A', guardian: 'Vikas Singh', phone: '9827010959', attendance: 96),
  ClassStudent(id: 18, roll: 1, name: 'Vihaan Patel', cls: 'Class 6-B', guardian: 'Manoj Patel', phone: '9827012329', attendance: 91),
  ClassStudent(id: 302, roll: 2, name: 'Ishita Yadav', cls: 'Class 6-B', guardian: 'Ramesh Yadav', phone: '9827012466', attendance: 89),
  ClassStudent(id: 303, roll: 3, name: 'Aditya Mishra', cls: 'Class 6-B', guardian: 'Sanjay Mishra', phone: '9827012603', attendance: 93),
  ClassStudent(id: 401, roll: 1, name: 'Meera Sharma', cls: 'Class 8-A', guardian: 'Rajesh Sharma', phone: '9827013011', attendance: 94),
  ClassStudent(id: 402, roll: 2, name: 'Yash Verma', cls: 'Class 8-A', guardian: 'Sunil Verma', phone: '9827013148', attendance: 87),
];
