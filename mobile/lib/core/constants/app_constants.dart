class AppConstants {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:8000',
  );

  static const String mandatoryDisclaimerEn =
      'MediBridge AI provides health information for educational purposes only. '
      'It is not a substitute for professional medical advice. '
      'Always consult a qualified doctor or pharmacist.';

  static const List<Map<String, String>> pakistanEmergencyHotlines = [
    {'name': 'Rescue 1122', 'phone': '1122', 'category': 'Emergency & Ambulance'},
    {'name': 'Edhi Ambulance', 'phone': '115', 'category': 'Ambulance'},
    {'name': 'Chhipa Ambulance', 'phone': '1020', 'category': 'Ambulance'},
    {'name': 'Sehat Tahaffuz Helpline', 'phone': '1166', 'category': 'Health Helpline'},
  ];
}
