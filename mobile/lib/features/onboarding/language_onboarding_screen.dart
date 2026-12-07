import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/app_providers.dart';
import '../../core/storage/offline_cache_service.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/disclaimer_banner.dart';
import '../home/home_dashboard_screen.dart';

class LanguageOnboardingScreen extends ConsumerWidget {
  const LanguageOnboardingScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final loc = AppLocalizations.of(context);
    final currentLang = ref.watch(localeProvider).languageCode;

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsetsDirectional.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsetsDirectional.all(22),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [AppTheme.primaryTeal, AppTheme.primaryDark],
                    begin: AlignmentDirectional.topStart,
                    end: AlignmentDirectional.bottomEnd,
                  ),
                  borderRadius: BorderRadius.circular(24),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(Icons.medical_services_rounded,
                        color: Colors.white, size: 42),
                    const SizedBox(height: 12),
                    Text(
                      loc.appTitle,
                      style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                          ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      loc.tagline,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: Colors.white.withOpacity(0.92),
                          ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              Text(
                loc.chooseLanguage,
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
              ),
              const SizedBox(height: 6),
              Text(
                loc.languageSubtitle,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Colors.black54,
                    ),
              ),
              const SizedBox(height: 18),
              _LanguageOptionCard(
                code: 'en',
                title: 'English',
                subtitle: 'Left-to-Right • Simple 5th-grade health guide',
                selected: currentLang == 'en',
                onTap: () => ref.read(localeProvider.notifier).setLanguage('en'),
              ),
              const SizedBox(height: 12),
              _LanguageOptionCard(
                code: 'ur',
                title: 'اردو (Urdu)',
                subtitle: 'دائیں سے بائیں • آسان اردو وضاحت اور آواز',
                selected: currentLang == 'ur',
                onTap: () => ref.read(localeProvider.notifier).setLanguage('ur'),
              ),
              const SizedBox(height: 12),
              _LanguageOptionCard(
                code: 'sd',
                title: 'سنڌي (Sindhi)',
                subtitle: 'ساڄي کان کاٻي • آسان سنڌي سمجهاڻي ۽ آواز',
                selected: currentLang == 'sd',
                onTap: () => ref.read(localeProvider.notifier).setLanguage('sd'),
              ),
              const SizedBox(height: 22),
              const DisclaimerBanner(),
              const SizedBox(height: 22),
              ElevatedButton.icon(
                onPressed: () async {
                  await OfflineCacheService.setOnboardingComplete(true);
                  await ref
                      .read(apiClientProvider)
                      .ensureGuestSession(currentLang);
                  if (context.mounted) {
                    Navigator.of(context).pushReplacement(
                      MaterialPageRoute(
                        builder: (_) => const HomeDashboardScreen(),
                      ),
                    );
                  }
                },
                icon: const Icon(Icons.arrow_forward_rounded),
                label: Text(
                  loc.continueBtn,
                  style: const TextStyle(
                      fontSize: 16, fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LanguageOptionCard extends StatelessWidget {
  final String code;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  const _LanguageOptionCard({
    required this.code,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsetsDirectional.all(16),
        decoration: BoxDecoration(
          color: selected ? AppTheme.softMint : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: selected ? AppTheme.primaryTeal : Colors.black12,
            width: selected ? 2 : 1,
          ),
        ),
        child: Row(
          children: [
            CircleAvatar(
              backgroundColor:
                  selected ? AppTheme.primaryTeal : Colors.grey.shade200,
              foregroundColor: selected ? Colors.white : Colors.black87,
              child: Text(code.toUpperCase(),
                  style: const TextStyle(fontWeight: FontWeight.bold)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title,
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 2),
                  Text(subtitle,
                      style: Theme.of(context)
                          .textTheme
                          .bodySmall
                          ?.copyWith(color: Colors.black54)),
                ],
              ),
            ),
            Icon(
              selected ? Icons.check_circle : Icons.radio_button_unchecked,
              color: selected ? AppTheme.primaryTeal : Colors.black26,
            ),
          ],
        ),
      ),
    );
  }
}
