import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

/// Provides runtime EN / UR / SD localized strings without requiring external build steps,
/// backed by the exact keys defined in app_en.arb, app_ur.arb, and app_sd.arb.
class AppLocalizations {
  final Locale locale;

  AppLocalizations(this.locale);

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations) ??
        AppLocalizations(const Locale('en'));
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  static const List<Locale> supportedLocales = [
    Locale('en'),
    Locale('ur'),
    Locale('sd'),
  ];

  String get lang => locale.languageCode;
  bool get isRtl => lang == 'ur' || lang == 'sd';

  static final Map<String, Map<String, String>> _values = {
    'en': {
      'appTitle': 'MediBridge AI',
      'tagline': 'Bridging the gap between you and your health',
      'chooseLanguage': 'Choose Your Preferred Language',
      'languageSubtitle':
          'Switch anytime between English, Urdu, and Sindhi with voice readouts.',
      'continueBtn': 'Continue to MediBridge',
      'medicalDisclaimer':
          'MediBridge AI provides health information for educational purposes only. It is not a substitute for professional medical advice. Always consult a qualified doctor or pharmacist.',
      'homeGreeting': 'How can we help you today?',
      'searchMedicineHint':
          'Search Pakistani medicine (e.g. Panadol, Augmentin)...',
      'scanMedicine': 'Scan Medicine',
      'scanMedicineSub': 'Strip, bottle or box',
      'readPrescription': 'Read Prescription',
      'readPrescriptionSub': 'Schedule & plain guide',
      'labReport': 'Lab Report',
      'labReportSub': 'CBC, sugar & liver',
      'drugInteractions': 'Interaction Check',
      'drugInteractionsSub': 'Check 2+ medicines',
      'reminders': 'Reminders',
      'remindersSub': 'Daily medicine alarms',
      'healthRecords': 'Health Records',
      'healthRecordsSub': 'Encrypted offline PHR',
      'nearbyCare': 'Nearby Care',
      'nearbyCareSub': 'Doctors & pharmacies',
      'emergencyHub': 'Emergency Hub',
      'emergencyHubSub': '1122, Edhi, Chhipa',
      'listenAudio': 'Listen',
      'stopAudio': 'Stop',
      'usesLabel': 'What It Is Used For',
      'sideEffectsLabel': 'Possible Side Effects',
      'precautionsLabel': 'Important Precautions',
      'dosageLabel': 'Standard Dosage Guide',
      'expiryValid': 'Not Expired',
      'expiryExpired': 'EXPIRED — Do Not Use',
      'expirySoon': 'Expiring Soon',
      'expiryUnknown': 'Verify Expiry on Box',
      'setReminder': 'Set Reminder',
      'captureCamera': 'Take Photo',
      'pickGallery': 'Choose from Gallery',
      'manualCorrectionTitle': 'Review & Correct Extracted Text',
      'manualCorrectionHint':
          'Edit any misread medicine names or numbers before simplifying:',
      'processPrescription': 'Simplify Prescription',
      'deleteMyData': 'Delete My Data',
      'deleteMyDataConfirm':
          'This will permanently delete all your saved scans, prescriptions, lab reports, reminders, and uploaded images. Continue?',
      'offlineCached': 'Saved for Offline Use',
      'callNow': 'Call Now',
    },
    'ur': {
      'appTitle': 'میڈی برج اے آئی',
      'tagline': 'آپ اور آپ کی صحت کے درمیان فاصلہ مٹائیں',
      'chooseLanguage': 'اپنی پسندیدہ زبان منتخب کریں',
      'languageSubtitle':
          'انگریزی، اردو اور سندھی میں آسان وضاحت اور آواز کی سہولت۔',
      'continueBtn': 'آگے بڑھیں',
      'medicalDisclaimer':
          'میڈی برج اے آئی صرف تعلیمی اور معلوماتی مقاصد کے لیے صحت کی معلومات فراہم کرتا ہے۔ یہ پیشہ ورانہ طبی مشورے کا متبادل نہیں ہے۔ ہمیشہ مستند ڈاکٹر یا فارماسسٹ سے مشورہ کریں۔',
      'homeGreeting': 'آج ہم آپ کی کیا مدد کر سکتے ہیں؟',
      'searchMedicineHint': 'پاکستانی دوا تلاش کریں (مثلاً پیناڈول، آگمینٹن)...',
      'scanMedicine': 'دوا اسکین کریں',
      'scanMedicineSub': 'پتہ، بوتل یا ڈبہ',
      'readPrescription': 'نسخہ پڑھیں',
      'readPrescriptionSub': 'آسان اوقات اور رہنمائی',
      'labReport': 'لیب رپورٹ',
      'labReportSub': 'بلڈ ٹیسٹ کی آسان وضاحت',
      'drugInteractions': 'دواؤں کا تعامل',
      'drugInteractionsSub': 'دو یا زیادہ دوائیں چیک کریں',
      'reminders': 'یاددہانی',
      'remindersSub': 'روزانہ دوا کا الارم',
      'healthRecords': 'صحت کا ریکارڈ',
      'healthRecordsSub': 'محفوظ اور آف لائن دستیاب',
      'nearbyCare': 'قریبی مراکز',
      'nearbyCareSub': 'ڈاکٹر، ہسپتال اور فارمیسی',
      'emergencyHub': 'ایمرجنسی ہب',
      'emergencyHubSub': '1122، ایدھی، چھیپا',
      'listenAudio': 'سنیں',
      'stopAudio': 'روکیں',
      'usesLabel': 'یہ دوا کس لیے ہے',
      'sideEffectsLabel': 'ممکنہ ضمنی اثرات',
      'precautionsLabel': 'اہم احتیاطی تدابیر',
      'dosageLabel': 'خوراک کی عام ہدایت',
      'expiryValid': 'میعاد باقی ہے',
      'expiryExpired': 'میعاد ختم — استعمال نہ کریں',
      'expirySoon': 'جلد ختم ہونے والی ہے',
      'expiryUnknown': 'ڈبے پر تاریخ چیک کریں',
      'setReminder': 'الارم لگائیں',
      'captureCamera': 'تصویر کھینچیں',
      'pickGallery': 'گیلری سے منتخب کریں',
      'manualCorrectionTitle': 'پڑھا گیا متن چیک اور درست کریں',
      'manualCorrectionHint':
          'آسان بنانے سے پہلے اگر کوئی نام غلط ہو تو درست کریں:',
      'processPrescription': 'نسخہ آسان بنائیں',
      'deleteMyData': 'میرا ڈیٹا حذف کریں',
      'deleteMyDataConfirm':
          'اس سے آپ کے تمام محفوظ ریکارڈز، نسخے، لیب رپورٹس، یاددہانیاں اور تصاویر مستقل طور پر حذف ہو جائیں گی۔ کیا آپ جاری رکھنا چاہتے ہیں؟',
      'offlineCached': 'آف لائن محفوظ شدہ',
      'callNow': 'ابھی کال کریں',
    },
    'sd': {
      'appTitle': 'ميڊي برج اي آءِ',
      'tagline': 'توهان ۽ توهان جي صحت جي وچ ۾ وٿي ختم ڪريو',
      'chooseLanguage': 'پنهنجي پسنديده ٻولي چونڊيو',
      'languageSubtitle':
          'انگريزي، اردو ۽ سنڌي ۾ آسان سمجهاڻي ۽ آواز سان ٻڌو.',
      'continueBtn': 'اڳتي وڌو',
      'medicalDisclaimer':
          'ميڊي برج اي آءِ صرف تعليمي ۽ معلوماتي مقصدن لاءِ صحت جي ڄاڻ ڏئي ٿو. هي پيشه ورانه طبي مشوري جو متبادل ناهي. هميشه مستند ڊاڪٽر يا فارماسسٽ سان صلاح ڪريو.',
      'homeGreeting': 'اڄ اسان توهان جي ڪهڙي مدد ڪري سگهون ٿا؟',
      'searchMedicineHint': 'پاڪستاني دوا ڳوليو (مثال پيناڊول، آگمينٽن)...',
      'scanMedicine': 'دوا اسڪين ڪريو',
      'scanMedicineSub': 'پتو، بوتل يا دٻو',
      'readPrescription': 'نسخو پڙهو',
      'readPrescriptionSub': 'آسان وقت ۽ هدايت',
      'labReport': 'ليب رپورٽ',
      'labReportSub': 'رت ۽ شگر رپورٽ',
      'drugInteractions': 'دوائن جو ردعمل',
      'drugInteractionsSub': 'ٻه يا وڌيڪ دوائون چيڪ ڪريو',
      'reminders': 'ياددهاني',
      'remindersSub': 'روزانو دوا جو الارم',
      'healthRecords': 'صحت جو رڪارڊ',
      'healthRecordsSub': 'محفوظ ۽ آف لائن دستياب',
      'nearbyCare': 'ويجها مرڪز',
      'nearbyCareSub': 'ڊاڪٽر، اسپتال ۽ فارميسي',
      'emergencyHub': 'ايمرجنسي هب',
      'emergencyHubSub': '1122، ايڌي، ڇيپا',
      'listenAudio': 'ٻڌو',
      'stopAudio': 'روڪيو',
      'usesLabel': 'هيءَ دوا ڇا لاءِ آهي',
      'sideEffectsLabel': 'ممڪن سائيڊ ايفيڪٽس',
      'precautionsLabel': 'اهم احتياط',
      'dosageLabel': 'خوراڪ جي عام هدايت',
      'expiryValid': 'تاريخ باقي آهي',
      'expiryExpired': 'تاريخ ختم — استعمال نه ڪريو',
      'expirySoon': 'جلد ختم ٿيڻ واري آهي',
      'expiryUnknown': 'دٻي تي تاريخ چيڪ ڪريو',
      'setReminder': 'الارم لڳايو',
      'captureCamera': 'فوٽو ڪڍو',
      'pickGallery': 'گيلري مان چونڊيو',
      'manualCorrectionTitle': 'پڙهيل متن چيڪ ۽ درست ڪريو',
      'manualCorrectionHint':
          'آسان بڻائڻ کان اڳ جيڪڏهن ڪو نالو غلط هجي ته درست ڪريو:',
      'processPrescription': 'نسخو آسان بڻايو',
      'deleteMyData': 'منهنجو ڊيٽا ختم ڪريو',
      'deleteMyDataConfirm':
          'هن سان توهان جا سڀ محفوظ رڪارڊ، نسخا، ليب رپورٽون، ياددهانيون ۽ تصويرون هميشه لاءِ ختم ٿي وينديون. ڇا اڳتي وڌون؟',
      'offlineCached': 'آف لائن محفوظ ٿيل',
      'callNow': 'هاڻي ڪال ڪريو',
    },
  };

  String t(String key) => _values[lang]?[key] ?? _values['en']![key] ?? key;

  String get appTitle => t('appTitle');
  String get tagline => t('tagline');
  String get chooseLanguage => t('chooseLanguage');
  String get languageSubtitle => t('languageSubtitle');
  String get continueBtn => t('continueBtn');
  String get medicalDisclaimer => t('medicalDisclaimer');
  String get homeGreeting => t('homeGreeting');
  String get searchMedicineHint => t('searchMedicineHint');
  String get scanMedicine => t('scanMedicine');
  String get scanMedicineSub => t('scanMedicineSub');
  String get readPrescription => t('readPrescription');
  String get readPrescriptionSub => t('readPrescriptionSub');
  String get labReport => t('labReport');
  String get labReportSub => t('labReportSub');
  String get drugInteractions => t('drugInteractions');
  String get drugInteractionsSub => t('drugInteractionsSub');
  String get reminders => t('reminders');
  String get remindersSub => t('remindersSub');
  String get healthRecords => t('healthRecords');
  String get healthRecordsSub => t('healthRecordsSub');
  String get nearbyCare => t('nearbyCare');
  String get nearbyCareSub => t('nearbyCareSub');
  String get emergencyHub => t('emergencyHub');
  String get emergencyHubSub => t('emergencyHubSub');
  String get listenAudio => t('listenAudio');
  String get stopAudio => t('stopAudio');
  String get usesLabel => t('usesLabel');
  String get sideEffectsLabel => t('sideEffectsLabel');
  String get precautionsLabel => t('precautionsLabel');
  String get dosageLabel => t('dosageLabel');
  String get expiryValid => t('expiryValid');
  String get expiryExpired => t('expiryExpired');
  String get expirySoon => t('expirySoon');
  String get expiryUnknown => t('expiryUnknown');
  String get setReminder => t('setReminder');
  String get captureCamera => t('captureCamera');
  String get pickGallery => t('pickGallery');
  String get manualCorrectionTitle => t('manualCorrectionTitle');
  String get manualCorrectionHint => t('manualCorrectionHint');
  String get processPrescription => t('processPrescription');
  String get deleteMyData => t('deleteMyData');
  String get deleteMyDataConfirm => t('deleteMyDataConfirm');
  String get offlineCached => t('offlineCached');
  String get callNow => t('callNow');
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) =>
      ['en', 'ur', 'sd'].contains(locale.languageCode);

  @override
  Future<AppLocalizations> load(Locale locale) =>
      SynchronousFuture<AppLocalizations>(AppLocalizations(locale));

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

/// Ensures Flutter Material & Cupertino widgets support `sd` (Sindhi RTL) cleanly
/// by delegating framework strings to RTL Arabic/Urdu Material localizations.
class SindhiMaterialLocalizationsDelegate
    extends LocalizationsDelegate<MaterialLocalizations> {
  const SindhiMaterialLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) => locale.languageCode == 'sd';

  @override
  Future<MaterialLocalizations> load(Locale locale) =>
      GlobalMaterialLocalizations.delegate.load(const Locale('ur'));

  @override
  bool shouldReload(SindhiMaterialLocalizationsDelegate old) => false;
}

class SindhiCupertinoLocalizationsDelegate
    extends LocalizationsDelegate<CupertinoLocalizations> {
  const SindhiCupertinoLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) => locale.languageCode == 'sd';

  @override
  Future<CupertinoLocalizations> load(Locale locale) =>
      GlobalCupertinoLocalizations.delegate.load(const Locale('ur'));

  @override
  bool shouldReload(SindhiCupertinoLocalizationsDelegate old) => false;
}
