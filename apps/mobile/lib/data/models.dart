import 'dart:math' as math;

class BrandLabels {
  final String unit;
  final String unitPlural;
  final String section;
  final String unitSection;
  final String unitTeacher;
  final String learner;
  final String guardian;

  const BrandLabels({
    this.unit = 'Class',
    this.unitPlural = 'Classes',
    this.section = 'Section',
    this.unitSection = 'Class & Section',
    this.unitTeacher = 'Class Teacher',
    this.learner = 'Student',
    this.guardian = 'Guardian',
  });

  static const defaults = BrandLabels();

  factory BrandLabels.forType(String? type) {
    if (type == 'COLLEGE') {
      return const BrandLabels(
        unit: 'Course',
        unitPlural: 'Courses',
        section: 'Semester',
        unitSection: 'Course & Semester',
        unitTeacher: 'Faculty Advisor',
        learner: 'Student',
        guardian: 'Guardian',
      );
    }
    if (type == 'COACHING') {
      return const BrandLabels(
        unit: 'Batch',
        unitPlural: 'Batches',
        section: 'Batch',
        unitSection: 'Course & Batch',
        unitTeacher: 'Batch Mentor',
        learner: 'Student',
        guardian: 'Guardian',
      );
    }
    return defaults;
  }

  factory BrandLabels.fromJson(Map<String, dynamic>? j, {String? institutionType}) {
    if (j == null) return BrandLabels.forType(institutionType);
    final fb = BrandLabels.forType(institutionType);
    return BrandLabels(
      unit: j['unit']?.toString() ?? fb.unit,
      unitPlural: j['unitPlural']?.toString() ?? fb.unitPlural,
      section: j['section']?.toString() ?? fb.section,
      unitSection: j['unitSection']?.toString() ?? fb.unitSection,
      unitTeacher: j['unitTeacher']?.toString() ?? fb.unitTeacher,
      learner: j['learner']?.toString() ?? fb.learner,
      guardian: j['guardian']?.toString() ?? fb.guardian,
    );
  }

  Map<String, dynamic> toJson() => {
        'unit': unit,
        'unitPlural': unitPlural,
        'section': section,
        'unitSection': unitSection,
        'unitTeacher': unitTeacher,
        'learner': learner,
        'guardian': guardian,
      };
}

class SchoolBranding {
  final String id;
  final String code;
  final String name;
  final String displayName;
  final String shortName;
  final String? tagline;
  final String? logoUrl;
  final String institutionType;
  final String? brandColor;
  final BrandLabels labels;

  const SchoolBranding({
    this.id = '',
    required this.code,
    required this.name,
    required this.displayName,
    required this.shortName,
    this.tagline,
    this.logoUrl,
    this.institutionType = 'SCHOOL',
    this.brandColor,
    this.labels = BrandLabels.defaults,
  });

  String get initials {
    if (shortName.trim().isNotEmpty) {
      return shortName.trim().toUpperCase().substring(0, shortName.trim().length.clamp(0, 3));
    }
    final words = displayName.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    if (words.length >= 2) {
      return words.take(3).map((w) => w[0].toUpperCase()).join();
    }
    final clean = (displayName.isNotEmpty ? displayName : code).trim();
    return clean.substring(0, clean.length.clamp(0, 2)).toUpperCase();
  }

  static int? parseAccessibleColorValue(String? hex) {
    if (hex == null) return null;
    final clean = hex.trim();
    if (!RegExp(r'^#[0-9a-fA-F]{6}$').hasMatch(clean)) return null;
    final rgb = int.parse(clean.substring(1), radix: 16);
    final r = ((rgb >> 16) & 0xff) / 255.0;
    final g = ((rgb >> 8) & 0xff) / 255.0;
    final b = (rgb & 0xff) / 255.0;
    double lin(double s) => s <= 0.03928 ? s / 12.92 : math.pow((s + 0.055) / 1.055, 2.4).toDouble();
    final lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    final contrastVsWhite = 1.05 / (lum + 0.05);
    if (contrastVsWhite < 4.5) return null;
    return 0xFF000000 | rgb;
  }

  factory SchoolBranding.fromJson(Map<String, dynamic> j) {
    final name = j['name']?.toString() ?? j['displayName']?.toString() ?? 'Institution';
    final display = (j['displayName']?.toString().trim().isNotEmpty ?? false) ? j['displayName'].toString().trim() : name;
    final code = j['code']?.toString() ?? '';
    final shortRaw = j['shortName']?.toString().trim() ?? '';
    final shortName = shortRaw.isNotEmpty
        ? shortRaw
        : (display.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).length >= 2
            ? display.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).take(3).map((w) => w[0].toUpperCase()).join()
            : (code.isNotEmpty ? code : 'ED'));
    final instType = j['institutionType']?.toString() ?? 'SCHOOL';
    return SchoolBranding(
      id: j['id']?.toString() ?? '',
      code: code,
      name: name,
      displayName: display,
      shortName: shortName,
      tagline: j['tagline']?.toString().trim().isNotEmpty == true ? j['tagline'].toString().trim() : null,
      logoUrl: j['logoUrl']?.toString().trim().isNotEmpty == true ? j['logoUrl'].toString().trim() : null,
      institutionType: instType,
      brandColor: parseAccessibleColorValue(j['brandColor']?.toString()) != null ? j['brandColor']?.toString() : null,
      labels: BrandLabels.fromJson(
        j['labels'] is Map<String, dynamic> ? j['labels'] as Map<String, dynamic> : null,
        institutionType: instType,
      ),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'code': code,
        'name': name,
        'displayName': displayName,
        'shortName': shortName,
        'tagline': tagline,
        'logoUrl': logoUrl,
        'institutionType': institutionType,
        'brandColor': brandColor,
        'labels': labels.toJson(),
      };
}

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
