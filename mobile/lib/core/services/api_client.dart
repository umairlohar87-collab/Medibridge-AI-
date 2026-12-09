import 'package:dio/dio.dart';

import '../constants/app_constants.dart';
import '../storage/offline_cache_service.dart';

class ApiClient {
  final Dio _dio;
  String? _authToken;

  ApiClient({String? baseUrl})
      : _dio = Dio(
          BaseOptions(
            baseUrl: baseUrl ?? AppConstants.apiBaseUrl,
            connectTimeout: const Duration(seconds: 8),
            receiveTimeout: const Duration(seconds: 20),
          ),
        );

  void setToken(String? token) {
    _authToken = token;
    if (token != null && token.isNotEmpty) {
      _dio.options.headers['Authorization'] = 'Bearer $token';
    } else {
      _dio.options.headers.remove('Authorization');
    }
  }

  Future<String?> ensureGuestSession(String preferredLanguage) async {
    if (_authToken != null && _authToken!.isNotEmpty) return _authToken;
    try {
      final resp = await _dio.post('/auth/guest', data: {
        'device_id': OfflineCacheService.getOrCreateDeviceId(),
        'preferred_language': preferredLanguage,
      });
      final token = resp.data['access_token'] as String?;
      setToken(token);
      return token;
    } catch (_) {
      return null;
    }
  }

  Future<void> updateLanguagePreference(String lang) async {
    if (_authToken == null) return;
    try {
      await _dio.patch('/auth/me', data: {'preferred_language': lang});
    } catch (_) {}
  }

  Future<List<Map<String, dynamic>>> searchMedicines(
      String query, String lang) async {
    try {
      final resp = await _dio.get('/medicines/search', queryParameters: {
        'q': query,
        'lang': lang,
      });
      final list = (resp.data['results'] as List).cast<Map<String, dynamic>>();
      return list;
    } catch (_) {
      return OfflineCacheService.searchOfflineCatalog(query, lang);
    }
  }

  Future<Map<String, dynamic>> scanMedicine({
    String? filePath,
    String? ocrText,
    required String language,
  }) async {
    await ensureGuestSession(language);
    final formMap = <String, dynamic>{
      'language': language,
      'save_record': 'true',
    };
    if (ocrText != null && ocrText.trim().isNotEmpty) {
      formMap['ocr_text'] = ocrText.trim();
    }
    if (filePath != null && filePath.isNotEmpty) {
      formMap['file'] = await MultipartFile.fromFile(filePath);
    }

    final resp = await _dio.post('/scan/medicine', data: FormData.fromMap(formMap));
    final data = Map<String, dynamic>.from(resp.data as Map);
    final id = (data['record_id'] ?? DateTime.now().millisecondsSinceEpoch.toString()).toString();
    await OfflineCacheService.cacheRecord(id, {
      'id': id,
      'record_type': 'scan',
      'simplified_output': data,
      'created_at': DateTime.now().toIso8601String(),
      'is_offline_synced': true,
    });
    return data;
  }

  Future<Map<String, dynamic>> scanPrescription({
    String? filePath,
    String? ocrText,
    String? correctedText,
    required String language,
  }) async {
    await ensureGuestSession(language);
    final formMap = <String, dynamic>{
      'language': language,
      'save_record': correctedText != null ? 'true' : 'false',
    };
    if (ocrText != null && ocrText.isNotEmpty) formMap['ocr_text'] = ocrText;
    if (correctedText != null && correctedText.isNotEmpty) {
      formMap['corrected_text'] = correctedText;
    }
    if (filePath != null && filePath.isNotEmpty) {
      formMap['file'] = await MultipartFile.fromFile(filePath);
    }
    final resp =
        await _dio.post('/scan/prescription', data: FormData.fromMap(formMap));
    final data = Map<String, dynamic>.from(resp.data as Map);
    if (correctedText != null) {
      final id = (data['record_id'] ?? DateTime.now().millisecondsSinceEpoch.toString()).toString();
      await OfflineCacheService.cacheRecord(id, {
        'id': id,
        'record_type': 'prescription',
        'simplified_output': data,
        'created_at': DateTime.now().toIso8601String(),
        'is_offline_synced': true,
      });
    }
    return data;
  }

  Future<Map<String, dynamic>> scanLabReport({
    String? filePath,
    String? ocrText,
    required String language,
  }) async {
    await ensureGuestSession(language);
    final formMap = <String, dynamic>{
      'language': language,
      'save_record': 'true',
    };
    if (ocrText != null && ocrText.isNotEmpty) formMap['ocr_text'] = ocrText;
    if (filePath != null && filePath.isNotEmpty) {
      formMap['file'] = await MultipartFile.fromFile(filePath);
    }
    final resp =
        await _dio.post('/scan/lab-report', data: FormData.fromMap(formMap));
    final data = Map<String, dynamic>.from(resp.data as Map);
    final id = (data['record_id'] ?? DateTime.now().millisecondsSinceEpoch.toString()).toString();
    await OfflineCacheService.cacheRecord(id, {
      'id': id,
      'record_type': 'lab',
      'simplified_output': data,
      'created_at': DateTime.now().toIso8601String(),
      'is_offline_synced': true,
    });
    return data;
  }

  Future<Map<String, dynamic>> checkInteractions(
      List<String> medicines, String language) async {
    final resp = await _dio.post('/interactions/check', data: {
      'medicines': medicines,
      'language': language,
    });
    return Map<String, dynamic>.from(resp.data as Map);
  }

  Future<Map<String, dynamic>> synthesizeTts(
      String text, String language) async {
    final resp = await _dio.post('/tts', data: {
      'text': text,
      'language': language,
    });
    return Map<String, dynamic>.from(resp.data as Map);
  }

  Future<List<Map<String, dynamic>>> fetchRecords() async {
    try {
      await ensureGuestSession(OfflineCacheService.getLanguage());
      final resp = await _dio.get('/records');
      final list = (resp.data as List).cast<Map<String, dynamic>>();
      for (final rec in list) {
        await OfflineCacheService.cacheRecord(rec['id'].toString(), rec);
      }
      return list;
    } catch (_) {
      return OfflineCacheService.getCachedRecords();
    }
  }

  Future<void> deleteRecord(String recordId) async {
    await OfflineCacheService.deleteCachedRecord(recordId);
    try {
      await _dio.delete('/records/$recordId');
    } catch (_) {}
  }

  /// Purges local data, then server data. Returns false when the server purge failed, so the
  /// UI does not claim the user's records were erased when they were not.
  Future<bool> deleteMyData() async {
    await OfflineCacheService.purgeAllLocalHealthData();
    try {
      await ensureGuestSession(OfflineCacheService.getLanguage());
      await _dio.delete('/auth/me/data');
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<Map<String, dynamic>> createReminder({
    required String medicineName,
    required String dosageText,
    required List<String> scheduleTimes,
    required int durationDays,
  }) async {
    final localFallback = {
      'id': 'rem_${DateTime.now().millisecondsSinceEpoch}',
      'medicine_name': medicineName,
      'dosage_text': dosageText,
      'schedule_times': scheduleTimes,
      'duration_days': durationDays,
      'is_active': true,
      'created_at': DateTime.now().toIso8601String(),
    };
    try {
      await ensureGuestSession(OfflineCacheService.getLanguage());
      final resp = await _dio.post('/reminders', data: {
        'medicine_name': medicineName,
        'dosage_text': dosageText,
        'schedule_times': scheduleTimes,
        'duration_days': durationDays,
      });
      final data = Map<String, dynamic>.from(resp.data as Map);
      await OfflineCacheService.saveLocalReminder(data);
      return data;
    } catch (_) {
      await OfflineCacheService.saveLocalReminder(localFallback);
      return localFallback;
    }
  }

  Future<List<Map<String, dynamic>>> fetchNearbyCare({
    required double lat,
    required double lng,
    required String type,
  }) async {
    final resp = await _dio.get('/ecosystem/nearby', queryParameters: {
      'lat': lat,
      'lng': lng,
      'type': type,
    });
    return (resp.data['results'] as List).cast<Map<String, dynamic>>();
  }

  Future<Map<String, dynamic>> fetchEmergencyHub(String lang) async {
    try {
      await ensureGuestSession(lang);
      final resp = await _dio.get('/ecosystem/emergency', queryParameters: {
        'lang': lang,
      });
      return Map<String, dynamic>.from(resp.data as Map);
    } catch (_) {
      return {
        'hotlines': AppConstants.pakistanEmergencyHotlines,
        'personal_contacts': [],
      };
    }
  }

  Future<Map<String, dynamic>> addEmergencyContact({
    required String name,
    required String relation,
    required String phoneNumber,
  }) async {
    await ensureGuestSession(OfflineCacheService.getLanguage());
    final resp = await _dio.post('/ecosystem/emergency/contacts', data: {
      'name': name,
      'relation': relation,
      'phone_number': phoneNumber,
    });
    return Map<String, dynamic>.from(resp.data as Map);
  }
}
