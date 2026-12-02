class ModuleDef {
  final String key;
  final String label;
  const ModuleDef(this.key, this.label);
}

const kAllModules = <ModuleDef>[
  ModuleDef('dashboard', 'Dashboard'),
  ModuleDef('projects', 'Projects & Tasks'),
  ModuleDef('leads', 'Lead Management'),
  ModuleDef('finance', 'Finance & Revenue'),
  ModuleDef('quotes', 'Quotations'),
  ModuleDef('proposals', 'Proposals'),
  ModuleDef('goals', 'Project Goals'),
  ModuleDef('products', 'Software Products'),
  ModuleDef('users', 'Users & Access'),
];

const kLeadSources = ['Referral', 'Facebook ads', 'Google ads', 'Exhibition', 'Print', 'Website'];
const kExpenseCats = ['Salaries', 'Equipment', 'Marketing', 'Travel', 'Office', 'Software'];
const kExpenseColors = {
  'Salaries': '#0a84ff',
  'Equipment': '#5856d6',
  'Marketing': '#ff9f0a',
  'Travel': '#30b0c7',
  'Office': '#af52de',
  'Software': '#34c759',
};
const kStagePalette = [
  '#8e8e93', '#30b0c7', '#5856d6', '#ff9f0a', '#34c759',
  '#0a84ff', '#28a745', '#af52de', '#ff3b30', '#ff2d55', '#a2845e',
];
const kProductCats = [
  'POS Software', 'ERP Suite', 'Retail Software', 'Mobile App', 'Web Platform', 'Custom Software',
];
const kProductColors = {
  'POS Software': '#0a84ff',
  'ERP Suite': '#5856d6',
  'Retail Software': '#34c759',
  'Mobile App': '#ff2d55',
  'Web Platform': '#30b0c7',
  'Custom Software': '#ff9f0a',
};
const kQuoteColors = {
  'Draft': '#8e8e93',
  'Sent': '#5856d6',
  'Accepted': '#34c759',
  'Rejected': '#ff3b30',
};
const kPropColors = {
  'Draft': '#8e8e93',
  'Sent': '#5856d6',
  'Accepted': '#34c759',
  'Declined': '#ff3b30',
};
const kGoalMetrics = {
  'revenue': 'Revenue collected',
  'closings': 'Deals closed',
  'installs': 'Installations done',
  'tasks': 'Tasks completed',
  'manual': 'Manual entry',
};

const kDefaultDepartments = ['Management', 'Sales', 'Development', 'Support', 'Design'];

const kDefaultQuoteTerms = '''1. Quotation Validity: This quotation is valid for 15 days from the date of issuance.
2. Payment: Payment shall be made according to the agreed payment schedule. Work will commence upon receipt of the advance payment, where applicable.
3. Scope of Work: Only the services and features mentioned in this quotation are included. Additional requirements will be charged separately.
4. Delivery: Project timelines are subject to timely payments, client approvals and provision of required information.
5. Software Ownership: All proprietary software, source code and intellectual property remain the property of Zarstech unless otherwise agreed in writing.
6. Support & Maintenance: Technical support and maintenance are subject to the agreed package or service plan.
7. Cancellation & Refunds: Payments for completed work and activated licenses are non-refundable, except where required by applicable law or agreed in writing.
8. Acceptance: Approval of this quotation confirms acceptance of the proposed scope, pricing and terms.''';

Map<String, String> defaultModuleAccess(String role) {
  if (role == 'Admin') {
    return {for (final m in kAllModules) m.key: 'full'};
  }
  if (role == 'Manager') {
    return {
      'dashboard': 'full',
      'projects': 'full',
      'leads': 'full',
      'finance': 'view',
      'quotes': 'full',
      'proposals': 'full',
      'goals': 'full',
      'products': 'full',
      'users': 'view',
    };
  }
  return {
    'dashboard': 'full',
    'projects': 'full',
    'leads': 'view',
    'finance': 'none',
    'quotes': 'none',
    'proposals': 'none',
    'goals': 'view',
    'products': 'view',
    'users': 'none',
  };
}

class TeamMember {
  String id;
  String name;
  String role;
  String department;
  String color;
  String username;
  String email;
  String systemRole;
  bool isActive;
  String password; // used only for offline fallback
  Map<String, String> moduleAccess;

  TeamMember({
    required this.id,
    required this.name,
    required this.role,
    this.department = 'General',
    required this.color,
    required this.username,
    required this.email,
    required this.systemRole,
    required this.isActive,
    this.password = 'user123',
    required this.moduleAccess,
  });

  String accessFor(String mod) {
    if (systemRole == 'Admin') return 'full';
    if (moduleAccess.isEmpty) return defaultModuleAccess(systemRole)[mod] ?? 'none';
    return moduleAccess[mod] ?? 'none';
  }

  bool canView(String mod) => accessFor(mod) != 'none';
  bool canEdit(String mod) => accessFor(mod) == 'full';

  factory TeamMember.fromJson(Map<String, dynamic> j, {String? keepPass}) {
    final sr = (j['systemRole'] ?? j['sysRole'] ?? 'Member').toString();
    final rawAcc = j['moduleAccess'] ?? j['access'];
    final Map<String, String> acc = sr == 'Admin'
        ? defaultModuleAccess('Admin')
        : (rawAcc is Map && rawAcc.isNotEmpty
            ? rawAcc.map((k, v) => MapEntry(k.toString(), v.toString()))
            : defaultModuleAccess(sr));
    final dept = (j['department'] ?? j['dept'] ?? 'General').toString().trim();
    return TeamMember(
      id: (j['id'] ?? '').toString(),
      name: (j['name'] ?? j['username'] ?? 'User').toString(),
      role: (j['role'] ?? 'Team member').toString(),
      department: dept.isEmpty ? 'General' : dept,
      color: (j['color'] ?? j['c'] ?? '#0071e3').toString(),
      username: (j['username'] ?? '').toString().trim().toLowerCase(),
      email: (j['email'] ?? '').toString().trim().toLowerCase(),
      systemRole: sr,
      isActive: j['isActive'] != null ? j['isActive'] == true : (j['active'] != false),
      password: keepPass ?? (j['pass'] ?? 'user123').toString(),
      moduleAccess: acc,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'role': role,
        'department': department,
        'color': color,
        'username': username,
        'email': email,
        'systemRole': systemRole,
        'isActive': isActive,
        'pass': password,
        'moduleAccess': moduleAccess,
      };
}

class ProjectMilestone {
  String id;
  String name;
  String dueDate;
  bool done;

  ProjectMilestone({required this.id, required this.name, required this.dueDate, required this.done});

  factory ProjectMilestone.fromJson(Map<String, dynamic> j) => ProjectMilestone(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        dueDate: (j['dueDate'] ?? j['due'] ?? '').toString(),
        done: j['done'] == true,
      );

  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'dueDate': dueDate, 'done': done};
}

class ProjectItem {
  String id;
  String name;
  String client;
  String color;
  String startDate;
  String dueDate;
  List<String> members;
  List<ProjectMilestone> milestones;

  ProjectItem({
    required this.id,
    required this.name,
    required this.client,
    required this.color,
    required this.startDate,
    required this.dueDate,
    required this.members,
    required this.milestones,
  });

  factory ProjectItem.fromJson(Map<String, dynamic> j) => ProjectItem(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        client: (j['client'] ?? '').toString(),
        color: (j['color'] ?? j['c'] ?? '#0a84ff').toString(),
        startDate: (j['startDate'] ?? j['start'] ?? '').toString(),
        dueDate: (j['dueDate'] ?? j['due'] ?? '').toString(),
        members: ((j['members'] as List?) ?? []).map((e) => e.toString()).toList(),
        milestones: ((j['milestones'] ?? j['ms']) as List? ?? [])
            .map((e) => ProjectMilestone.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'client': client,
        'color': color,
        'startDate': startDate,
        'dueDate': dueDate,
        'members': members,
        'milestones': milestones.map((m) => m.toJson()).toList(),
      };
}

class TaskSubtask {
  String title;
  bool done;
  TaskSubtask({required this.title, required this.done});

  factory TaskSubtask.fromJson(Map<String, dynamic> j) =>
      TaskSubtask(title: (j['title'] ?? j['t'] ?? '').toString(), done: j['done'] == true || j['d'] == true);

  Map<String, dynamic> toJson() => {'title': title, 'done': done};
}

class TaskLog {
  String date;
  String enteredById;
  String forMemberId;
  int progressPct;
  String note;

  TaskLog({
    required this.date,
    required this.enteredById,
    required this.forMemberId,
    required this.progressPct,
    required this.note,
  });

  factory TaskLog.fromJson(Map<String, dynamic> j) => TaskLog(
        date: (j['date'] ?? j['d'] ?? '').toString(),
        enteredById: (j['enteredById'] ?? j['by'] ?? 'u1').toString(),
        forMemberId: (j['forMemberId'] ?? j['for'] ?? 'u1').toString(),
        progressPct: (j['progressPct'] ?? j['pct'] ?? 0) is num ? (j['progressPct'] ?? j['pct']).toInt() : 0,
        note: (j['note'] ?? '').toString(),
      );

  Map<String, dynamic> toJson() => {
        'date': date,
        'enteredById': enteredById,
        'forMemberId': forMemberId,
        'progressPct': progressPct,
        'note': note,
      };
}

class ProjectTask {
  String id;
  String projectId;
  String title;
  String assignedToId;
  String status; // todo, doing, review, done
  String priority; // High, Medium, Low
  String dueDate;
  int progressPct;
  String description;
  String leadId;
  String clientName;
  List<TaskSubtask> subtasks;
  List<TaskLog> logs;

  ProjectTask({
    required this.id,
    required this.projectId,
    required this.title,
    required this.assignedToId,
    required this.status,
    required this.priority,
    required this.dueDate,
    required this.progressPct,
    required this.description,
    this.leadId = '',
    this.clientName = '',
    required this.subtasks,
    required this.logs,
  });

  factory ProjectTask.fromJson(Map<String, dynamic> j) => ProjectTask(
        id: (j['id'] ?? '').toString(),
        projectId: (j['projectId'] ?? j['pid'] ?? '').toString(),
        title: (j['title'] ?? '').toString(),
        assignedToId: (j['assignedToId'] ?? j['who'] ?? 'u1').toString(),
        status: (j['status'] ?? 'todo').toString(),
        priority: (j['priority'] ?? j['pri'] ?? 'Medium').toString(),
        dueDate: (j['dueDate'] ?? j['due'] ?? '').toString(),
        progressPct: (j['progressPct'] ?? j['pct'] ?? 0) is num ? (j['progressPct'] ?? j['pct']).toInt() : 0,
        description: (j['description'] ?? j['desc'] ?? '').toString(),
        leadId: (j['leadId'] ?? '').toString(),
        clientName: (j['clientName'] ?? '').toString(),
        subtasks: ((j['subtasks'] ?? j['subs']) as List? ?? [])
            .map((e) => TaskSubtask.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        logs: ((j['logs'] ?? j['log']) as List? ?? [])
            .map((e) => TaskLog.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'projectId': projectId,
        'title': title,
        'assignedToId': assignedToId,
        'status': status,
        'priority': priority,
        'dueDate': dueDate,
        'progressPct': progressPct,
        'description': description,
        'leadId': leadId,
        'clientName': clientName,
        'subtasks': subtasks.map((s) => s.toJson()).toList(),
        'logs': logs.map((l) => l.toJson()).toList(),
      };
}

class LeadStage {
  String id;
  String name;
  int probability;
  String kind; // open, won, lost
  String color;
  String tag;
  int sortOrder;

  LeadStage({
    required this.id,
    required this.name,
    required this.probability,
    required this.kind,
    required this.color,
    required this.tag,
    required this.sortOrder,
  });

  factory LeadStage.fromJson(Map<String, dynamic> j, [int idx = 0]) => LeadStage(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        probability: (j['probability'] ?? j['prob'] ?? 0) is num ? (j['probability'] ?? j['prob']).toInt() : 0,
        kind: (j['kind'] ?? 'open').toString(),
        color: (j['color'] ?? j['c'] ?? '#8e8e93').toString(),
        tag: (j['tag'] ?? '').toString(),
        sortOrder: (j['sortOrder'] ?? idx) is num ? (j['sortOrder'] ?? idx).toInt() : idx,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'probability': probability,
        'kind': kind,
        'color': color,
        'tag': tag,
        'sortOrder': sortOrder,
      };
}

class LeadActivity {
  String date;
  String text;
  LeadActivity({required this.date, required this.text});

  factory LeadActivity.fromJson(Map<String, dynamic> j) =>
      LeadActivity(date: (j['date'] ?? j['d'] ?? '').toString(), text: (j['text'] ?? j['t'] ?? '').toString());

  Map<String, dynamic> toJson() => {'date': date, 'text': text};
}

class LeadItem {
  String id;
  String company;
  String contactName;
  double value; // Installation / Implementation charges (One-time)
  double recurringValue; // Recurring revenue (counted while not Lost)
  String recurringCycle; // Monthly, Quarterly, Yearly
  String stageId;
  String ownerId; // Assigned to
  String createdById; // Created by
  String source;
  String phone;
  String email;
  String createdDate;
  String nextFollowUp;
  String notes;
  String installationDate;
  String trialStartDate;
  String trialEndDate;
  String supportDate;
  String supportEndDate;
  String supportTimeFrom;
  String supportTimeTo;
  String devDueDate;
  String devAssignedToId;
  String devRequirements;
  List<LeadActivity> activities;

  LeadItem({
    required this.id,
    required this.company,
    required this.contactName,
    required this.value,
    this.recurringValue = 0,
    this.recurringCycle = 'Monthly',
    required this.stageId,
    required this.ownerId,
    required this.createdById,
    required this.source,
    required this.phone,
    required this.email,
    required this.createdDate,
    required this.nextFollowUp,
    this.notes = '',
    this.installationDate = '',
    this.trialStartDate = '',
    this.trialEndDate = '',
    this.supportDate = '',
    this.supportEndDate = '',
    this.supportTimeFrom = '',
    this.supportTimeTo = '',
    this.devDueDate = '',
    this.devAssignedToId = '',
    this.devRequirements = '',
    required this.activities,
  });

  factory LeadItem.fromJson(Map<String, dynamic> j) {
    final owner = (j['ownerId'] ?? j['owner'] ?? 'u1').toString();
    return LeadItem(
      id: (j['id'] ?? '').toString(),
      company: (j['company'] ?? '').toString(),
      contactName: (j['contactName'] ?? j['name'] ?? '').toString(),
      value: _toDouble(j['value']),
      recurringValue: _toDouble(j['recurringValue'] ?? j['recVal']),
      recurringCycle: (j['recurringCycle'] ?? j['recCycle'] ?? 'Monthly').toString(),
      stageId: (j['stageId'] ?? j['stage'] ?? 's1').toString(),
      ownerId: owner,
      createdById: (j['createdById'] ?? j['createdBy'] ?? owner).toString().isEmpty
          ? owner
          : (j['createdById'] ?? j['createdBy'] ?? owner).toString(),
      source: (j['source'] ?? j['src'] ?? 'Referral').toString(),
      phone: (j['phone'] ?? '').toString(),
      email: (j['email'] ?? '').toString(),
      createdDate: (j['createdDate'] ?? j['created'] ?? '').toString(),
      nextFollowUp: (j['nextFollowUp'] ?? j['next'] ?? '').toString(),
      notes: (j['notes'] ?? '').toString(),
      installationDate: (j['installationDate'] ?? j['installDate'] ?? '').toString(),
      trialStartDate: (j['trialStartDate'] ?? j['trialFrom'] ?? '').toString(),
      trialEndDate: (j['trialEndDate'] ?? j['trialTo'] ?? '').toString(),
      supportDate: (j['supportDate'] ?? j['supDate'] ?? '').toString(),
      supportEndDate: (j['supportEndDate'] ?? j['supEnd'] ?? '').toString(),
      supportTimeFrom: (j['supportTimeFrom'] ?? j['supFrom'] ?? '').toString(),
      supportTimeTo: (j['supportTimeTo'] ?? j['supTo'] ?? '').toString(),
      devDueDate: (j['devDueDate'] ?? j['devDue'] ?? '').toString(),
      devAssignedToId: (j['devAssignedToId'] ?? j['devWho'] ?? '').toString(),
      devRequirements: (j['devRequirements'] ?? j['devReq'] ?? '').toString(),
      activities: ((j['activities'] ?? j['act']) as List? ?? [])
          .map((e) => LeadActivity.fromJson(Map<String, dynamic>.from(e)))
          .toList(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'company': company,
        'contactName': contactName,
        'value': value,
        'recurringValue': recurringValue,
        'recurringCycle': recurringCycle,
        'stageId': stageId,
        'ownerId': ownerId,
        'createdById': createdById,
        'source': source,
        'phone': phone,
        'email': email,
        'createdDate': createdDate,
        'nextFollowUp': nextFollowUp,
        'notes': notes,
        'installationDate': installationDate,
        'trialStartDate': trialStartDate,
        'trialEndDate': trialEndDate,
        'supportDate': supportDate,
        'supportEndDate': supportEndDate,
        'supportTimeFrom': supportTimeFrom,
        'supportTimeTo': supportTimeTo,
        'devDueDate': devDueDate,
        'devAssignedToId': devAssignedToId,
        'devRequirements': devRequirements,
        'activities': activities.map((a) => a.toJson()).toList(),
      };
}

class PaymentItem {
  String id;
  String leadId;
  double amount;
  String date;
  String method;
  String paymentType; // One-time, Recurring
  String billingCycle; // '', Monthly, Quarterly, Yearly
  String billingMonth; // e.g. '2026-12' for Monthly Hisab
  String attachmentName;
  String attachmentData;

  PaymentItem({
    required this.id,
    required this.leadId,
    required this.amount,
    required this.date,
    required this.method,
    this.paymentType = 'One-time',
    this.billingCycle = '',
    this.billingMonth = '',
    this.attachmentName = '',
    this.attachmentData = '',
  });

  factory PaymentItem.fromJson(Map<String, dynamic> j) => PaymentItem(
        id: (j['id'] ?? '').toString(),
        leadId: (j['leadId'] ?? j['lead'] ?? '').toString(),
        amount: _toDouble(j['amount'] ?? j['amt']),
        date: (j['date'] ?? '').toString(),
        method: (j['method'] ?? 'Bank transfer').toString(),
        paymentType: (j['paymentType'] ?? j['ptype'] ?? 'One-time').toString(),
        billingCycle: (j['billingCycle'] ?? j['cycle'] ?? '').toString(),
        billingMonth: (j['billingMonth'] ?? j['bmonth'] ?? '').toString(),
        attachmentName: (j['attachmentName'] ?? j['attName'] ?? '').toString(),
        attachmentData: (j['attachmentData'] ?? j['attData'] ?? '').toString(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'leadId': leadId,
        'clientName': '',
        'amount': amount,
        'date': date,
        'method': method,
        'paymentType': paymentType,
        'billingCycle': billingCycle,
        'billingMonth': billingMonth,
        'attachmentName': attachmentName,
        'attachmentData': attachmentData,
      };
}

class ExpenseItem {
  String id;
  String category;
  double amount;
  String date;
  String description;

  ExpenseItem({
    required this.id,
    required this.category,
    required this.amount,
    required this.date,
    required this.description,
  });

  factory ExpenseItem.fromJson(Map<String, dynamic> j) => ExpenseItem(
        id: (j['id'] ?? '').toString(),
        category: (j['category'] ?? j['cat'] ?? 'Office').toString(),
        amount: _toDouble(j['amount'] ?? j['amt']),
        date: (j['date'] ?? '').toString(),
        description: (j['description'] ?? j['desc'] ?? '').toString(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'category': category,
        'amount': amount,
        'date': date,
        'description': description,
      };
}

class MarketingChannel {
  String id;
  String name;
  double budget;
  double spent;
  int leadsGenerated;

  MarketingChannel({
    required this.id,
    required this.name,
    required this.budget,
    required this.spent,
    required this.leadsGenerated,
  });

  factory MarketingChannel.fromJson(Map<String, dynamic> j) => MarketingChannel(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        budget: _toDouble(j['budget']),
        spent: _toDouble(j['spent']),
        leadsGenerated: _toDouble(j['leadsGenerated'] ?? j['leads']).toInt(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'budget': budget,
        'spent': spent,
        'leadsGenerated': leadsGenerated,
      };
}

class QuoteLineItem {
  String description;
  double quantity;
  double rate;
  QuoteLineItem({required this.description, required this.quantity, required this.rate});

  factory QuoteLineItem.fromJson(Map<String, dynamic> j) => QuoteLineItem(
        description: (j['description'] ?? j['d'] ?? '').toString(),
        quantity: _toDouble(j['quantity'] ?? j['q'], fallback: 1),
        rate: _toDouble(j['rate'] ?? j['r']),
      );

  Map<String, dynamic> toJson() => {'description': description, 'quantity': quantity, 'rate': rate};
}

class QuotationItem {
  String id;
  String quoteNumber;
  String leadId;
  String date;
  String validUntil;
  String status;
  List<QuoteLineItem> items;
  double discountPct;
  double taxPct;
  String notes;

  QuotationItem({
    required this.id,
    required this.quoteNumber,
    required this.leadId,
    required this.date,
    required this.validUntil,
    required this.status,
    required this.items,
    required this.discountPct,
    required this.taxPct,
    required this.notes,
  });

  double get subtotal => items.fold(0, (s, i) => s + i.quantity * i.rate);
  double get discountAmount => subtotal * discountPct / 100;
  double get taxAmount => (subtotal - discountAmount) * taxPct / 100;
  double get total => subtotal - discountAmount + taxAmount;

  factory QuotationItem.fromJson(Map<String, dynamic> j) {
    final rawNotes = (j['notes'] ?? '').toString();
    return QuotationItem(
      id: (j['id'] ?? '').toString(),
      quoteNumber: (j['number'] ?? j['quoteNumber'] ?? j['no'] ?? '').toString(),
      leadId: (j['leadId'] ?? j['lead'] ?? '').toString(),
      date: (j['date'] ?? '').toString(),
      validUntil: (j['validUntil'] ?? j['valid'] ?? '').toString(),
      status: (j['status'] ?? 'Draft').toString(),
      items: ((j['items'] as List?) ?? [])
          .map((e) => QuoteLineItem.fromJson(Map<String, dynamic>.from(e)))
          .toList(),
      discountPct: _toDouble(j['discountPct'] ?? j['disc']),
      taxPct: _toDouble(j['taxPct'] ?? j['tax']),
      notes: rawNotes.trim().isEmpty ? kDefaultQuoteTerms : rawNotes,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'number': quoteNumber,
        'quoteNumber': quoteNumber,
        'leadId': leadId,
        'date': date,
        'validUntil': validUntil,
        'status': status,
        'items': items.map((i) => i.toJson()).toList(),
        'discountPct': discountPct,
        'taxPct': taxPct,
        'notes': notes,
      };
}

class ProposalItem {
  String id;
  String proposalNumber;
  String title;
  String leadId;
  String quoteId;
  String status;
  String date;
  String summary;
  String scope;
  String timeline;
  String terms;

  ProposalItem({
    required this.id,
    required this.proposalNumber,
    required this.title,
    required this.leadId,
    required this.quoteId,
    required this.status,
    required this.date,
    required this.summary,
    required this.scope,
    required this.timeline,
    required this.terms,
  });

  factory ProposalItem.fromJson(Map<String, dynamic> j) => ProposalItem(
        id: (j['id'] ?? '').toString(),
        proposalNumber: (j['number'] ?? j['proposalNumber'] ?? j['no'] ?? '').toString(),
        title: (j['title'] ?? '').toString(),
        leadId: (j['leadId'] ?? j['lead'] ?? '').toString(),
        quoteId: (j['quotationId'] ?? j['quoteId'] ?? j['quote'] ?? '').toString(),
        status: (j['status'] ?? 'Draft').toString(),
        date: (j['date'] ?? '').toString(),
        summary: (j['summary'] ?? '').toString(),
        scope: (j['scope'] ?? '').toString(),
        timeline: (j['timeline'] ?? '').toString(),
        terms: (j['terms'] ?? '').toString(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'number': proposalNumber,
        'proposalNumber': proposalNumber,
        'title': title,
        'leadId': leadId,
        'quotationId': quoteId.isEmpty ? null : quoteId,
        'quoteId': quoteId,
        'status': status,
        'date': date,
        'summary': summary,
        'scope': scope,
        'timeline': timeline,
        'terms': terms,
      };
}

class GoalItem {
  String id;
  String name;
  String metric; // revenue, closings, installs, tasks, manual
  double target;
  double manualValue;
  String startDate;
  String endDate;
  String ownerId;
  String color;

  GoalItem({
    required this.id,
    required this.name,
    required this.metric,
    required this.target,
    required this.manualValue,
    required this.startDate,
    required this.endDate,
    required this.ownerId,
    required this.color,
  });

  factory GoalItem.fromJson(Map<String, dynamic> j) => GoalItem(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        metric: (j['metric'] ?? 'revenue').toString(),
        target: _toDouble(j['target']),
        manualValue: _toDouble(j['manualAchieved'] ?? j['manualValue'] ?? j['manual']),
        startDate: (j['startDate'] ?? j['start'] ?? '').toString(),
        endDate: (j['endDate'] ?? j['end'] ?? '').toString(),
        ownerId: (j['ownerId'] ?? j['owner'] ?? 'u1').toString(),
        color: (j['color'] ?? j['c'] ?? '#30b0c7').toString(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'metric': metric,
        'target': target,
        'manualAchieved': manualValue,
        'manualValue': manualValue,
        'startDate': startDate,
        'endDate': endDate,
        'ownerId': ownerId,
        'color': color,
      };
}

class SoftwareProduct {
  String id;
  String name;
  String category;
  double price;
  String status;
  String tagline;
  String description;
  List<String> features;
  List<String> images;
  String videoUrl;

  SoftwareProduct({
    required this.id,
    required this.name,
    required this.category,
    required this.price,
    this.status = 'Active',
    required this.tagline,
    required this.description,
    required this.features,
    required this.images,
    required this.videoUrl,
  });

  factory SoftwareProduct.fromJson(Map<String, dynamic> j) => SoftwareProduct(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        category: (j['category'] ?? j['cat'] ?? 'POS Software').toString(),
        price: _toDouble(j['price']),
        status: (j['status'] ?? 'Active').toString(),
        tagline: (j['tagline'] ?? '').toString(),
        description: (j['description'] ?? j['desc'] ?? '').toString(),
        features: ((j['features'] as List?) ?? []).map((e) => e.toString()).toList(),
        images: ((j['images'] as List?) ?? []).map((e) => e.toString()).toList(),
        videoUrl: (j['videoUrl'] ?? j['video'] ?? '').toString(),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'category': category,
        'price': price,
        'status': status,
        'tagline': tagline,
        'description': description,
        'features': features,
        'images': images,
        'videoUrl': videoUrl,
      };
}

class ActivityEntry {
  String date;
  String text;
  ActivityEntry({required this.date, required this.text});

  factory ActivityEntry.fromJson(Map<String, dynamic> j) =>
      ActivityEntry(date: (j['date'] ?? j['d'] ?? '').toString(), text: (j['text'] ?? j['t'] ?? '').toString());

  Map<String, dynamic> toJson() => {'date': date, 'text': text};
}

class AppNotif {
  String id;
  String module;
  String title;
  String body;
  String color;
  String time;
  bool read;

  AppNotif({
    required this.id,
    required this.module,
    required this.title,
    required this.body,
    required this.color,
    required this.time,
    this.read = false,
  });
}

class FinanceSummary {
  final List<LeadItem> openLeads;
  final List<LeadItem> wonLeads;
  final double expectedTotal;
  final double quoteSharedVal;
  final double nearClosingVal;
  final double devInstallVal;
  final double activeRecurring;
  final int activeRecurringCount;
  final double pipeline;
  final double booked;
  final double received;
  final double oneTimeReceived;
  final double recurringReceived;
  final double expenses;
  final double outstanding;
  final double netCash;
  final double mktBudget;
  final double mktSpent;
  final int mktLeads;

  const FinanceSummary({
    required this.openLeads,
    required this.wonLeads,
    required this.expectedTotal,
    required this.quoteSharedVal,
    required this.nearClosingVal,
    required this.devInstallVal,
    required this.activeRecurring,
    required this.activeRecurringCount,
    required this.pipeline,
    required this.booked,
    required this.received,
    required this.oneTimeReceived,
    required this.recurringReceived,
    required this.expenses,
    required this.outstanding,
    required this.netCash,
    required this.mktBudget,
    required this.mktSpent,
    required this.mktLeads,
  });
}

double _toDouble(dynamic v, {double fallback = 0}) {
  if (v == null) return fallback;
  if (v is num) return v.toDouble();
  return double.tryParse(v.toString()) ?? fallback;
}
