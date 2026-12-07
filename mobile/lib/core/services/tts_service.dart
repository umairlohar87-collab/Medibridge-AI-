import 'dart:convert';
import 'dart:typed_data';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter_tts/flutter_tts.dart';

import '../storage/offline_cache_service.dart';
import 'api_client.dart';

/// Plays backend-generated TTS audio (cached offline in Hive) with on-device FlutterTts fallback.
class TtsService {
  final ApiClient apiClient;
  final AudioPlayer _player = AudioPlayer();
  final FlutterTts _localTts = FlutterTts();
  bool _isPlaying = false;

  TtsService(this.apiClient);

  bool get isPlaying => _isPlaying;

  Future<void> speak(String text, String languageCode) async {
    await stop();
    _isPlaying = true;
    final cacheKey = '${languageCode}_${text.hashCode}';

    try {
      String? b64 = OfflineCacheService.getCachedAudio(cacheKey);
      if (b64 == null) {
        final res = await apiClient.synthesizeTts(text, languageCode);
        b64 = res['audio_base64'] as String?;
        if (b64 != null && b64.isNotEmpty) {
          await OfflineCacheService.cacheAudio(cacheKey, b64);
        }
      }
      if (b64 != null && b64.isNotEmpty) {
        final Uint8List bytes = base64Decode(b64);
        await _player.play(BytesSource(bytes));
        return;
      }
    } catch (_) {
      // Fall through to on-device TTS engine
    }

    final localeCode = languageCode == 'en' ? 'en-US' : 'ur-PK';
    await _localTts.setLanguage(localeCode);
    await _localTts.setSpeechRate(0.45);
    await _localTts.speak(text);
  }

  Future<void> stop() async {
    _isPlaying = false;
    try {
      await _player.stop();
      await _localTts.stop();
    } catch (_) {}
  }
}
