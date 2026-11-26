import 'package:flutter/material.dart';
import '../data/seed_data.dart';
import '../state/erp_store.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  bool _isTeacher = false;
  bool _busy = false;
  final _schoolCodeCtrl = TextEditingController(text: 'SVM-01');
  final _phoneCtrl = TextEditingController(text: seedStudents.first.phone);
  final _otpCtrl = TextEditingController(text: '1234');
  final _teacherUserCtrl = TextEditingController(text: seedTeachers[1].username);
  final _teacherPwCtrl = TextEditingController(text: seedTeachers[1].password);
  bool _otpSent = false;
  String? _otpHint;
  String? _error;

  @override
  void dispose() {
    _schoolCodeCtrl.dispose();
    _phoneCtrl.dispose();
    _otpCtrl.dispose();
    _teacherUserCtrl.dispose();
    _teacherPwCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    final store = ErpScope.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });

    if (_isTeacher) {
      final err = await store.signInTeacherRemote(
        _schoolCodeCtrl.text,
        _teacherUserCtrl.text,
        _teacherPwCtrl.text,
      );
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = err;
      });
      return;
    }

    if (!_otpSent) {
      final res = await store.sendOtpRemote(_schoolCodeCtrl.text, _phoneCtrl.text);
      if (!mounted) return;
      if (res.error != null) {
        setState(() {
          _busy = false;
          _error = res.error;
        });
        return;
      }
      if (res.demoOtp != null) {
        _otpCtrl.text = res.demoOtp!;
      }
      setState(() {
        _busy = false;
        _otpSent = true;
        _otpHint = res.demoOtp != null
            ? 'OTP dispatched (demo code: ${res.demoOtp})'
            : 'OTP sent to ${_phoneCtrl.text.trim()}';
      });
      return;
    }

    final err = await store.signInRemote(_schoolCodeCtrl.text, _phoneCtrl.text, _otpCtrl.text);
    if (!mounted) return;
    setState(() {
      _busy = false;
      _error = err;
    });
  }

  Future<void> _handleGoogleTap() async {
    final store = ErpScope.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    final cfg = await store.fetchAuthConfig();
    if (!mounted) return;
    setState(() => _busy = false);

    final googleEnabled = cfg?['googleEnabled'] == true;
    showDialog<void>(
      context: context,
      builder: (ctx) {
        final tokenCtrl = TextEditingController();
        return AlertDialog(
          title: const Text('Google Sign-In'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                googleEnabled
                    ? 'Backend Google OAuth is enabled. Paste a verified Google ID token to authenticate directly, or pair your Android SHA-1 in Google Cloud Console for native One-Tap.'
                    : 'Configure GOOGLE_CLIENT_ID in backend apps/api/.env and link your Android SHA-1 in Google Cloud Console to enable native Google One-Tap.',
                style: const TextStyle(fontSize: 13),
              ),
              if (googleEnabled) ...[
                const SizedBox(height: 12),
                TextField(
                  controller: tokenCtrl,
                  decoration: const InputDecoration(labelText: 'Google ID Token'),
                ),
              ],
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
            if (googleEnabled)
              FilledButton(
                onPressed: () async {
                  final tok = tokenCtrl.text.trim();
                  Navigator.pop(ctx);
                  if (tok.isEmpty) return;
                  final err = await store.signInWithGoogleTokenRemote(tok, schoolCodeInput: _schoolCodeCtrl.text);
                  if (mounted && err != null) setState(() => _error = err);
                },
                child: const Text('Verify Token'),
              ),
          ],
        );
      },
    );
  }

  void _openServerDialog() {
    final store = ErpScope.of(context);
    final ctrl = TextEditingController(text: store.apiBaseUrl);
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Backend Server URL'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Use http://10.0.2.2:4000/api/v1 for Android Emulator, or your PC LAN IP (http://192.168.x.x:4000/api/v1) on a physical phone.',
              style: TextStyle(fontSize: 12.5),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: ctrl,
              decoration: const InputDecoration(labelText: 'API Base URL'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              store.setApiBaseUrl(ctrl.text);
              Navigator.pop(ctx);
              showToast(context, 'Server URL updated');
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      IconButton(
                        tooltip: 'Configure Backend Server URL',
                        icon: const Icon(Icons.dns_outlined),
                        onPressed: _openServerDialog,
                      ),
                      const ThemeToggleIcon(),
                    ],
                  ),
                  const SizedBox(height: 4),
                  HeroBanner(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('EDUNOXIS', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, letterSpacing: 1.4, color: Colors.white70)),
                        const SizedBox(height: 2),
                        Text(schoolName, style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 4),
                        Text(
                          _isTeacher ? 'Faculty & Teacher Portal' : 'Student & Parent Portal',
                          style: const TextStyle(fontSize: 13, color: Colors.white70),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  SegmentedButton<bool>(
                    segments: const [
                      ButtonSegment<bool>(value: false, label: Text('Student / Parent')),
                      ButtonSegment<bool>(value: true, label: Text('Teacher')),
                    ],
                    selected: {_isTeacher},
                    onSelectionChanged: (sel) {
                      setState(() {
                        _isTeacher = sel.first;
                        _error = null;
                      });
                    },
                  ),
                  const SizedBox(height: 14),
                  TextField(
                    controller: _schoolCodeCtrl,
                    textCapitalization: TextCapitalization.characters,
                    decoration: const InputDecoration(labelText: 'School Code (e.g. SVM-01)'),
                    onChanged: (_) => setState(() => _error = null),
                  ),
                  const SizedBox(height: 14),
                  if (!_isTeacher) ...[
                    Text('Quick Demo Profile:', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 8),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: seedStudents.map((s) {
                          final selected = _phoneCtrl.text.trim() == s.phone;
                          return Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: ChoiceChip(
                              label: Text('${s.name} (${s.cls})'),
                              selected: selected,
                              selectedColor: c.red,
                              labelStyle: TextStyle(
                                color: selected ? c.onRed : c.text,
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                              backgroundColor: c.panel2,
                              side: BorderSide(color: selected ? c.red : c.border),
                              onSelected: (_) {
                                setState(() {
                                  _phoneCtrl.text = s.phone;
                                  _error = null;
                                });
                              },
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: const InputDecoration(labelText: 'Registered Mobile Number'),
                      onChanged: (_) => setState(() => _error = null),
                    ),
                    if (_otpSent) ...[
                      const SizedBox(height: 12),
                      TextField(
                        controller: _otpCtrl,
                        keyboardType: TextInputType.number,
                        decoration: InputDecoration(
                          labelText: 'Verification OTP (Demo: 1234)',
                          helperText: _otpHint,
                        ),
                        onChanged: (_) => setState(() => _error = null),
                      ),
                    ],
                  ] else ...[
                    Text('Quick Demo Teacher:', style: TextStyle(color: c.muted, fontSize: 12)),
                    const SizedBox(height: 8),
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: seedTeachers.map((t) {
                          final selected = _teacherUserCtrl.text.trim() == t.username;
                          return Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: ChoiceChip(
                              label: Text('${t.name} (${t.subject})'),
                              selected: selected,
                              selectedColor: c.red,
                              labelStyle: TextStyle(
                                color: selected ? c.onRed : c.text,
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                              ),
                              backgroundColor: c.panel2,
                              side: BorderSide(color: selected ? c.red : c.border),
                              onSelected: (_) {
                                setState(() {
                                  _teacherUserCtrl.text = t.username;
                                  _teacherPwCtrl.text = t.password;
                                  _error = null;
                                });
                              },
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _teacherUserCtrl,
                      decoration: const InputDecoration(labelText: 'Teacher Login ID'),
                      onChanged: (_) => setState(() => _error = null),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _teacherPwCtrl,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Password'),
                      onChanged: (_) => setState(() => _error = null),
                    ),
                  ],
                  if (_error != null) ...[
                    const SizedBox(height: 10),
                    Text(_error!, style: TextStyle(color: c.red, fontSize: 12, fontWeight: FontWeight.w600)),
                  ],
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: _busy ? null : _submit,
                    child: Text(_busy
                        ? 'Signing in...'
                        : (_isTeacher ? 'Sign In as Teacher' : (_otpSent ? 'Sign In' : 'Send OTP'))),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _handleGoogleTap,
                    icon: const Icon(Icons.g_mobiledata_rounded, size: 24),
                    label: const Text('Continue with Google'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
