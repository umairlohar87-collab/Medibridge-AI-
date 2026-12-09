import 'dart:convert';
import 'dart:math';

import 'package:hive_flutter/hive_flutter.dart';

/// Offline-first Hive cache for medicines, scanned records, TTS audio, reminders, and settings.
class OfflineCacheService {
  static const String settingsBoxName = 'medibridge_settings';
  static const String recordsBoxName = 'medibridge_records';
  static const String catalogBoxName = 'medibridge_catalog';
  static const String audioBoxName = 'medibridge_audio';
  static const String remindersBoxName = 'medibridge_reminders';

  static Future<void> init() async {
    await Hive.initFlutter();
    await Future.wait([
      Hive.openBox(settingsBoxName),
      Hive.openBox(recordsBoxName),
      Hive.openBox(catalogBoxName),
      Hive.openBox(audioBoxName),
      Hive.openBox(remindersBoxName),
    ]);
    await _seedOfflineStarterCatalogIfEmpty();
  }

  static Future<void> _seedOfflineStarterCatalogIfEmpty() async {
    final box = Hive.box(catalogBoxName);
    if (box.isNotEmpty) return;

    final starterMedicines = [
      {
        'id': 1,
        'brand_name': 'Panadol 500mg',
        'generic_name': 'Paracetamol',
        'manufacturer': 'GSK Pakistan',
        'drap_reg_no': 'DRAP-001024',
        'category': 'Pain & Fever',
        'en': {
          'uses': 'Relieves fever, headache, body aches, and toothache.',
          'side_effects': 'Usually gentle on the stomach. Rare rash or nausea.',
          'precautions': 'Do not take more than 8 tablets in 24 hours.',
          'dosage': 'Adults: 1 to 2 tablets every 4 to 6 hours with water.',
        },
        'ur': {
          'uses': 'بخار، سر درد، جسم کے درد اور دانت کے درد کو کم کرتی ہے۔',
          'side_effects': 'عام طور پر محفوظ ہے۔ شاذ و نادر ہی متلی یا دانے ہو سکتے ہیں۔',
          'precautions': '24 گھنٹوں میں 8 گولیوں سے زیادہ نہ لیں۔',
          'dosage': 'بالغ افراد: ہر 4 سے 6 گھنٹے بعد 1 یا 2 گولیاں پانی کے ساتھ۔',
        },
        'sd': {
          'uses': 'بخار، مٿي جي سور ۽ جسم جي سور کي گهٽائي ٿي.',
          'side_effects': 'عام طور تي محفوظ آهي. ڪڏهن ڪڏهن متلي ٿي سگهي ٿي.',
          'precautions': '24 ڪلاڪن ۾ 8 گولين کان وڌيڪ نه کائو.',
          'dosage': 'وڏا ماڻهو: هر 4 کان 6 ڪلاڪن بعد 1 يا 2 گوليون پاڻي سان.',
        },
      },
      {
        'id': 2,
        'brand_name': 'Augmentin 625mg',
        'generic_name': 'Amoxicillin + Clavulanic Acid',
        'manufacturer': 'GSK Pakistan',
        'drap_reg_no': 'DRAP-004512',
        'category': 'Antibiotic',
        'en': {
          'uses': 'Treats bacterial throat, chest, ear, skin, and urine infections.',
          'side_effects': 'Loose stools or mild stomach upset.',
          'precautions': 'Tell your doctor about penicillin allergy. Finish the full course.',
          'dosage': '1 tablet twice daily at the start of a meal.',
        },
        'ur': {
          'uses': 'گلے، سینے، کان اور پیشاب کے جراثیمی انفیکشن کا علاج کرتی ہے۔',
          'side_effects': 'اسہال یا ہلکا پیٹ درد ہو سکتا ہے۔',
          'precautions': 'پینسلین الرجی ہو تو نہ لیں۔ پورا کورس مکمل کریں۔',
          'dosage': 'کھانے کے آغاز میں دن میں دو بار 1 گولی۔',
        },
        'sd': {
          'uses': 'ڳلي، سيني، ڪن ۽ پيشاب جي جراثيمي انفيڪشن جو علاج ڪري ٿي.',
          'side_effects': 'دست يا هلڪو پيٽ سور ٿي سگهي ٿو.',
          'precautions': 'پينسلين الرجي ۾ نه کائو. پورو ڪورس مڪمل ڪريو.',
          'dosage': 'کاڌي جي شروعات ۾ ڏينهن ۾ ٻه ڀيرا 1 گولي.',
        },
      },
      {
        'id': 3,
        'brand_name': 'Risek 20mg',
        'generic_name': 'Omeprazole',
        'manufacturer': 'Getz Pharma',
        'drap_reg_no': 'DRAP-019440',
        'category': 'Stomach & Acidity',
        'en': {
          'uses': 'Lowers excess stomach acid for heartburn and ulcers.',
          'side_effects': 'Mild headache, gas, or constipation.',
          'precautions': 'Swallow capsule whole 30 minutes before breakfast.',
          'dosage': '1 capsule once daily before breakfast.',
        },
        'ur': {
          'uses': 'معدے کی تیزابیت اور سینے کی جلن کو کم کرتی ہے۔',
          'side_effects': 'ہلکا سر درد، گیس یا قبض ہو سکتی ہے۔',
          'precautions': 'ناشتے سے 30 منٹ پہلے پورا کیپسول نگلیں۔',
          'dosage': 'روزانہ صبح ناشتے سے پہلے 1 کیپسول۔',
        },
        'sd': {
          'uses': 'معدي جي تيزابيت ۽ سيني جي ساڙي کي گهٽائي ٿي.',
          'side_effects': 'هلڪو مٿي جو سور، گئس يا قبض ٿي سگهي ٿي.',
          'precautions': 'ناشتي کان 30 منٽ اڳ سڄو ڪيپسول ڳهو.',
          'dosage': 'روزانو صبح ناشتي کان اڳ 1 ڪيپسول.',
        },
      },
    ];

    for (final med in starterMedicines) {
      await box.put(med['brand_name'], jsonEncode(med));
    }
  }

  static String getLanguage() {
    return Hive.box(settingsBoxName).get('preferred_language', defaultValue: 'en')
        as String;
  }

  static Future<void> setLanguage(String code) async {
    await Hive.box(settingsBoxName).put('preferred_language', code);
  }

  /// Random per-install identifier used for the guest session. Each install must get its own
  /// value: a shared constant would put every user into the same account and expose their records.
  static String getOrCreateDeviceId() {
    final box = Hive.box(settingsBoxName);
    final existing = box.get('device_id') as String?;
    if (existing != null && existing.isNotEmpty) return existing;
    final rnd = Random.secure();
    final id = List<int>.generate(16, (_) => rnd.nextInt(256))
        .map((b) => b.toRadixString(16).padLeft(2, '0'))
        .join();
    box.put('device_id', id);
    return id;
  }

  static bool isOnboardingComplete() {
    return Hive.box(settingsBoxName).get('onboarding_done', defaultValue: false)
        as bool;
  }

  static Future<void> setOnboardingComplete(bool value) async {
    await Hive.box(settingsBoxName).put('onboarding_done', value);
  }

  static Future<void> cacheRecord(
      String id, Map<String, dynamic> recordPayload) async {
    await Hive.box(recordsBoxName).put(id, jsonEncode(recordPayload));
  }

  static List<Map<String, dynamic>> getCachedRecords() {
    final box = Hive.box(recordsBoxName);
    final items = <Map<String, dynamic>>[];
    for (final key in box.keys) {
      final raw = box.get(key);
      if (raw is String) {
        items.add(jsonDecode(raw) as Map<String, dynamic>);
      }
    }
    items.sort((a, b) =>
        (b['created_at'] ?? '').toString().compareTo((a['created_at'] ?? '').toString()));
    return items;
  }

  static Future<void> deleteCachedRecord(String id) async {
    await Hive.box(recordsBoxName).delete(id);
  }

  static Future<void> cacheAudio(String cacheKey, String base64Audio) async {
    await Hive.box(audioBoxName).put(cacheKey, base64Audio);
  }

  static String? getCachedAudio(String cacheKey) {
    return Hive.box(audioBoxName).get(cacheKey) as String?;
  }

  static List<Map<String, dynamic>> searchOfflineCatalog(
      String query, String lang) {
    final box = Hive.box(catalogBoxName);
    final q = query.trim().toLowerCase();
    final results = <Map<String, dynamic>>[];
    for (final key in box.keys) {
      final raw = box.get(key);
      if (raw is! String) continue;
      final item = jsonDecode(raw) as Map<String, dynamic>;
      final brand = (item['brand_name'] ?? '').toString().toLowerCase();
      final generic = (item['generic_name'] ?? '').toString().toLowerCase();
      if (q.isEmpty || brand.contains(q) || generic.contains(q)) {
        final localized =
            (item[lang] ?? item['en']) as Map<String, dynamic>;
        results.add({
          'id': item['id'],
          'brand_name': item['brand_name'],
          'generic_name': item['generic_name'],
          'manufacturer': item['manufacturer'],
          'drap_reg_no': item['drap_reg_no'],
          'category': item['category'],
          'simplified_explanation': {
            'language': lang,
            ...localized,
          },
          'offline': true,
        });
      }
    }
    return results;
  }

  static Future<void> saveLocalReminder(Map<String, dynamic> reminder) async {
    await Hive.box(remindersBoxName).put(reminder['id'], jsonEncode(reminder));
  }

  static List<Map<String, dynamic>> getLocalReminders() {
    final box = Hive.box(remindersBoxName);
    return box.values
        .whereType<String>()
        .map((e) => jsonDecode(e) as Map<String, dynamic>)
        .toList();
  }

  static Future<void> deleteLocalReminder(String id) async {
    await Hive.box(remindersBoxName).delete(id);
  }

  static Future<void> purgeAllLocalHealthData() async {
    await Hive.box(recordsBoxName).clear();
    await Hive.box(audioBoxName).clear();
    await Hive.box(remindersBoxName).clear();
  }
}
