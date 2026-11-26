class SiblingSummary {
  final String id;
  final String name;
  final String admNo;
  final int roll;
  final String className;

  const SiblingSummary({
    required this.id,
    required this.name,
    required this.admNo,
    required this.roll,
    required this.className,
  });

  factory SiblingSummary.fromJson(Map<String, dynamic> j) => SiblingSummary(
        id: j['id']?.toString() ?? '',
        name: j['name']?.toString() ?? '',
        admNo: j['admNo']?.toString() ?? '',
        roll: (j['roll'] as num?)?.toInt() ?? 0,
        className: (j['cls'] is Map ? j['cls']['name'] : j['cls'])?.toString() ?? '',
      );
}

class TransportRoute {
  final String name;
  final String busNumber;
  final String driverName;
  final String driverPhone;
  final String pickupTime;
  final String dropTime;
  final List<String> stops;

  const TransportRoute({
    required this.name,
    required this.busNumber,
    required this.driverName,
    required this.driverPhone,
    required this.pickupTime,
    required this.dropTime,
    required this.stops,
  });

  factory TransportRoute.fromJson(Map<String, dynamic> j) => TransportRoute(
        name: j['name']?.toString() ?? '',
        busNumber: j['busNumber']?.toString() ?? '',
        driverName: j['driverName']?.toString() ?? '-',
        driverPhone: j['driverPhone']?.toString() ?? '-',
        pickupTime: j['pickupTime']?.toString() ?? '-',
        dropTime: j['dropTime']?.toString() ?? '-',
        stops: ((j['stops'] as List?) ?? []).map((e) => e.toString()).toList(),
      );
}

class StudentProfile {
  final String id;
  final String admNo;
  final String name;
  final int roll;
  final String className;
  final String classTeacherName;
  final String guardianName;
  final String guardianPhone;
  final int attendancePct;
  final TransportRoute? route;

  const StudentProfile({
    required this.id,
    required this.admNo,
    required this.name,
    required this.roll,
    required this.className,
    required this.classTeacherName,
    required this.guardianName,
    required this.guardianPhone,
    required this.attendancePct,
    this.route,
  });

  factory StudentProfile.fromJson(Map<String, dynamic> j) {
    final clsMap = j['cls'] is Map ? j['cls'] as Map<String, dynamic> : null;
    final ctMap = clsMap?['classTeacher'] is Map ? clsMap!['classTeacher'] as Map<String, dynamic> : null;
    return StudentProfile(
      id: j['id']?.toString() ?? '',
      admNo: j['admNo']?.toString() ?? '',
      name: j['name']?.toString() ?? '',
      roll: (j['roll'] as num?)?.toInt() ?? 0,
      className: (clsMap?['name'] ?? j['cls'])?.toString() ?? '',
      classTeacherName: ctMap?['name']?.toString() ?? '-',
      guardianName: j['guardianName']?.toString() ?? '-',
      guardianPhone: j['guardianPhone']?.toString() ?? '-',
      attendancePct: (j['attendancePct'] as num?)?.toInt() ?? 0,
      route: j['route'] is Map ? TransportRoute.fromJson(j['route'] as Map<String, dynamic>) : null,
    );
  }
}

class FeePayment {
  final int amount;
  final String mode;
  final String receiptNo;
  final String createdAt;

  const FeePayment({
    required this.amount,
    required this.mode,
    required this.receiptNo,
    required this.createdAt,
  });

  factory FeePayment.fromJson(Map<String, dynamic> j) => FeePayment(
        amount: (j['amount'] as num?)?.toInt() ?? 0,
        mode: j['mode']?.toString() ?? '',
        receiptNo: j['receiptNo']?.toString() ?? '',
        createdAt: j['createdAt']?.toString() ?? '',
      );
}

class FeeInvoice {
  final String id;
  final String month;
  final int total;
  final int paid;
  final String dueDate;
  final String status;
  final List<FeePayment> payments;

  int get balance => (total - paid).clamp(0, 1 << 30);

  const FeeInvoice({
    required this.id,
    required this.month,
    required this.total,
    required this.paid,
    required this.dueDate,
    required this.status,
    required this.payments,
  });

  factory FeeInvoice.fromJson(Map<String, dynamic> j) => FeeInvoice(
        id: j['id']?.toString() ?? '',
        month: j['month']?.toString() ?? '',
        total: (j['total'] as num?)?.toInt() ?? 0,
        paid: (j['paid'] as num?)?.toInt() ?? 0,
        dueDate: j['dueDate']?.toString() ?? '',
        status: j['status']?.toString() ?? 'DUE',
        payments: ((j['payments'] as List?) ?? [])
            .map((e) => FeePayment.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class HomeworkItem {
  final String id;
  final String title;
  final String subject;
  final String dueDate;
  final String className;
  final String teacherName;
  final bool submittedByMe;
  final int submissionCount;

  const HomeworkItem({
    required this.id,
    required this.title,
    required this.subject,
    required this.dueDate,
    required this.className,
    required this.teacherName,
    required this.submittedByMe,
    required this.submissionCount,
  });

  factory HomeworkItem.fromJson(Map<String, dynamic> j) {
    final countMap = j['_count'] is Map ? j['_count'] as Map<String, dynamic> : null;
    final clsMap = j['cls'] is Map ? j['cls'] as Map<String, dynamic> : null;
    final teacherMap = j['teacher'] is Map ? j['teacher'] as Map<String, dynamic> : null;
    return HomeworkItem(
      id: j['id']?.toString() ?? '',
      title: j['title']?.toString() ?? '',
      subject: j['subject']?.toString() ?? '',
      dueDate: j['dueDate']?.toString() ?? '',
      className: (clsMap?['name'] ?? j['cls'])?.toString() ?? '',
      teacherName: (teacherMap?['name'])?.toString() ?? '',
      submittedByMe: j['submittedByMe'] == true,
      submissionCount: (countMap?['submissions'] as num?)?.toInt() ?? 0,
    );
  }
}

class ExamSubjectMark {
  final String subject;
  final int score;
  final int maxScore;

  const ExamSubjectMark({required this.subject, required this.score, required this.maxScore});

  factory ExamSubjectMark.fromJson(Map<String, dynamic> j) => ExamSubjectMark(
        subject: j['subject']?.toString() ?? '',
        score: (j['score'] as num?)?.toInt() ?? 0,
        maxScore: (j['maxScore'] as num?)?.toInt() ?? 100,
      );
}

class ExamResult {
  final String academicYear;
  final String examName;
  final int total;
  final int max;
  final int pct;
  final List<ExamSubjectMark> subjects;

  const ExamResult({
    required this.academicYear,
    required this.examName,
    required this.total,
    required this.max,
    required this.pct,
    required this.subjects,
  });

  factory ExamResult.fromJson(Map<String, dynamic> j) => ExamResult(
        academicYear: j['academicYear']?.toString() ?? '',
        examName: j['examName']?.toString() ?? '',
        total: (j['total'] as num?)?.toInt() ?? 0,
        max: (j['max'] as num?)?.toInt() ?? 0,
        pct: (j['pct'] as num?)?.toInt() ?? 0,
        subjects: ((j['subjects'] as List?) ?? [])
            .map((e) => ExamSubjectMark.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class PeriodSlot {
  final String day;
  final String time;
  final String subject;
  final String subtitle;

  const PeriodSlot({required this.day, required this.time, required this.subject, required this.subtitle});

  factory PeriodSlot.fromJson(Map<String, dynamic> j) {
    final teacherMap = j['teacher'] is Map ? j['teacher'] as Map<String, dynamic> : null;
    final clsMap = j['cls'] is Map ? j['cls'] as Map<String, dynamic> : null;
    return PeriodSlot(
      day: j['day']?.toString() ?? '',
      time: j['time']?.toString() ?? '',
      subject: j['subject']?.toString() ?? '',
      subtitle: (teacherMap?['name'] ?? clsMap?['name'] ?? '').toString(),
    );
  }
}

class DiaryNote {
  final String id;
  final String subject;
  final String toLabel;
  final String text;
  final String authorName;
  final String className;

  const DiaryNote({
    required this.id,
    required this.subject,
    required this.toLabel,
    required this.text,
    required this.authorName,
    required this.className,
  });

  factory DiaryNote.fromJson(Map<String, dynamic> j) => DiaryNote(
        id: j['id']?.toString() ?? '',
        subject: j['subject']?.toString() ?? '',
        toLabel: j['toLabel']?.toString() ?? '',
        text: j['text']?.toString() ?? '',
        authorName: (j['teacher'] is Map ? j['teacher']['name'] : null)?.toString() ?? '',
        className: (j['cls'] is Map ? j['cls']['name'] : null)?.toString() ?? '',
      );
}

class LeaveRequest {
  final String id;
  final String kind;
  final String leaveType;
  final String fromDate;
  final String toDate;
  final String reason;
  final String status;
  final String studentName;
  final String className;

  const LeaveRequest({
    required this.id,
    required this.kind,
    required this.leaveType,
    required this.fromDate,
    required this.toDate,
    required this.reason,
    required this.status,
    required this.studentName,
    required this.className,
  });

  factory LeaveRequest.fromJson(Map<String, dynamic> j) {
    final stMap = j['student'] is Map ? j['student'] as Map<String, dynamic> : null;
    final clsMap = stMap?['cls'] is Map ? stMap!['cls'] as Map<String, dynamic> : null;
    return LeaveRequest(
      id: j['id']?.toString() ?? '',
      kind: j['kind']?.toString() ?? 'STUDENT',
      leaveType: j['leaveType']?.toString() ?? 'Leave',
      fromDate: j['fromDate']?.toString() ?? '',
      toDate: j['toDate']?.toString() ?? '',
      reason: j['reason']?.toString() ?? '',
      status: j['status']?.toString() ?? 'PENDING',
      studentName: stMap?['name']?.toString() ?? '',
      className: clsMap?['name']?.toString() ?? '',
    );
  }
}

class LibraryIssue {
  final String id;
  final String title;
  final String author;
  final String issuedDate;
  final String dueDate;
  final String status;

  const LibraryIssue({
    required this.id,
    required this.title,
    required this.author,
    required this.issuedDate,
    required this.dueDate,
    required this.status,
  });

  factory LibraryIssue.fromJson(Map<String, dynamic> j) {
    final bookMap = j['book'] is Map ? j['book'] as Map<String, dynamic> : null;
    return LibraryIssue(
      id: j['id']?.toString() ?? '',
      title: bookMap?['title']?.toString() ?? 'Book',
      author: bookMap?['author']?.toString() ?? '',
      issuedDate: j['issuedDate']?.toString() ?? '',
      dueDate: j['dueDate']?.toString() ?? '',
      status: j['status']?.toString() ?? 'ISSUED',
    );
  }
}

class SchoolEvent {
  final String id;
  final String title;
  final String date;
  final String type;

  const SchoolEvent({required this.id, required this.title, required this.date, required this.type});

  factory SchoolEvent.fromJson(Map<String, dynamic> j) => SchoolEvent(
        id: j['id']?.toString() ?? '',
        title: j['title']?.toString() ?? '',
        date: j['date']?.toString() ?? '',
        type: j['type']?.toString() ?? 'EVENT',
      );
}

class HelpDeskTicket {
  final String id;
  final String message;
  final String status;
  final String? reply;

  const HelpDeskTicket({required this.id, required this.message, required this.status, this.reply});

  factory HelpDeskTicket.fromJson(Map<String, dynamic> j) => HelpDeskTicket(
        id: j['id']?.toString() ?? '',
        message: j['message']?.toString() ?? '',
        status: j['status']?.toString() ?? 'OPEN',
        reply: j['reply']?.toString(),
      );
}

class NoticeItem {
  final String id;
  final String title;
  final String body;
  final String audience;

  const NoticeItem({required this.id, required this.title, required this.body, required this.audience});

  factory NoticeItem.fromJson(Map<String, dynamic> j) => NoticeItem(
        id: j['id']?.toString() ?? '',
        title: j['title']?.toString() ?? '',
        body: j['body']?.toString() ?? '',
        audience: j['audience']?.toString() ?? 'ALL',
      );
}

class TeacherAllocation {
  final String id;
  final String classId;
  final String className;
  final String subject;
  final int studentCount;

  const TeacherAllocation({
    required this.id,
    required this.classId,
    required this.className,
    required this.subject,
    required this.studentCount,
  });

  factory TeacherAllocation.fromJson(Map<String, dynamic> j) {
    final clsMap = j['cls'] is Map ? j['cls'] as Map<String, dynamic> : null;
    final countMap = clsMap?['_count'] is Map ? clsMap!['_count'] as Map<String, dynamic> : null;
    return TeacherAllocation(
      id: j['id']?.toString() ?? '',
      classId: j['classId']?.toString() ?? clsMap?['id']?.toString() ?? '',
      className: clsMap?['name']?.toString() ?? '',
      subject: j['subject']?.toString() ?? '',
      studentCount: (countMap?['students'] as num?)?.toInt() ?? 0,
    );
  }
}

class ClassSectionSummary {
  final String id;
  final String name;
  final int studentCount;
  final bool isClassTeacher;

  const ClassSectionSummary({
    required this.id,
    required this.name,
    required this.studentCount,
    this.isClassTeacher = false,
  });
}

class ClassStudent {
  final String id;
  final String admNo;
  final String name;
  final int roll;
  final int attendancePct;

  const ClassStudent({
    required this.id,
    required this.admNo,
    required this.name,
    required this.roll,
    required this.attendancePct,
  });

  factory ClassStudent.fromJson(Map<String, dynamic> j) => ClassStudent(
        id: j['id']?.toString() ?? '',
        admNo: j['admNo']?.toString() ?? '',
        name: j['name']?.toString() ?? '',
        roll: (j['roll'] as num?)?.toInt() ?? 0,
        attendancePct: (j['attendancePct'] as num?)?.toInt() ?? 0,
      );
}

class AttendanceDayHistory {
  final String date;
  final int presentCount;
  final int absentCount;
  final int totalCount;
  final int pct;
  final List<String> absentNames;

  const AttendanceDayHistory({
    required this.date,
    required this.presentCount,
    required this.absentCount,
    required this.totalCount,
    required this.pct,
    required this.absentNames,
  });

  factory AttendanceDayHistory.fromJson(Map<String, dynamic> j) => AttendanceDayHistory(
        date: j['date']?.toString() ?? '',
        presentCount: (j['presentCount'] as num?)?.toInt() ?? 0,
        absentCount: (j['absentCount'] as num?)?.toInt() ?? 0,
        totalCount: (j['totalCount'] as num?)?.toInt() ?? 0,
        pct: (j['pct'] as num?)?.toInt() ?? 0,
        absentNames: ((j['absentNames'] as List?) ?? []).map((e) => e.toString()).toList(),
      );
}
