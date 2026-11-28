import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../data/models.dart';
import '../state/erp_store.dart';
import '../theme/tokens.dart';
import '../widgets/common.dart';
import 'component_gallery_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  bool _isTeacher = false;
  bool _busy = false;
  bool _otpSent = false;
  int _resendSeconds = 0;
  Timer? _timer;

  final _schoolCodeCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _teacherUserCtrl = TextEditingController();
  final _teacherPwCtrl = TextEditingController();

  String _otpValue = '';
  String? _otpHint;
  String? _schoolErr;
  String? _phoneErr;
  String? _userErr;
  String? _pwErr;
  String? _errorBanner;
  SchoolBranding? _previewBranding;
  Timer? _brandTimer;

  @override
  void initState() {
    super.initState();
    _schoolCodeCtrl.addListener(_onSchoolCodeChanged);
  }

  void _onSchoolCodeChanged() {
    _brandTimer?.cancel();
    final code = _schoolCodeCtrl.text.trim().toUpperCase();
    if (code.length < 3) {
      if (_previewBranding != null) setState(() => _previewBranding = null);
      return;
    }
    final store = context.findAncestorWidgetOfExactType<ErpScope>()?.notifier;
    if (store == null) return;
    _brandTimer = Timer(const Duration(milliseconds: 220), () async {
      if (!mounted) return;
      final b = await store.lookupPublicBranding(code);
      if (mounted && _schoolCodeCtrl.text.trim().toUpperCase() == code) {
        setState(() => _previewBranding = b);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _brandTimer?.cancel();
    _schoolCodeCtrl.dispose();
    _phoneCtrl.dispose();
    _teacherUserCtrl.dispose();
    _teacherPwCtrl.dispose();
    super.dispose();
  }

  void _startResendCountdown() {
    _timer?.cancel();
    setState(() => _resendSeconds = 30);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (_resendSeconds <= 1) {
        t.cancel();
        setState(() => _resendSeconds = 0);
      } else {
        setState(() => _resendSeconds--);
      }
    });
  }

  bool _validateFields() {
    final code = _schoolCodeCtrl.text.trim();
    String? sErr;
    String? pErr;
    String? uErr;
    String? pwErr;

    if (code.length < 2) {
      sErr = 'Enter your institution code';
    }
    if (_isTeacher) {
      if (_teacherUserCtrl.text.trim().length < 2) uErr = 'Enter your teacher username';
      if (_teacherPwCtrl.text.isEmpty) pwErr = 'Enter your password';
    } else {
      final digits = _phoneCtrl.text.replaceAll(RegExp(r'\D'), '');
      if (digits.length < 10) pErr = 'Enter a valid 10-digit mobile number';
    }

    setState(() {
      _schoolErr = sErr;
      _phoneErr = pErr;
      _userErr = uErr;
      _pwErr = pwErr;
    });
    return sErr == null && pErr == null && uErr == null && pwErr == null;
  }

  Future<void> _sendOtp({bool isResend = false}) async {
    if (_busy || (isResend && _resendSeconds > 0)) return;
    if (!_validateFields()) return;
    final store = ErpScope.of(context);
    setState(() {
      _busy = true;
      _errorBanner = null;
    });
    final res = await store.sendOtpRemote(_schoolCodeCtrl.text, _phoneCtrl.text);
    if (!mounted) return;
    if (res.error != null) {
      setState(() {
        _busy = false;
        _errorBanner = res.error;
      });
      return;
    }
    _startResendCountdown();
    setState(() {
      _busy = false;
      _otpSent = true;
      if (res.demoOtp != null) {
        _otpValue = res.demoOtp!;
        _otpHint = 'Dev OTP auto-filled (${res.demoOtp})';
      } else {
        _otpHint = 'If this number matches a student profile, an OTP was sent.';
      }
    });
  }

  Future<void> _submit() async {
    if (_busy) return;
    final store = ErpScope.of(context);
    if (_isTeacher) {
      if (!_validateFields()) return;
      setState(() {
        _busy = true;
        _errorBanner = null;
      });
      final err = await store.signInTeacherRemote(
        _schoolCodeCtrl.text,
        _teacherUserCtrl.text,
        _teacherPwCtrl.text,
      );
      if (!mounted) return;
      setState(() {
        _busy = false;
        _errorBanner = err;
      });
      return;
    }

    if (!_otpSent) {
      await _sendOtp();
      return;
    }

    final cleanOtp = _otpValue.trim();
    if (cleanOtp.length < 4) {
      setState(() => _errorBanner = 'Enter the verification OTP sent to your phone.');
      return;
    }
    setState(() {
      _busy = true;
      _errorBanner = null;
    });
    final err = await store.signInRemote(_schoolCodeCtrl.text, _phoneCtrl.text, cleanOtp);
    if (!mounted) return;
    setState(() {
      _busy = false;
      _errorBanner = err;
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return AppScaffold(
      title: 'Edunoxis',
      showBack: false,
      actions: [
        if (kDebugMode)
          IconButton(
            tooltip: 'Design System Gallery',
            icon: const Icon(Icons.palette_outlined, size: AppSizes.inlineIcon),
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => const ComponentGalleryScreen()),
            ),
          ),
        const ThemeToggleIcon(),
      ],
      body: SingleChildScrollView(
        padding: AppSpacing.screenPadding(context),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            HeroSurface(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      if (_previewBranding != null)
                        SchoolBrandAvatar(
                          branding: _previewBranding,
                          size: AppSizes.tileIconBox,
                          inverted: true,
                        )
                      else
                        Container(
                          width: AppSizes.tileIconBox,
                          height: AppSizes.tileIconBox,
                          decoration: BoxDecoration(
                            color: p.onBrand.withValues(alpha: 0.16),
                            borderRadius: AppRadius.input,
                          ),
                          child: const Icon(Icons.school_rounded),
                        ),
                      const SizedBox(width: AppSpacing.md),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _previewBranding != null
                                  ? '${_previewBranding!.shortName} · POWERED BY EDUNOXIS'
                                  : 'EDUNOXIS CAMPUS',
                              style: context.text.labelSmall?.copyWith(color: p.heroMuted),
                            ),
                            Text(
                              _previewBranding != null
                                  ? 'Sign in to ${_previewBranding!.displayName}'
                                  : 'Welcome back',
                              style: context.text.titleMedium?.copyWith(color: p.heroText),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: AppSpacing.md),
                  Text(
                    _previewBranding?.tagline?.isNotEmpty == true
                        ? _previewBranding!.tagline!
                        : 'Sign in to view daily attendance, timetable, homework, and campus updates.',
                    style: context.text.bodyMedium?.copyWith(color: p.heroMuted),
                  ),
                ],
              ),
            ),
            const SizedBox(height: AppSpacing.xl),
            SegmentedButton<bool>(
              segments: const [
                ButtonSegment(
                  value: false,
                  label: Text('Parent / Student'),
                  icon: Icon(Icons.family_restroom_rounded, size: AppSizes.inlineIcon),
                ),
                ButtonSegment(
                  value: true,
                  label: Text('Teacher'),
                  icon: Icon(Icons.badge_rounded, size: AppSizes.inlineIcon),
                ),
              ],
              selected: {_isTeacher},
              onSelectionChanged: (s) {
                setState(() {
                  _isTeacher = s.first;
                  _otpSent = false;
                  _otpValue = '';
                  _otpHint = null;
                  _errorBanner = null;
                  _schoolErr = null;
                  _phoneErr = null;
                  _userErr = null;
                  _pwErr = null;
                });
              },
            ),
            const SizedBox(height: AppSpacing.lg),
            AppCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AppTextField(
                    controller: _schoolCodeCtrl,
                    label: 'School Code',
                    hint: 'e.g. SVM-1001',
                    prefixIcon: Icons.apartment_rounded,
                    errorText: _schoolErr,
                    textCapitalization: TextCapitalization.characters,
                    textInputAction: TextInputAction.next,
                    enabled: !_busy && (_isTeacher || !_otpSent),
                  ),
                  const SizedBox(height: AppSpacing.md),
                  if (!_isTeacher) ...[
                    AppTextField(
                      controller: _phoneCtrl,
                      label: 'Registered Guardian Mobile',
                      hint: '10-digit mobile number',
                      prefixIcon: Icons.phone_android_rounded,
                      errorText: _phoneErr,
                      keyboardType: TextInputType.phone,
                      textInputAction: _otpSent ? TextInputAction.next : TextInputAction.done,
                      enabled: !_busy && !_otpSent,
                      onSubmitted: (_) => _submit(),
                    ),
                    if (_otpSent) ...[
                      const SizedBox(height: AppSpacing.lg),
                      Text('Verification Code', style: context.text.titleSmall),
                      const SizedBox(height: AppSpacing.xs),
                      if (_otpHint != null)
                        Text(_otpHint!, style: context.text.bodySmall),
                      const SizedBox(height: AppSpacing.sm),
                      OtpInput(
                        value: _otpValue,
                        onChanged: (v) => setState(() => _otpValue = v),
                        onCompleted: _submit,
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          TextButton(
                            onPressed: _busy
                                ? null
                                : () {
                                    _timer?.cancel();
                                    setState(() {
                                      _otpSent = false;
                                      _otpValue = '';
                                      _otpHint = null;
                                      _resendSeconds = 0;
                                      _errorBanner = null;
                                    });
                                  },
                            child: const Text('Change number'),
                          ),
                          TextButton(
                            onPressed: _busy || _resendSeconds > 0 ? null : () => _sendOtp(isResend: true),
                            child: Text(
                              _resendSeconds > 0 ? 'Resend in ${_resendSeconds}s' : 'Resend OTP',
                            ),
                          ),
                        ],
                      ),
                    ],
                  ] else ...[
                    AppTextField(
                      controller: _teacherUserCtrl,
                      label: 'Teacher Username',
                      hint: 'e.g. t.rekha',
                      prefixIcon: Icons.person_outline_rounded,
                      errorText: _userErr,
                      textInputAction: TextInputAction.next,
                      enabled: !_busy,
                    ),
                    const SizedBox(height: AppSpacing.md),
                    AppTextField(
                      controller: _teacherPwCtrl,
                      label: 'Password',
                      prefixIcon: Icons.lock_outline_rounded,
                      errorText: _pwErr,
                      obscureText: true,
                      textInputAction: TextInputAction.done,
                      enabled: !_busy,
                      onSubmitted: (_) => _submit(),
                    ),
                  ],
                  if (_errorBanner != null) ...[
                    const SizedBox(height: AppSpacing.md),
                    Container(
                      padding: const EdgeInsets.all(AppSpacing.md),
                      decoration: BoxDecoration(
                        color: p.dangerBg,
                        borderRadius: AppRadius.input,
                        border: Border.all(color: p.dangerBorder, width: AppSizes.borderThin),
                      ),
                      child: Row(
                        children: [
                          Icon(Icons.error_outline_rounded, color: p.danger, size: AppSizes.inlineIcon),
                          const SizedBox(width: AppSpacing.sm),
                          Expanded(
                            child: Text(
                              _errorBanner!,
                              style: context.text.bodySmall?.copyWith(color: p.danger),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: AppSpacing.lg),
                  PrimaryButton(
                    label: _isTeacher
                        ? 'Sign In as Teacher'
                        : (_otpSent ? 'Verify & Sign In' : 'Send OTP'),
                    loading: _busy,
                    onPressed: _submit,
                  ),
                ],
              ),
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

    if (p1.isEmpty) {
      setState(() => _error = 'Enter your current or temporary password.');
      return;
    }
    if (p2.length < 10 || !RegExp(r'[a-z]').hasMatch(p2) || !RegExp(r'[A-Z]').hasMatch(p2) || !RegExp(r'[0-9]').hasMatch(p2)) {
      setState(() => _error = 'Password must be 10+ chars with uppercase, lowercase, and a number.');
      return;
    }
    if (p2 != p3) {
      setState(() => _error = 'Confirmation password does not match.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    final store = ErpScope.of(context);
    final err = await store.completeForcedPasswordChange(p1, p2);
    if (!mounted) return;
    setState(() {
      _busy = false;
      _error = err;
    });
  }

  @override
  Widget build(BuildContext context) {
    final store = ErpScope.of(context);
    final p = context.palette;
    final pw = _newCtrl.text;

    return AppScaffold(
      title: 'Set New Password',
      subtitle: 'Required before entering portal',
      showBack: false,
      actions: [
        IconButton(
          tooltip: 'Sign Out',
          icon: const Icon(Icons.logout_rounded, size: AppSizes.inlineIcon),
          onPressed: () async {
            final ok = await showConfirmDialog(
              context: context,
              title: 'Sign out?',
              message: 'You will need to sign in again with your temporary password.',
              confirmLabel: 'Sign Out',
            );
            if (ok) store.signOut();
          },
        ),
      ],
      body: SingleChildScrollView(
        padding: AppSpacing.screenPadding(context),
        child: AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Secure your account', style: context.text.titleMedium),
              const SizedBox(height: AppSpacing.xs),
              Text(
                'Choose a personal password you have not used before.',
                style: context.text.bodySmall,
              ),
              const SizedBox(height: AppSpacing.lg),
              AppTextField(
                controller: _currCtrl,
                label: 'Current / Temporary Password',
                obscureText: true,
                prefixIcon: Icons.key_rounded,
                textInputAction: TextInputAction.next,
              ),
              const SizedBox(height: AppSpacing.md),
              AppTextField(
                controller: _newCtrl,
                label: 'New Password',
                obscureText: true,
                prefixIcon: Icons.lock_outline_rounded,
                textInputAction: TextInputAction.next,
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: AppSpacing.md),
              AppTextField(
                controller: _confirmCtrl,
                label: 'Confirm New Password',
                obscureText: true,
                prefixIcon: Icons.lock_reset_rounded,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _save(),
              ),
              const SizedBox(height: AppSpacing.md),
              _RuleCheck(met: pw.length >= 10, label: 'At least 10 characters'),
              _RuleCheck(met: RegExp(r'[A-Z]').hasMatch(pw) && RegExp(r'[a-z]').hasMatch(pw), label: 'Uppercase & lowercase letters'),
              _RuleCheck(met: RegExp(r'[0-9]').hasMatch(pw), label: 'At least one number'),
              if (_error != null) ...[
                const SizedBox(height: AppSpacing.md),
                Text(_error!, style: context.text.bodySmall?.copyWith(color: p.danger)),
              ],
              const SizedBox(height: AppSpacing.lg),
              PrimaryButton(
                label: 'Update Password & Continue',
                loading: _busy,
                onPressed: _save,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RuleCheck extends StatelessWidget {
  final bool met;
  final String label;

  const _RuleCheck({required this.met, required this.label});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final color = met ? p.success : p.textSecondary;
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.xs),
      child: Row(
        children: [
          Icon(
            met ? Icons.check_circle_rounded : Icons.radio_button_unchecked_rounded,
            size: AppSizes.chipIcon,
            color: color,
          ),
          const SizedBox(width: AppSpacing.sm),
          Expanded(child: Text(label, style: context.text.bodySmall?.copyWith(color: color))),
        ],
      ),
    );
  }
}
