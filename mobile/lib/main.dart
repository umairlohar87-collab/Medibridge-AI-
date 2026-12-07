import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/providers/app_providers.dart';
import 'core/services/notification_service.dart';
import 'core/storage/offline_cache_service.dart';
import 'core/theme/app_theme.dart';
import 'features/home/home_dashboard_screen.dart';
import 'features/onboarding/language_onboarding_screen.dart';
import 'l10n/app_localizations.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await OfflineCacheService.init();
  await NotificationService.init();

  runApp(const ProviderScope(child: MediBridgeApp()));
}

class MediBridgeApp extends ConsumerWidget {
  const MediBridgeApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = ref.watch(localeProvider);
    final isRtl = locale.languageCode == 'ur' || locale.languageCode == 'sd';
    final onboardingDone = OfflineCacheService.isOnboardingComplete();

    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'MediBridge AI',
      locale: locale,
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        SindhiMaterialLocalizationsDelegate(),
        SindhiCupertinoLocalizationsDelegate(),
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: AppTheme.buildTheme(locale.languageCode),
      builder: (context, child) {
        return Directionality(
          textDirection: isRtl ? TextDirection.rtl : TextDirection.ltr,
          child: child ?? const SizedBox.shrink(),
        );
      },
      home: onboardingDone
          ? const HomeDashboardScreen()
          : const LanguageOnboardingScreen(),
    );
  }
}
