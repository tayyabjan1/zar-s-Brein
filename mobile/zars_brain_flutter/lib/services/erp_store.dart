import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/erp_models.dart';

const kAppVersion = '1.1.3';
const kAppBuildNumber = 5;

class AppUpdateInfo {
  final String latestVersion;
  final int buildNumber;
  final String releaseNotes;
  final bool mandatory;
  final String apkUrl;

  const AppUpdateInfo({
    required this.latestVersion,
    required this.buildNumber,
    required this.releaseNotes,
    required this.mandatory,
    required this.apkUrl,
  });
}

class ErpStore extends ChangeNotifier {
  static const _kDataKey = 'zars_brain_flutter_v1';
  static const _kApiKey = 'zars_brain_api_url';
  static const _kTokenKey = 'zars_brain_token';
  static const _kUserKey = 'zars_brain_me';
  static const _kThemeKey = 'zars_brain_theme';
  static const _kNotifiedBuildKey = 'zars_brain_notified_build';
  static const _notifChannel = MethodChannel('zars.brain/notifications');

  static String defaultServerUrl() {
    if (kIsWeb) {
      final host = Uri.base.host.toLowerCase();
      if (host == 'localhost' || host == '127.0.0.1') {
        return 'http://localhost:5270';
      }
      return 'https://zarsbrain.zarstech.com';
    }
    return 'https://zarsbrain.zarstech.com';
  }

  String currency = 'Rs';
  String companyName = 'ZarsTech (Pvt) Ltd';
  String companyTagline = 'Enterprise POS, ERP & Cloud Solutions';
  String companyAddress = 'Gulberg III, Lahore';
  String companyPhone = '';
  String companyEmail = 'ceo@zarstech.com';
  String companyWebsite = 'https://zarstech.com';
  String companyTaxId = '';
  String companyLogo = '';
  String bankDetails = '';
  String defaultQuoteTerms = kDefaultQuoteTerms;
  List<String> departments = List<String>.from(kDefaultDepartments);
  String apiUrl = defaultServerUrl();
  String authToken = '';
  String currentUserId = '';
  ThemeMode themeMode = ThemeMode.light;
  bool loading = true;
  bool syncing = false;
  String lastSyncError = '';
  int quoteSeq = 1001;
  int propSeq = 101;

  List<TeamMember> team = [];
  List<ProjectItem> projects = [];
  List<ProjectTask> tasks = [];
  List<LeadStage> stages = [];
  List<LeadItem> leads = [];
  List<PaymentItem> payments = [];
  List<ExpenseItem> expenses = [];
  List<MarketingChannel> channels = [];
  List<QuotationItem> quotes = [];
  List<ProposalItem> proposals = [];
  List<GoalItem> goals = [];
  List<SoftwareProduct> products = [];
  List<ActivityEntry> activity = [];
  List<AppNotif> notifications = [];
  AppUpdateInfo? availableUpdate;
  bool updateBannerDismissed = false;

  bool get hasAppUpdate => availableUpdate != null && availableUpdate!.buildNumber > kAppBuildNumber;

  Timer? _syncTimer;

  bool get isSignedIn =>
      currentUserId.isNotEmpty &&
      (apiUrl.isEmpty || authToken.isNotEmpty) &&
      team.any((u) => u.id == currentUserId && u.isActive);

  TeamMember get currentUser =>
      team.firstWhere((u) => u.id == currentUserId, orElse: () => team.isNotEmpty ? team.first : _defaultAdmin());

  bool canView(String mod) => currentUser.canView(mod);
  bool canEdit(String mod) => currentUser.canEdit(mod);

  List<LeadItem> get visibleLeads {
    if (currentUser.systemRole == 'Admin') return leads;
    return leads
        .where((l) => l.ownerId == currentUserId || (l.createdById.isEmpty ? l.ownerId : l.createdById) == currentUserId)
        .toList();
  }

  List<ProjectTask> get visibleTasks {
    if (currentUser.systemRole == 'Admin') return tasks;
    return tasks.where((t) => t.assignedToId == currentUserId).toList();
  }

  int get unreadNotifs => notifications.where((n) => !n.read).length;

  static TeamMember _defaultAdmin() => TeamMember(
        id: 'u1',
        name: 'CEO',
        role: 'CEO',
        color: '#0071e3',
        username: 'admin',
        email: 'ceo@zarstech.com',
        systemRole: 'Admin',
        isActive: true,
        password: 'welcome@13055.',
        moduleAccess: defaultModuleAccess('Admin'),
      );

  static List<LeadStage> _defaultStages() => [
        LeadStage(id: 's1', name: 'New lead', probability: 10, kind: 'open', color: '#8e8e93', tag: '', sortOrder: 0),
        LeadStage(id: 's2', name: 'Contacted', probability: 20, kind: 'open', color: '#30b0c7', tag: '', sortOrder: 1),
        LeadStage(id: 's3', name: 'Quotation shared', probability: 40, kind: 'open', color: '#5856d6', tag: 'quote', sortOrder: 2),
        LeadStage(id: 's4', name: 'Near closing', probability: 70, kind: 'open', color: '#ff9f0a', tag: '', sortOrder: 3),
        LeadStage(id: 's5', name: 'Closed won', probability: 100, kind: 'won', color: '#34c759', tag: 'won', sortOrder: 4),
        LeadStage(id: 's6', name: 'Installation done', probability: 100, kind: 'won', color: '#0a84ff', tag: 'install', sortOrder: 5),
        LeadStage(id: 's7', name: 'Payment received', probability: 100, kind: 'won', color: '#28a745', tag: 'paid', sortOrder: 6),
        LeadStage(id: 's8', name: 'Support', probability: 100, kind: 'won', color: '#af52de', tag: '', sortOrder: 7),
        LeadStage(id: 's9', name: 'Lost', probability: 0, kind: 'lost', color: '#ff3b30', tag: '', sortOrder: 8),
      ];

  static String _normalizeApiUrl(String? raw) {
    final s = (raw ?? '').trim().replaceAll(RegExp(r'/+$'), '');
    if (s.isEmpty || s.contains('10.0.2.2')) return defaultServerUrl();
    if (!kIsWeb && (s.contains('localhost') || s.contains('127.0.0.1'))) return defaultServerUrl();
    if (!s.startsWith('http://') && !s.startsWith('https://')) return 'https://$s';
    return s;
  }

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final savedApi = prefs.getString(_kApiKey);
    apiUrl = _normalizeApiUrl(savedApi);
    if (savedApi != apiUrl) {
      await prefs.setString(_kApiKey, apiUrl);
    }
    authToken = prefs.getString(_kTokenKey) ?? '';
    currentUserId = prefs.getString(_kUserKey) ?? '';
    final th = prefs.getString(_kThemeKey) ?? 'light';
    themeMode = th == 'dark' ? ThemeMode.dark : ThemeMode.light;

    final raw = prefs.getString(_kDataKey);
    if (raw != null && raw.isNotEmpty) {
      try {
        _loadFromMap(jsonDecode(raw) as Map<String, dynamic>);
      } catch (_) {
        _seedFresh();
      }
    } else {
      _seedFresh();
    }
    if (team.isEmpty) team = [_defaultAdmin()];
    if (stages.isEmpty) stages = _defaultStages();

    loading = false;
    notifyListeners();

    if (isSignedIn && apiUrl.isNotEmpty) {
      await pullFromApi(silent: true);
    }
    if (apiUrl.isNotEmpty) {
      await checkAppUpdate();
    }
    _syncTimer?.cancel();
    _syncTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (isSignedIn && apiUrl.isNotEmpty) pullFromApi(silent: true);
      if (apiUrl.isNotEmpty) checkAppUpdate();
    });
  }

  Future<bool> checkAppUpdate({bool forceNotify = false}) async {
    if (apiUrl.isEmpty) return false;
    try {
      final res = await http.get(Uri.parse('$apiUrl/api/app/version')).timeout(const Duration(seconds: 6));
      if (res.statusCode < 200 || res.statusCode >= 300) return false;
      final d = jsonDecode(res.body) as Map<String, dynamic>;
      final ver = (d['latestVersion'] ?? kAppVersion).toString();
      final bld = (d['buildNumber'] is num) ? (d['buildNumber'] as num).toInt() : int.tryParse('${d['buildNumber']}') ?? kAppBuildNumber;
      final notes = (d['releaseNotes'] ?? 'A new version of Zar\'s Brain is ready.').toString();
      final mand = d['mandatory'] == true;
      final url = (d['apkUrl'] ?? '$apiUrl/zars-brain.apk').toString();

      if (bld > kAppBuildNumber) {
        availableUpdate = AppUpdateInfo(
          latestVersion: ver,
          buildNumber: bld,
          releaseNotes: notes,
          mandatory: mand,
          apkUrl: url,
        );
        final prefs = await SharedPreferences.getInstance();
        final lastNotified = prefs.getInt(_kNotifiedBuildKey) ?? 0;
        if (forceNotify || bld > lastNotified) {
          await prefs.setInt(_kNotifiedBuildKey, bld);
          updateBannerDismissed = false;
          notifications.insert(
            0,
            AppNotif(
              id: uid('upd'),
              module: 'App Update',
              title: 'Update Available · v$ver',
              body: notes.isEmpty ? 'Tap to download and install the latest Zar\'s Brain APK.' : notes,
              color: '#8B35FF',
              time: DateFormat('HH:mm').format(DateTime.now()),
            ),
          );
          if (!kIsWeb) {
            try {
              await _notifChannel.invokeMethod('showUpdateNotification', {
                'title': "Zar's Brain v$ver Available",
                'body': notes.isEmpty ? 'Tap to download and install the latest update.' : notes,
                'url': url,
              });
            } catch (_) {
              // Platform channel unavailable on non-Android targets
            }
          }
        }
        notifyListeners();
        return true;
      } else {
        availableUpdate = null;
        notifyListeners();
        return false;
      }
    } catch (_) {
      return false;
    }
  }

  void dismissUpdateBanner() {
    updateBannerDismissed = true;
    notifyListeners();
  }

  @override
  void dispose() {
    _syncTimer?.cancel();
    super.dispose();
  }

  void _seedFresh() {
    team = [_defaultAdmin()];
    stages = _defaultStages();
    projects = [];
    tasks = [];
    leads = [];
    payments = [];
    expenses = [];
    channels = [];
    quotes = [];
    proposals = [];
    goals = [];
    products = [];
    activity = [];
  }

  void _loadFromMap(Map<String, dynamic> j) {
    final oldPasses = {for (final u in team) u.id: u.password};
    if (j['team'] is List && (j['team'] as List).isNotEmpty) {
      team = (j['team'] as List)
          .map((e) => TeamMember.fromJson(Map<String, dynamic>.from(e), keepPass: oldPasses[e['id']]))
          .toList();
    }
    if (j['stages'] is List && (j['stages'] as List).isNotEmpty) {
      final list = (j['stages'] as List);
      stages = [
        for (int i = 0; i < list.length; i++) LeadStage.fromJson(Map<String, dynamic>.from(list[i]), i),
      ];
    }
    if (j['departments'] is List && (j['departments'] as List).isNotEmpty) {
      departments = (j['departments'] as List).map((e) => e.toString().trim()).where((s) => s.isNotEmpty).toList();
    }
    projects = ((j['projects'] as List?) ?? []).map((e) => ProjectItem.fromJson(Map<String, dynamic>.from(e))).toList();
    tasks = ((j['tasks'] as List?) ?? []).map((e) => ProjectTask.fromJson(Map<String, dynamic>.from(e))).toList();
    leads = ((j['leads'] as List?) ?? []).map((e) => LeadItem.fromJson(Map<String, dynamic>.from(e))).toList();
    payments = ((j['payments'] as List?) ?? []).map((e) => PaymentItem.fromJson(Map<String, dynamic>.from(e))).toList();
    expenses = ((j['expenses'] as List?) ?? []).map((e) => ExpenseItem.fromJson(Map<String, dynamic>.from(e))).toList();
    channels = ((j['channels'] as List?) ?? []).map((e) => MarketingChannel.fromJson(Map<String, dynamic>.from(e))).toList();
    quotes = ((j['quotes'] as List?) ?? []).map((e) => QuotationItem.fromJson(Map<String, dynamic>.from(e))).toList();
    proposals = ((j['proposals'] as List?) ?? []).map((e) => ProposalItem.fromJson(Map<String, dynamic>.from(e))).toList();
    goals = ((j['goals'] as List?) ?? []).map((e) => GoalItem.fromJson(Map<String, dynamic>.from(e))).toList();
    products = ((j['products'] as List?) ?? []).map((e) => SoftwareProduct.fromJson(Map<String, dynamic>.from(e))).toList();
    activity = ((j['activity'] as List?) ?? []).map((e) => ActivityEntry.fromJson(Map<String, dynamic>.from(e))).toList();
  }

  Future<void> _saveLocal() async {
    final prefs = await SharedPreferences.getInstance();
    final map = {
      'team': team.map((e) => e.toJson()).toList(),
      'departments': departments,
      'stages': stages.map((e) => e.toJson()).toList(),
      'projects': projects.map((e) => e.toJson()).toList(),
      'tasks': tasks.map((e) => e.toJson()).toList(),
      'leads': leads.map((e) => e.toJson()).toList(),
      'payments': payments.map((e) => e.toJson()).toList(),
      'expenses': expenses.map((e) => e.toJson()).toList(),
      'channels': channels.map((e) => e.toJson()).toList(),
      'quotes': quotes.map((e) => e.toJson()).toList(),
      'proposals': proposals.map((e) => e.toJson()).toList(),
      'goals': goals.map((e) => e.toJson()).toList(),
      'products': products.map((e) => e.toJson()).toList(),
      'activity': activity.map((e) => e.toJson()).toList(),
    };
    await prefs.setString(_kDataKey, jsonEncode(map));
  }

  Future<void> toggleTheme() async {
    themeMode = themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kThemeKey, themeMode == ThemeMode.dark ? 'dark' : 'light');
    notifyListeners();
  }

  Future<void> setServerUrl(String url) async {
    apiUrl = _normalizeApiUrl(url);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kApiKey, apiUrl);
    lastSyncError = '';
    notifyListeners();
    if (apiUrl.isNotEmpty && isSignedIn) {
      await pullFromApi(silent: false);
    }
  }

  // ===== HTTP Helper =====
  Future<dynamic> _apiReq(String method, String path, {Object? body, bool recordError = false}) async {
    if (apiUrl.isEmpty) return null;
    try {
      final uri = Uri.parse('$apiUrl$path');
      final headers = <String, String>{
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        if (authToken.isNotEmpty) 'Authorization': 'Bearer $authToken',
      };
      http.Response res;
      final encoded = body != null ? jsonEncode(body) : null;
      const timeout = Duration(seconds: 20);
      switch (method) {
        case 'GET':
          res = await http.get(uri, headers: headers).timeout(timeout);
          break;
        case 'POST':
          res = await http.post(uri, headers: headers, body: encoded).timeout(timeout);
          break;
        case 'PUT':
          res = await http.put(uri, headers: headers, body: encoded).timeout(timeout);
          break;
        case 'DELETE':
          res = await http.delete(uri, headers: headers).timeout(timeout);
          break;
        default:
          return null;
      }
      if (res.statusCode == 401) {
        if (recordError) lastSyncError = 'Session expired (401). Please sign in again.';
        await signOut();
        return null;
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        if (recordError) lastSyncError = 'Server error (${res.statusCode})';
        return null;
      }
      if (recordError) lastSyncError = '';
      if (res.statusCode == 204 || res.body.isEmpty) return true;
      return jsonDecode(res.body);
    } catch (e) {
      if (recordError) lastSyncError = 'Sync failed: ${e.toString().split('\n').first}';
      return null;
    }
  }

  // ===== Auth =====
  Future<String?> login(String usernameOrEmail, String password, {String? customApiUrl}) async {
    if (customApiUrl != null) {
      apiUrl = _normalizeApiUrl(customApiUrl);
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_kApiKey, apiUrl);
    }
    final u = usernameOrEmail.trim();
    if (u.isEmpty || password.isEmpty) return 'Please enter username/email and password.';

    // 1. Try live .NET 10 API
    if (apiUrl.isNotEmpty) {
      try {
        final res = await http
            .post(
              Uri.parse('$apiUrl/api/auth/login'),
              headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
              body: jsonEncode({'usernameOrEmail': u, 'password': password}),
            )
            .timeout(const Duration(seconds: 20));

        if (res.statusCode >= 200 && res.statusCode < 300) {
          final data = jsonDecode(res.body) as Map<String, dynamic>;
          authToken = (data['token'] ?? '').toString();
          final userMap = Map<String, dynamic>.from(data['user'] as Map);
          final synced = TeamMember.fromJson(userMap, keepPass: password);
          final idx = team.indexWhere((x) => x.id == synced.id);
          if (idx >= 0) {
            team[idx] = synced;
          } else {
            team.add(synced);
          }
          currentUserId = synced.id;
          lastSyncError = '';
          final prefs = await SharedPreferences.getInstance();
          await prefs.setString(_kTokenKey, authToken);
          await prefs.setString(_kUserKey, currentUserId);
          await _saveLocal();
          await pullFromApi(silent: false);
          notifyListeners();
          return null;
        }
        if (res.statusCode == 400 || res.statusCode == 401 || res.statusCode == 429) {
          try {
            final err = jsonDecode(res.body) as Map<String, dynamic>;
            return (err['error'] ?? 'Invalid credentials').toString();
          } catch (_) {
            return res.statusCode == 429 ? 'Too many login attempts. Wait a minute and try again.' : 'Invalid credentials';
          }
        }
        return 'Server returned HTTP ${res.statusCode}. Please try again.';
      } catch (e) {
        return 'Cannot reach $apiUrl (${e.toString().split('\n').first}). Check internet connection.';
      }
    }

    // 2. Offline fallback
    final key = u.toLowerCase();
    final idx = team.indexWhere(
      (x) => (x.username.toLowerCase() == key || x.email.toLowerCase() == key) && x.password == password,
    );
    if (idx < 0) return 'Invalid username or password.';
    if (!team[idx].isActive) return 'This account is disabled.';
    currentUserId = team[idx].id;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kUserKey, currentUserId);
    notifyListeners();
    return null;
  }

  Future<void> signOut() async {
    currentUserId = '';
    authToken = '';
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kUserKey);
    await prefs.remove(_kTokenKey);
    notifyListeners();
  }

  Future<bool> pullFromApi({bool silent = false}) async {
    if (apiUrl.isEmpty) return false;
    if (!silent) {
      syncing = true;
      notifyListeners();
    }
    try {
      final data = await _apiReq('GET', '/api/workspace', recordError: true);
      if (data is Map<String, dynamic> && data['stages'] is List) {
        if (data['settings'] is Map) {
          final st = data['settings'] as Map;
          currency = (st['currencySymbol'] ?? 'Rs').toString();
          companyName = (st['companyName'] ?? 'ZarsTech (Pvt) Ltd').toString();
          companyTagline = (st['companyTagline'] ?? '').toString();
          companyAddress = (st['companyAddress'] ?? 'Gulberg III, Lahore').toString();
          companyPhone = (st['companyPhone'] ?? '').toString();
          companyEmail = (st['companyEmail'] ?? '').toString();
          companyWebsite = (st['companyWebsite'] ?? '').toString();
          companyTaxId = (st['companyTaxId'] ?? '').toString();
          companyLogo = (st['companyLogo'] ?? '').toString();
          bankDetails = (st['bankDetails'] ?? '').toString();
          final dqt = (st['defaultQuoteTerms'] ?? '').toString();
          defaultQuoteTerms = dqt.trim().isEmpty ? kDefaultQuoteTerms : dqt;
          final rawDepts = st['departments'];
          if (rawDepts is String && rawDepts.trim().isNotEmpty) {
            final parsed = rawDepts.split(',').map((s) => s.trim()).where((s) => s.isNotEmpty).toList();
            if (parsed.isNotEmpty) departments = parsed;
          } else if (rawDepts is List && rawDepts.isNotEmpty) {
            final parsed = rawDepts.map((s) => s.toString().trim()).where((s) => s.isNotEmpty).toList();
            if (parsed.isNotEmpty) departments = parsed;
          }
        }
        _loadFromMap(data);
        lastSyncError = '';
        await _saveLocal();
        return true;
      }
      return false;
    } catch (e) {
      lastSyncError = 'Data parse error: ${e.toString().split('\n').first}';
      return false;
    } finally {
      syncing = false;
      notifyListeners();
    }
  }

  // ===== Helpers & Formatting =====
  String todayStr() => DateFormat('yyyy-MM-dd').format(DateTime.now());
  String relDate(int days) => DateFormat('yyyy-MM-dd').format(DateTime.now().add(Duration(days: days)));
  String uid(String prefix) => '$prefix${DateTime.now().microsecondsSinceEpoch.toRadixString(36)}';

  int daysDiff(String iso) {
    if (iso.isEmpty) return 999;
    final d = DateTime.tryParse(iso);
    if (d == null) return 999;
    final now = DateTime.now();
    final t = DateTime(now.year, now.month, now.day);
    return DateTime(d.year, d.month, d.day).difference(t).inDays;
  }

  String fmtDate(String iso) {
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    return DateFormat('d MMM').format(d);
  }

  String fmtDateYear(String iso) {
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    return DateFormat('d MMM y').format(d);
  }

  String money(num v) => '$currency ${NumberFormat('#,##0').format(v.round())}';

  String compactMoney(num v) {
    final a = v.abs();
    final sign = v < 0 ? '−' : '';
    if (a >= 10000000) return '$sign$currency ${(a / 10000000).toStringAsFixed(1)}Cr';
    if (a >= 1000000) return '$sign$currency ${(a / 1000000).toStringAsFixed(2)}M';
    if (a >= 1000) return '$sign$currency ${(a / 1000).toStringAsFixed(a >= 10000 ? 0 : 1)}K';
    return '$sign${money(a)}';
  }

  TeamMember userById(String id) => team.firstWhere(
        (u) => u.id == id,
        orElse: () => TeamMember(
          id: id,
          name: 'Unassigned',
          role: '',
          color: '#8e8e93',
          username: '',
          email: '',
          systemRole: 'Member',
          isActive: true,
          moduleAccess: {},
        ),
      );

  ProjectItem? projectById(String id) {
    for (final p in projects) {
      if (p.id == id) return p;
    }
    return null;
  }

  LeadStage stageById(String id) => stages.firstWhere(
        (s) => s.id == id,
        orElse: () => LeadStage(id: id, name: '—', probability: 0, kind: 'open', color: '#8e8e93', tag: '', sortOrder: 0),
      );

  LeadItem? leadById(String id) {
    for (final l in leads) {
      if (l.id == id) return l;
    }
    return null;
  }

  int stageIdx(String id) => stages.indexWhere((s) => s.id == id);
  int tagIdx(String tag) => stages.indexWhere((s) => s.tag == tag);
  bool isLeadWon(LeadItem l) => stageById(l.stageId).kind == 'won';
  bool isLeadInstalled(LeadItem l) {
    final i = tagIdx('install');
    return i >= 0 && stageIdx(l.stageId) >= i && stageById(l.stageId).kind != 'lost';
  }

  double paidForLead(String lid) =>
      payments.where((p) => p.leadId == lid).fold(0.0, (s, p) => s + p.amount);

  int projectPct(String pid) {
    final ts = tasks.where((t) => t.projectId == pid).toList();
    if (ts.isEmpty) return 0;
    return (ts.fold<int>(0, (s, t) => s + t.progressPct) / ts.length).round();
  }

  FinanceSummary calcFinance({String? fromDate, String? toDate}) {
    final fFrom = (fromDate ?? '').trim();
    final fTo = (toDate ?? '').trim();
    bool inRange(String iso) {
      if (fFrom.isNotEmpty && iso.compareTo(fFrom) < 0) return false;
      if (fTo.isNotEmpty && iso.compareTo(fTo) > 0) return false;
      return true;
    }

    final vLeads = visibleLeads;
    final open = vLeads.where((l) => stageById(l.stageId).kind == 'open').toList();
    final won = vLeads.where(isLeadWon).toList();

    double qVal = 0, nVal = 0, dVal = 0, activeRec = 0;
    int activeRecCount = 0;
    for (final l in vLeads) {
      final st = stageById(l.stageId);
      if (st.kind == 'lost') continue;
      if (l.recurringValue > 0) {
        activeRec += l.recurringValue;
        activeRecCount++;
      }
      final nm = st.name.toLowerCase();
      final tg = st.tag.toLowerCase();
      if (tg == 'quote' || nm.contains('quotation') || nm.contains('quote')) {
        qVal += l.value;
      } else if (nm.contains('near') || (nm.contains('closing') && st.kind == 'open')) {
        nVal += l.value;
      } else if (tg == 'install' || nm.contains('develop') || nm.contains('install')) {
        dVal += l.value;
      }
    }
    final expTot = qVal + nVal + dVal;
    final leadPays = payments.where((p) => p.leadId.isNotEmpty && inRange(p.date)).toList();
    final oneTimeRec = leadPays.where((p) => p.paymentType != 'Recurring').fold(0.0, (s, p) => s + p.amount);
    final recRev = leadPays.where((p) => p.paymentType == 'Recurring').fold(0.0, (s, p) => s + p.amount);
    final rec = oneTimeRec + recRev;
    final exp = expenses.where((e) => inRange(e.date)).fold(0.0, (s, e) => s + e.amount);
    final booked = won.fold(0.0, (s, l) => s + l.value);
    final wonPaid = won.fold(0.0, (s, l) {
      final p = paidForLead(l.id);
      return s + (p > l.value ? l.value : p);
    });
    final out = (booked - wonPaid).clamp(0.0, double.infinity);

    return FinanceSummary(
      openLeads: open,
      wonLeads: won,
      expectedTotal: expTot,
      quoteSharedVal: qVal,
      nearClosingVal: nVal,
      devInstallVal: dVal,
      activeRecurring: activeRec,
      activeRecurringCount: activeRecCount,
      pipeline: open.fold(0.0, (s, l) => s + l.value),
      booked: booked,
      received: rec,
      oneTimeReceived: oneTimeRec,
      recurringReceived: recRev,
      expenses: exp,
      outstanding: out,
      netCash: rec - exp,
      mktBudget: channels.fold(0.0, (s, c) => s + c.budget),
      mktSpent: channels.fold(0.0, (s, c) => s + c.spent),
      mktLeads: channels.fold(0, (s, c) => s + c.leadsGenerated),
    );
  }

  double goalCurrentValue(GoalItem g) {
    if (g.metric == 'revenue') {
      return payments
          .where((p) => p.leadId.isNotEmpty && p.date.compareTo(g.startDate) >= 0 && p.date.compareTo(g.endDate) <= 0)
          .fold(0.0, (s, p) => s + p.amount);
    }
    if (g.metric == 'closings') return leads.where(isLeadWon).length.toDouble();
    if (g.metric == 'installs') return leads.where(isLeadInstalled).length.toDouble();
    if (g.metric == 'tasks') return tasks.where((t) => t.status == 'done').length.toDouble();
    return g.manualValue;
  }

  List<(String key, String label)> lastSixMonths() {
    final now = DateTime.now();
    return [
      for (int i = 5; i >= 0; i--)
        () {
          final d = DateTime(now.year, now.month - i, 1);
          return (DateFormat('yyyy-MM').format(d), DateFormat('MMM').format(d));
        }()
    ];
  }

  void _logAct(String text, {String module = 'Update', String color = '#0a84ff'}) {
    activity.insert(0, ActivityEntry(date: todayStr(), text: text));
    if (activity.length > 40) activity = activity.sublist(0, 40);
    notifications.insert(
      0,
      AppNotif(
        id: uid('n'),
        module: module,
        title: module,
        body: text,
        color: color,
        time: DateFormat('HH:mm').format(DateTime.now()),
      ),
    );
    if (notifications.length > 30) notifications = notifications.sublist(0, 30);
  }

  bool canSeeActivity(String text) {
    if (currentUser.systemRole == 'Admin') return true;
    final t = text.toLowerCase();
    if ((t.contains('payment') || t.contains('expense')) && !canView('finance')) return false;
    if ((t.contains('lead') || t.contains('moved to') || t.contains('assigned to')) && !canView('leads')) return false;
    if ((t.contains('quotation') || t.contains('q-')) && !canView('quotes')) return false;
    if ((t.contains('proposal') || t.contains('p-')) && !canView('proposals')) return false;
    if (t.contains('product') && !canView('products')) return false;
    if (t.contains('user') && !canView('users')) return false;
    if ((t.contains('task') || t.contains('milestone') || t.contains('project')) && !canView('projects')) return false;
    return true;
  }

  // ===== CRUD: Leads & Stages =====
  Future<void> addLead(LeadItem l) async {
    l.createdById = currentUserId.isNotEmpty ? currentUserId : l.ownerId;
    l.createdDate = todayStr();
    final creator = userById(l.createdById).name;
    final assignee = userById(l.ownerId).name;
    l.activities.insert(0, LeadActivity(date: todayStr(), text: 'Lead created by $creator from ${l.source} · Assigned to $assignee'));
    leads.add(l);
    _logAct('New lead: ${l.company} by $creator', module: 'Leads', color: '#ff9f0a');
    await _saveLocal();
    notifyListeners();
    final res = await _apiReq('POST', '/api/leads', body: l.toJson());
    if (res is Map && res['id'] != null) {
      l.id = res['id'].toString();
      await _saveLocal();
      notifyListeners();
    }
  }

  Future<void> updateLead(LeadItem l, {String? oldStageId, String? oldOwnerId}) async {
    if (oldStageId != null && oldStageId != l.stageId) {
      final sn = stageById(l.stageId).name;
      l.activities.insert(0, LeadActivity(date: todayStr(), text: 'Moved to $sn'));
      _logAct('${l.company} moved to $sn', module: 'Leads', color: '#ff9f0a');
    }
    if (oldOwnerId != null && oldOwnerId != l.ownerId) {
      final an = userById(l.ownerId).name;
      l.activities.insert(0, LeadActivity(date: todayStr(), text: 'Assigned to $an'));
      _logAct('${l.company} assigned to $an', module: 'Leads', color: '#0a84ff');
    }
    await _saveLocal();
    notifyListeners();
    await _apiReq('PUT', '/api/leads/${Uri.encodeComponent(l.id)}', body: l.toJson());
  }

  Future<void> deleteLead(String id) async {
    leads.removeWhere((l) => l.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/leads/${Uri.encodeComponent(id)}');
  }

  Future<void> addLeadNote(LeadItem l, String note) async {
    if (note.trim().isEmpty) return;
    l.activities.insert(0, LeadActivity(date: todayStr(), text: note.trim()));
    await _saveLocal();
    notifyListeners();
    await _apiReq('POST', '/api/leads/${Uri.encodeComponent(l.id)}/notes', body: {'text': note.trim()});
  }

  Future<void> shiftLeadToDevelopment({
    required LeadItem lead,
    required String targetStageId,
    required String dueDate,
    required String devId,
    required String requirements,
  }) async {
    final oldStage = lead.stageId;
    lead.stageId = targetStageId;
    lead.devDueDate = dueDate;
    lead.devAssignedToId = devId;
    lead.devRequirements = requirements;
    await updateLead(lead, oldStageId: oldStage);

    ProjectItem? devProj;
    for (final p in projects) {
      if (p.name.toLowerCase().contains('client development')) {
        devProj = p;
        break;
      }
    }
    if (devProj == null) {
      devProj = ProjectItem(
        id: uid('p'),
        name: 'Client Developments',
        client: 'ZarsTech Clients',
        color: '#0a84ff',
        startDate: todayStr(),
        dueDate: relDate(90),
        members: [devId],
        milestones: [],
      );
      await addProject(devProj);
    }

    final task = ProjectTask(
      id: uid('t'),
      projectId: devProj.id,
      title: '${lead.company} — Development',
      assignedToId: devId,
      status: 'todo',
      priority: 'High',
      dueDate: dueDate,
      progressPct: 0,
      description: 'Client: ${lead.company} (${lead.contactName.isEmpty ? 'Contact' : lead.contactName})\nRequirements:\n$requirements',
      leadId: lead.id,
      clientName: lead.company,
      subtasks: [],
      logs: [],
    );
    await addTask(task);
    final devName = userById(devId).name;
    await addLeadNote(lead, 'Development task assigned to $devName (Due: $dueDate)');
  }

  Future<void> reorderStages(int oldIndex, int newIndex) async {
    if (newIndex > oldIndex) newIndex--;
    final item = stages.removeAt(oldIndex);
    stages.insert(newIndex, item);
    for (int i = 0; i < stages.length; i++) {
      stages[i].sortOrder = i;
    }
    await _saveLocal();
    notifyListeners();
    await _apiReq('PUT', '/api/stages/reorder', body: {'stageIds': stages.map((s) => s.id).toList()});
  }

  Future<void> addStage(LeadStage s) async {
    final lostIdx = stages.indexWhere((x) => x.kind == 'lost');
    if (lostIdx >= 0 && s.kind != 'lost') {
      stages.insert(lostIdx, s);
    } else {
      stages.add(s);
    }
    for (int i = 0; i < stages.length; i++) {
      stages[i].sortOrder = i;
    }
    await _saveLocal();
    notifyListeners();
    final res = await _apiReq('POST', '/api/stages', body: s.toJson());
    if (res is Map && res['id'] != null) {
      s.id = res['id'].toString();
      await _saveLocal();
      notifyListeners();
    }
  }

  Future<void> updateStage(LeadStage s) async {
    await _saveLocal();
    notifyListeners();
    await _apiReq('PUT', '/api/stages/${Uri.encodeComponent(s.id)}', body: s.toJson());
  }

  Future<void> deleteStage(String id) async {
    if (stages.length <= 1) return;
    final target = stageById(id);
    final fallback = stages.firstWhere((s) => s.id != id);
    final moved = leads.where((l) => l.stageId == id).toList();
    for (final l in moved) {
      l.stageId = fallback.id;
      l.activities.insert(0, LeadActivity(date: todayStr(), text: 'Moved to ${fallback.name} (${target.name} deleted)'));
    }
    stages.removeWhere((s) => s.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/stages/${Uri.encodeComponent(id)}${moved.isNotEmpty ? '?force=true' : ''}');
  }

  // ===== CRUD: Payments, Expenses, Channels =====
  Future<void> addPayment(PaymentItem p) async {
    payments.add(p);
    final l = leadById(p.leadId);
    final tag = p.paymentType == 'Recurring' ? 'Recurring (${p.billingCycle.isEmpty ? 'Monthly' : p.billingCycle})' : 'One-time';
    if (l != null) {
      l.activities.insert(
        0,
        LeadActivity(
          date: todayStr(),
          text: '$tag payment received: ${money(p.amount)}${p.attachmentName.isNotEmpty ? ' (📎 ${p.attachmentName})' : ''}',
        ),
      );
      final pi = tagIdx('paid');
      if (pi >= 0 && paidForLead(l.id) >= l.value && stageIdx(l.stageId) < pi && isLeadWon(l)) {
        l.stageId = stages[pi].id;
      }
    }
    _logAct('$tag payment of ${money(p.amount)} from ${l?.company ?? 'lead'}', module: 'Finance', color: '#28a745');
    await _saveLocal();
    notifyListeners();
    final res = await _apiReq('POST', '/api/payments', body: p.toJson());
    if (res is Map && res['id'] != null) {
      p.id = res['id'].toString();
      await _saveLocal();
      notifyListeners();
    }
  }

  Future<void> deletePayment(String id) async {
    payments.removeWhere((p) => p.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/payments/${Uri.encodeComponent(id)}');
  }

  Future<void> saveExpense(ExpenseItem e, {bool isNew = false}) async {
    if (isNew) {
      expenses.add(e);
      _logAct('Expense added: ${money(e.amount)} (${e.category})', module: 'Finance', color: '#ff9f0a');
    }
    await _saveLocal();
    notifyListeners();
    if (isNew) {
      final res = await _apiReq('POST', '/api/expenses', body: e.toJson());
      if (res is Map && res['id'] != null) {
        e.id = res['id'].toString();
        await _saveLocal();
      }
    } else {
      await _apiReq('PUT', '/api/expenses/${Uri.encodeComponent(e.id)}', body: e.toJson());
    }
  }

  Future<void> deleteExpense(String id) async {
    expenses.removeWhere((e) => e.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/expenses/${Uri.encodeComponent(id)}');
  }

  Future<void> saveChannel(MarketingChannel c, {bool isNew = false}) async {
    if (isNew) channels.add(c);
    await _saveLocal();
    notifyListeners();
    if (isNew) {
      final res = await _apiReq('POST', '/api/channels', body: c.toJson());
      if (res is Map && res['id'] != null) {
        c.id = res['id'].toString();
        await _saveLocal();
      }
    } else {
      await _apiReq('PUT', '/api/channels/${Uri.encodeComponent(c.id)}', body: c.toJson());
    }
  }

  Future<void> deleteChannel(String id) async {
    channels.removeWhere((c) => c.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/channels/${Uri.encodeComponent(id)}');
  }

  // ===== CRUD: Projects & Tasks =====
  Future<void> addProject(ProjectItem p) async {
    projects.add(p);
    _logAct('Project created: ${p.name}', module: 'Projects', color: '#0a84ff');
    await _saveLocal();
    notifyListeners();
    final res = await _apiReq('POST', '/api/projects', body: p.toJson());
    if (res is Map && res['id'] != null) {
      p.id = res['id'].toString();
      await _saveLocal();
    }
  }

  Future<void> addMilestone(ProjectItem p, ProjectMilestone m) async {
    p.milestones.add(m);
    await _saveLocal();
    notifyListeners();
    await _apiReq('POST', '/api/projects/${Uri.encodeComponent(p.id)}/milestones', body: m.toJson());
  }

  Future<void> toggleMilestone(ProjectItem p, ProjectMilestone m) async {
    m.done = !m.done;
    if (m.done) _logAct('Milestone reached: ${m.name}', module: 'Projects', color: '#34c759');
    await _saveLocal();
    notifyListeners();
    await _apiReq('PUT', '/api/projects/${Uri.encodeComponent(p.id)}/milestones/${Uri.encodeComponent(m.id)}', body: m.toJson());
  }

  Future<void> addTask(ProjectTask t) async {
    tasks.add(t);
    _logAct('${currentUser.name} created task ${t.title}', module: 'Projects', color: '#0a84ff');
    await _saveLocal();
    notifyListeners();
    final res = await _apiReq('POST', '/api/tasks', body: t.toJson());
    if (res is Map && res['id'] != null) {
      t.id = res['id'].toString();
      await _saveLocal();
    }
  }

  Future<void> updateTask(ProjectTask t) async {
    await _saveLocal();
    notifyListeners();
    await _apiReq('PUT', '/api/tasks/${Uri.encodeComponent(t.id)}', body: t.toJson());
  }

  Future<void> deleteTask(String id) async {
    tasks.removeWhere((t) => t.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/tasks/${Uri.encodeComponent(id)}');
  }

  Future<void> logTaskUpdate(ProjectTask t, String forId, int pct, String note) async {
    final clamped = pct.clamp(0, 100);
    final log = TaskLog(date: todayStr(), enteredById: currentUser.id, forMemberId: forId, progressPct: clamped, note: note);
    t.logs.insert(0, log);
    t.progressPct = clamped;
    if (clamped == 100) {
      t.status = 'done';
    } else if (t.status == 'todo' && clamped > 0) {
      t.status = 'doing';
    } else if (t.status == 'done') {
      t.status = 'doing';
    }
    _logAct(
      forId != currentUser.id
          ? '${currentUser.name} logged $clamped% for ${userById(forId).name} on ${t.title}'
          : '${currentUser.name} updated ${t.title} ($clamped%)',
      module: 'Projects',
      color: '#0a84ff',
    );
    await _saveLocal();
    notifyListeners();
    await _apiReq('POST', '/api/tasks/${Uri.encodeComponent(t.id)}/logs', body: log.toJson());
  }

  // ===== CRUD: Quotations, Proposals, Goals, Products, Users =====
  Future<QuotationItem> createQuote({String? leadId}) async {
    final targetLead = leadId ?? (visibleLeads.isNotEmpty ? visibleLeads.first.id : (leads.isNotEmpty ? leads.first.id : ''));
    final q = QuotationItem(
      id: uid('q'),
      quoteNumber: 'Q-${quoteSeq++}',
      leadId: targetLead,
      date: todayStr(),
      validUntil: relDate(15),
      status: 'Draft',
      items: [QuoteLineItem(description: 'Implementation & Setup', quantity: 1, rate: 0)],
      discountPct: 0,
      taxPct: 0,
      notes: defaultQuoteTerms,
    );
    quotes.add(q);
    await _saveLocal();
    notifyListeners();
    final res = await _apiReq('POST', '/api/quotations', body: {'leadId': targetLead});
    if (res is Map && res['id'] != null) {
      q.id = res['id'].toString();
      if (res['number'] != null) q.quoteNumber = res['number'].toString();
      if (res['notes'] != null && res['notes'].toString().trim().isNotEmpty) {
        q.notes = res['notes'].toString();
      }
      await _saveLocal();
      notifyListeners();
    }
    return q;
  }

  Future<void> saveQuote(QuotationItem q) async {
    await _saveLocal();
    notifyListeners();
    await _apiReq('PUT', '/api/quotations/${Uri.encodeComponent(q.id)}', body: q.toJson());
  }

  Future<void> setQuoteStatus(QuotationItem q, String status) async {
    q.status = status;
    final l = leadById(q.leadId);
    if (l != null) {
      if (status == 'Sent') {
        final i = tagIdx('quote');
        if (i >= 0 && stageById(l.stageId).kind == 'open' && stageIdx(l.stageId) < i) {
          l.stageId = stages[i].id;
        }
        l.activities.insert(0, LeadActivity(date: todayStr(), text: 'Quotation ${q.quoteNumber} shared'));
        _logAct('Quotation ${q.quoteNumber} shared with ${l.company}', module: 'Quotations', color: '#5856d6');
      } else if (status == 'Accepted') {
        final i = tagIdx('won');
        l.value = q.total.roundToDouble();
        if (i >= 0 && stageById(l.stageId).kind != 'won') l.stageId = stages[i].id;
        _logAct('${l.company} accepted ${q.quoteNumber}', module: 'Deal Closed', color: '#34c759');
      }
      await updateLead(l);
    }
    await saveQuote(q);
  }

  Future<void> deleteQuote(String id) async {
    quotes.removeWhere((q) => q.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/quotations/${Uri.encodeComponent(id)}');
  }

  Future<void> saveDepartments(List<String> next) async {
    final cleaned = next.map((e) => e.trim()).where((e) => e.isNotEmpty).toSet().toList();
    if (cleaned.isEmpty) return;
    departments = cleaned;
    await _saveLocal();
    notifyListeners();
    await saveCompanyProfile();
  }

  Future<bool> saveCompanyProfile({
    String? name,
    String? tagline,
    String? address,
    String? phone,
    String? email,
    String? website,
    String? taxId,
    String? bank,
    String? curr,
    String? quoteTerms,
  }) async {
    if (currentUser.systemRole != 'Admin') return false;
    if (name != null && name.trim().isNotEmpty) companyName = name.trim();
    if (tagline != null) companyTagline = tagline.trim();
    if (address != null) companyAddress = address.trim();
    if (phone != null) companyPhone = phone.trim();
    if (email != null) companyEmail = email.trim();
    if (website != null) companyWebsite = website.trim();
    if (taxId != null) companyTaxId = taxId.trim();
    if (bank != null) bankDetails = bank.trim();
    if (curr != null && curr.trim().isNotEmpty) currency = curr.trim();
    if (quoteTerms != null) defaultQuoteTerms = quoteTerms;

    await _saveLocal();
    notifyListeners();
    final res = await _apiReq('PUT', '/api/workspace/settings', body: {
      'companyName': companyName,
      'companyTagline': companyTagline,
      'companyAddress': companyAddress,
      'companyPhone': companyPhone,
      'companyEmail': companyEmail,
      'companyWebsite': companyWebsite,
      'companyTaxId': companyTaxId,
      'companyLogo': companyLogo,
      'bankDetails': bankDetails,
      'currencySymbol': currency,
      'defaultQuoteTerms': defaultQuoteTerms,
      'departments': departments.join(','),
    });
    return res != null;
  }

  Future<ProposalItem> createProposal({String? leadId, String? quoteId}) async {
    final p = ProposalItem(
      id: uid('r'),
      proposalNumber: 'P-${propSeq++}',
      title: 'New Proposal',
      leadId: leadId ?? (leads.isNotEmpty ? leads.first.id : ''),
      quoteId: quoteId ?? '',
      status: 'Draft',
      date: todayStr(),
      summary: '',
      scope: '',
      timeline: '',
      terms: '',
    );
    proposals.add(p);
    await _saveLocal();
    notifyListeners();
    final res = await _apiReq('POST', '/api/proposals', body: p.toJson());
    if (res is Map && res['id'] != null) {
      p.id = res['id'].toString();
      await _saveLocal();
    }
    return p;
  }

  Future<void> saveProposal(ProposalItem p) async {
    await _saveLocal();
    notifyListeners();
    await _apiReq('PUT', '/api/proposals/${Uri.encodeComponent(p.id)}', body: p.toJson());
  }

  Future<void> deleteProposal(String id) async {
    proposals.removeWhere((p) => p.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/proposals/${Uri.encodeComponent(id)}');
  }

  Future<void> saveGoal(GoalItem g, {bool isNew = false}) async {
    if (isNew) {
      goals.add(g);
      _logAct('Goal added: ${g.name}', module: 'Goals', color: '#ff2d55');
    }
    await _saveLocal();
    notifyListeners();
    if (isNew) {
      final res = await _apiReq('POST', '/api/goals', body: g.toJson());
      if (res is Map && res['id'] != null) g.id = res['id'].toString();
    } else {
      await _apiReq('PUT', '/api/goals/${Uri.encodeComponent(g.id)}', body: g.toJson());
    }
  }

  Future<void> deleteGoal(String id) async {
    goals.removeWhere((g) => g.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/goals/${Uri.encodeComponent(id)}');
  }

  Future<void> saveProduct(SoftwareProduct p, {bool isNew = false}) async {
    if (isNew) {
      products.add(p);
      _logAct('Product added: ${p.name}', module: 'Products', color: '#30b0c7');
    }
    await _saveLocal();
    notifyListeners();
    if (isNew) {
      final res = await _apiReq('POST', '/api/products', body: p.toJson());
      if (res is Map && res['id'] != null) p.id = res['id'].toString();
    } else {
      await _apiReq('PUT', '/api/products/${Uri.encodeComponent(p.id)}', body: p.toJson());
    }
  }

  Future<void> deleteProduct(String id) async {
    products.removeWhere((p) => p.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/products/${Uri.encodeComponent(id)}');
  }

  Future<String?> saveUser(TeamMember u, {bool isNew = false, String? newPassword}) async {
    final un = u.username.trim().toLowerCase();
    final em = u.email.trim().toLowerCase();
    if (u.name.trim().isEmpty || un.isEmpty) return 'Name and username are required.';
    if (isNew && (newPassword == null || newPassword.length < 4)) return 'Password must be at least 4 characters.';
    if (team.any((x) => x.id != u.id && x.username.toLowerCase() == un)) return 'Username already taken.';
    if (em.isNotEmpty && team.any((x) => x.id != u.id && x.email.toLowerCase() == em)) return 'Email already in use.';

    if (u.systemRole == 'Admin') u.moduleAccess = defaultModuleAccess('Admin');
    if (newPassword != null && newPassword.isNotEmpty) u.password = newPassword;

    if (isNew) {
      team.add(u);
      _logAct('New user added: ${u.name}', module: 'Users', color: '#007aff');
      await _saveLocal();
      notifyListeners();
      final res = await _apiReq('POST', '/api/users', body: {
        'name': u.name,
        'username': un,
        'email': em,
        'role': u.role,
        'department': u.department,
        'systemRole': u.systemRole,
        'color': u.color,
        'password': newPassword ?? 'user123',
        'moduleAccess': u.moduleAccess,
      });
      if (res is Map && res['id'] != null) {
        u.id = res['id'].toString();
        await _saveLocal();
      }
    } else {
      await _saveLocal();
      notifyListeners();
      await _apiReq('PUT', '/api/users/${Uri.encodeComponent(u.id)}', body: {
        'name': u.name,
        'username': un,
        'email': em,
        'role': u.role,
        'department': u.department,
        'systemRole': u.systemRole,
        'color': u.color,
        'isActive': u.isActive,
        if (newPassword != null && newPassword.isNotEmpty) 'newPassword': newPassword,
        'moduleAccess': u.moduleAccess,
      });
    }
    return null;
  }

  Future<String?> deleteUser(String id) async {
    final target = userById(id);
    if (target.id == currentUserId) return 'Cannot delete your own account.';
    if (target.systemRole == 'Admin' && team.where((x) => x.id != id && x.systemRole == 'Admin' && x.isActive).isEmpty) {
      return 'Keep at least one active Admin.';
    }
    team.removeWhere((x) => x.id == id);
    await _saveLocal();
    notifyListeners();
    await _apiReq('DELETE', '/api/users/${Uri.encodeComponent(id)}');
    return null;
  }

  void markAllNotifsRead() {
    for (final n in notifications) {
      n.read = true;
    }
    notifyListeners();
  }

  void clearNotifs() {
    notifications.clear();
    notifyListeners();
  }
}
