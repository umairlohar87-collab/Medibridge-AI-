import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/providers/app_providers.dart';

class LanguageSwitcherPill extends ConsumerWidget {
  const LanguageSwitcherPill({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final current = ref.watch(localeProvider).languageCode;
    return PopupMenuButton<String>(
      onSelected: (code) => ref.read(localeProvider.notifier).setLanguage(code),
      itemBuilder: (context) => const [
        PopupMenuItem(value: 'en', child: Text('English (EN)')),
        PopupMenuItem(value: 'ur', child: Text('اردو (Urdu)')),
        PopupMenuItem(value: 'sd', child: Text('سنڌي (Sindhi)')),
      ],
      child: Container(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: const Color(0xFFE8F6F4),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: const Color(0xFF0B7A75).withOpacity(0.3)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.translate, size: 16, color: Color(0xFF0B7A75)),
            const SizedBox(width: 6),
            Text(
              current == 'ur'
                  ? 'اردو'
                  : current == 'sd'
                      ? 'سنڌي'
                      : 'EN',
              style: const TextStyle(
                fontWeight: FontWeight.bold,
                color: Color(0xFF0B7A75),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
