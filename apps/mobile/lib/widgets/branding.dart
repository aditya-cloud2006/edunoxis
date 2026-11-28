import 'dart:async';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import '../data/models.dart';
import '../theme/tokens.dart';
import 'surfaces.dart';

/// Cached network logo avatar that renders verified PNG/JPG/WebP logos with instant initials fallback.
class SchoolBrandAvatar extends StatefulWidget {
  final SchoolBranding? branding;
  final double size;
  final bool inverted;

  const SchoolBrandAvatar({
    super.key,
    required this.branding,
    this.size = AppSizes.avatarMd,
    this.inverted = false,
  });

  static final Map<String, Uint8List> _memCache = {};

  @override
  State<SchoolBrandAvatar> createState() => _SchoolBrandAvatarState();
}

class _SchoolBrandAvatarState extends State<SchoolBrandAvatar> {
  Uint8List? _bytes;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _loadLogo();
  }

  @override
  void didUpdateWidget(covariant SchoolBrandAvatar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.branding?.logoUrl != widget.branding?.logoUrl) {
      _loadLogo();
    }
  }

  Future<void> _loadLogo() async {
    final url = widget.branding?.logoUrl;
    if (url == null || url.isEmpty || !url.startsWith('https://') || url.toLowerCase().contains('.svg')) {
      setState(() {
        _bytes = null;
        _failed = false;
      });
      return;
    }
    final cached = SchoolBrandAvatar._memCache[url];
    if (cached != null) {
      setState(() {
        _bytes = cached;
        _failed = false;
      });
      return;
    }
    setState(() {
      _bytes = null;
      _failed = false;
    });
    try {
      final res = await http.get(Uri.parse(url)).timeout(const Duration(seconds: 6));
      if (!mounted) return;
      if (res.statusCode == 200 && res.bodyBytes.isNotEmpty) {
        SchoolBrandAvatar._memCache[url] = res.bodyBytes;
        setState(() {
          _bytes = res.bodyBytes;
          _failed = false;
        });
      } else {
        setState(() => _failed = true);
      }
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final b = widget.branding;
    final radius = BorderRadius.circular((widget.size * 0.25).clamp(8, 18).toDouble());

    if (_bytes != null && !_failed) {
      return Container(
        width: widget.size,
        height: widget.size,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: radius,
          border: Border.all(color: p.border, width: AppSizes.borderThin),
        ),
        clipBehavior: Clip.antiAlias,
        child: Image.memory(
          _bytes!,
          fit: BoxFit.contain,
          semanticLabel: '${b?.displayName ?? 'Institution'} logo',
          errorBuilder: (_, _, _) => _buildInitials(context, p, radius),
        ),
      );
    }

    return _buildInitials(context, p, radius);
  }

  Widget _buildInitials(BuildContext context, AppPalette p, BorderRadius radius) {
    final initials = widget.branding?.initials ?? 'ED';
    return Container(
      width: widget.size,
      height: widget.size,
      decoration: BoxDecoration(
        color: widget.inverted ? p.onBrand.withValues(alpha: 0.18) : p.brand,
        borderRadius: radius,
      ),
      alignment: Alignment.center,
      child: Text(
        initials,
        style: TextStyle(
          color: p.onBrand,
          fontWeight: FontWeight.w700,
          fontSize: (widget.size * 0.34).clamp(11, 24).toDouble(),
          letterSpacing: 0.4,
        ),
      ),
    );
  }
}

class PoweredByEdunoxis extends StatelessWidget {
  final TextAlign textAlign;

  const PoweredByEdunoxis({super.key, this.textAlign = TextAlign.center});

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Text(
      'Powered by Edunoxis',
      textAlign: textAlign,
      style: context.text.labelSmall?.copyWith(
        color: p.textSecondary,
        letterSpacing: 0.4,
      ),
    );
  }
}

/// Short ~1.4s branded welcome splash shown once right after login, skippable anytime.
class BrandedSplashScreen extends StatefulWidget {
  final SchoolBranding branding;
  final VoidCallback onContinue;

  const BrandedSplashScreen({
    super.key,
    required this.branding,
    required this.onContinue,
  });

  @override
  State<BrandedSplashScreen> createState() => _BrandedSplashScreenState();
}

class _BrandedSplashScreenState extends State<BrandedSplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )
      ..addStatusListener((status) {
        if (status == AnimationStatus.completed && mounted) {
          widget.onContinue();
        }
      })
      ..forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final b = widget.branding;

    return Scaffold(
      backgroundColor: p.background,
      body: SafeArea(
        child: Padding(
          padding: AppSpacing.screenPadding(context),
          child: Column(
            children: [
              const Spacer(),
              Center(
                child: AppCard(
                  padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl, vertical: AppSpacing.xxxl),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      SchoolBrandAvatar(branding: b, size: AppSizes.avatarLg),
                      const SizedBox(height: AppSpacing.lg),
                      Text(
                        b.displayName,
                        style: context.text.headlineSmall,
                        textAlign: TextAlign.center,
                      ),
                      if (b.tagline != null && b.tagline!.isNotEmpty) ...[
                        const SizedBox(height: AppSpacing.xs),
                        Text(
                          b.tagline!,
                          style: context.text.bodySmall,
                          textAlign: TextAlign.center,
                        ),
                      ],
                      const SizedBox(height: AppSpacing.xl),
                      TextButton(
                        onPressed: widget.onContinue,
                        child: const Text('Continue →'),
                      ),
                    ],
                  ),
                ),
              ),
              const Spacer(),
              const PoweredByEdunoxis(),
              const SizedBox(height: AppSpacing.sm),
            ],
          ),
        ),
      ),
    );
  }
}
