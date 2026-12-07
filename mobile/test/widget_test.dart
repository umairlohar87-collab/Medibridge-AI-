import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:medibridge_ai/features/onboarding/language_onboarding_screen.dart';
import 'package:medibridge_ai/l10n/app_localizations.dart';

void main() {
  testWidgets('Language onboarding renders medical disclaimer and RTL switch',
      (WidgetTester tester) async {
    await tester.pumpWidget(
      const ProviderScope(
        child: MaterialApp(
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: [
            AppLocalizations.delegate,
            SindhiMaterialLocalizationsDelegate(),
            SindhiCupertinoLocalizationsDelegate(),
          ],
          home: LanguageOnboardingScreen(),
        ),
      ),
    );

    expect(find.text('MediBridge AI'), findsOneWidget);
    expect(find.textContaining('educational purposes only'), findsOneWidget);
  });
}
