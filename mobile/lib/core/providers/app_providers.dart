import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../services/api_client.dart';
import '../services/tts_service.dart';
import '../storage/offline_cache_service.dart';

class LocaleNotifier extends StateNotifier<Locale> {
  final ApiClient apiClient;

  LocaleNotifier(this.apiClient)
      : super(Locale(OfflineCacheService.getLanguage()));

  Future<void> setLanguage(String code) async {
    if (!['en', 'ur', 'sd'].contains(code)) return;
    state = Locale(code);
    await OfflineCacheService.setLanguage(code);
    await apiClient.updateLanguagePreference(code);
  }
}

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());

final ttsServiceProvider = Provider<TtsService>(
  (ref) => TtsService(ref.watch(apiClientProvider)),
);

final localeProvider = StateNotifierProvider<LocaleNotifier, Locale>(
  (ref) => LocaleNotifier(ref.watch(apiClientProvider)),
);
