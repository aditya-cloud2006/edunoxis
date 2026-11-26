import 'package:flutter/material.dart';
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
  final _schoolCodeCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _teacherUserCtrl = TextEditingController();
  final _teacherPwCtrl = TextEditingController();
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
            ? 'OTP dispatched (dev code: ${res.demoOtp})'
            : 'If your mobile matches a record, an OTP was sent.';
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

  @override
  Widget build(BuildContext context) {
    final c = ErpColors.of(context);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Edunoxis Mobile'),
        actions: const [ThemeToggleIcon()],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            HeroBanner(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text('EDUNOXIS CAMPUS', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Colors.white70)),
                  SizedBox(height: 4),
                  Text('Student, Parent & Teacher Portal', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: Colors.white)),
                ],
              ),
            ),
            const SizedBox(height: 16),
            SegmentedButton<bool>(
              segments: const [
                ButtonSegment(value: false, label: Text('Parent / Student'), icon: Icon(Icons.school_outlined)),
                ButtonSegment(value: true, label: Text('Teacher'), icon: Icon(Icons.person_outline)),
              ],
              selected: {_isTeacher},
              onSelectionChanged: (s) {
                setState(() {
                  _isTeacher = s.first;
                  _error = null;
                  _otpSent = false;
                });
              },
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _schoolCodeCtrl,
              textCapitalization: TextCapitalization.characters,
              decoration: const InputDecoration(labelText: 'School Code', hintText: 'e.g. SVM-1001'),
            ),
            const SizedBox(height: 12),
            if (!_isTeacher) ...[
              TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Registered Guardian Mobile', hintText: '10-digit number'),
              ),
              if (_otpSent) ...[
                const SizedBox(height: 12),
                TextField(
                  controller: _otpCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'OTP Code'),
                ),
              ],
              if (_otpHint != null) ...[
                const SizedBox(height: 8),
                Text(_otpHint!, style: TextStyle(color: c.muted, fontSize: 12)),
              ],
            ] else ...[
              TextField(
                controller: _teacherUserCtrl,
                decoration: const InputDecoration(labelText: 'Teacher Username', hintText: 'e.g. t.rekha'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _teacherPwCtrl,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Password'),
              ),
            ],
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: TextStyle(color: c.red, fontWeight: FontWeight.w600)),
            ],
            const SizedBox(height: 18),
            FilledButton(
              onPressed: _busy ? null : _submit,
              child: Text(
                _busy
                    ? 'Please wait…'
                    : _isTeacher
                        ? 'Sign In as Teacher'
                        : (_otpSent ? 'Verify & Sign In' : 'Send OTP'),
              ),
            ),
            if (!_isTeacher && _otpSent)
              TextButton(
                onPressed: _busy ? null : () => setState(() { _otpSent = false; _otpCtrl.clear(); }),
                child: const Text('Change Number / School Code'),
              ),
          ],
        ),
      ),
    );
  }
}

class ForcePasswordChangeScreen extends StatefulWidget {
  const ForcePasswordChangeScreen({super.key});

  @override
  State<ForcePasswordChangeScreen> createState() => _ForcePasswordChangeScreenState();
}

class _ForcePasswordChangeScreenState extends State<ForcePasswordChangeScreen> {
  final _currCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _currCtrl.dispose();
    _newCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final p1 = _currCtrl.text;
    final p2 = _newCtrl.text;
    final p3 = _confirmCtrl.text;
    if (p2.length < 10 || !RegExp(r'[a-z]').hasMatch(p2) || !RegExp(r'[A-Z]').hasMatch(p2) || !RegExp(r'[0-9]').hasMatch(p2)) {
      setState(() => _error = 'New password must be 10+ chars with upper, lower, and number.');
      return;
    }
    if (p2 != p3) {
      setState(() => _error = 'New password confirmation does not match.');
      return;
    }
    setState(() { _busy = true; _error = null; });
    final store = ErpScope.of(context);
    final err = await store.completeForcedPasswordChange(p1, p2);
    if (!mounted) return;
    setState(() { _busy = false; _error = err; });
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final c = ErpColors.of(context);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Set New Password'),
        actions: [IconButton(icon: const Icon(Icons.logout), onPressed: store.signOut)],
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const Text('Password change is required on first login.', style: TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 16),
          TextField(controller: _currCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Temporary / Current Password')),
          const SizedBox(height: 12),
          TextField(controller: _newCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'New Password (10+ chars, upper/lower/digit)')),
          const SizedBox(height: 12),
          TextField(controller: _confirmCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Confirm New Password')),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: TextStyle(color: c.red, fontWeight: FontWeight.w600)),
          ],
          const SizedBox(height: 18),
          FilledButton(onPressed: _busy ? null : _save, child: Text(_busy ? 'Updating…' : 'Update Password')),
        ],
      ),
    );
  }
}
