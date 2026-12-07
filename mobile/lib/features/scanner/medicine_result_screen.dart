import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/app_providers.dart';
import '../../core/services/notification_service.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/disclaimer_banner.dart';

class MedicineResultScreen extends ConsumerStatefulWidget {
  final Map<String, dynamic> resultData;

  const MedicineResultScreen({super.key, required this.resultData});

  @override
  ConsumerState<MedicineResultScreen> createState() =>
      _MedicineResultScreenState();
}

class _MedicineResultScreenState extends ConsumerState<MedicineResultScreen> {
  bool _speaking = false;

  Future<void> _toggleListen(String script, String lang) async {
    final tts = ref.read(ttsServiceProvider);
    if (_speaking) {
      await tts.stop();
      if (mounted) setState(() => _speaking = false);
    } else {
      setState(() => _speaking = true);
      await tts.speak(script, lang);
    }
  }

  Future<void> _setReminder(String brandName, String dosageText) async {
    await ref.read(apiClientProvider).createReminder(
          medicineName: brandName,
          dosageText: dosageText,
          scheduleTimes: const ['08:00', '20:00'],
          durationDays: 5,
        );
    await NotificationService.scheduleDailyMedicineReminder(
      id: brandName.hashCode.abs() % 100000,
      medicineName: brandName,
      dosageText: dosageText,
      hhmm: '08:00',
    );
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Reminder set for $brandName (08:00 & 20:00)')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);
    final lang = ref.watch(localeProvider).languageCode;
    final med =
        Map<String, dynamic>.from(widget.resultData['medicine'] ?? const {});
    final exp = Map<String, dynamic>.from(
        widget.resultData['simplified_explanation'] ?? const {});
    final ocr = Map<String, dynamic>.from(widget.resultData['ocr'] ?? const {});
    final expiry = Map<String, dynamic>.from(ocr['expiry'] ?? const {});
    final expiryStatus = (expiry['status'] ?? 'unknown').toString();

    final brand = (med['brand_name'] ?? 'Medicine').toString();
    final generic = (med['generic_name'] ?? '').toString();
    final drap = (med['drap_reg_no'] ?? '').toString();
    final uses = (exp['uses'] ?? '').toString();
    final sideEffects = (exp['side_effects'] ?? '').toString();
    final precautions = (exp['precautions'] ?? '').toString();
    final dosage = (exp['dosage'] ?? '').toString();
    final ttsScript = (exp['tts_script'] ??
            '$brand. $uses $dosage $precautions')
        .toString();

    Color expiryColor = AppTheme.warningAmber;
    String expiryLabel = loc.expiryUnknown;
    if (expiryStatus == 'valid') {
      expiryColor = AppTheme.safeGreen;
      expiryLabel = '${loc.expiryValid} (${expiry['parsed_date'] ?? ''})';
    } else if (expiryStatus == 'expired') {
      expiryColor = AppTheme.dangerRed;
      expiryLabel = '${loc.expiryExpired} (${expiry['parsed_date'] ?? ''})';
    } else if (expiryStatus == 'expiring_soon') {
      expiryColor = AppTheme.warningAmber;
      expiryLabel = '${loc.expirySoon} (${expiry['parsed_date'] ?? ''})';
    }

    return Scaffold(
      appBar: AppBar(title: Text(brand)),
      body: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsetsDirectional.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            brand,
                            style: Theme.of(context)
                                .textTheme
                                .headlineSmall
                                ?.copyWith(fontWeight: FontWeight.bold),
                          ),
                        ),
                        Chip(
                          avatar: const Icon(Icons.offline_pin,
                              size: 16, color: AppTheme.safeGreen),
                          label: Text(loc.offlineCached,
                              style: const TextStyle(fontSize: 11)),
                        ),
                      ],
                    ),
                    if (generic.isNotEmpty)
                      Text('Generic: $generic',
                          style: const TextStyle(
                              fontWeight: FontWeight.w600,
                              color: AppTheme.primaryDark)),
                    if (drap.isNotEmpty)
                      Text('DRAP Reg: $drap',
                          style: const TextStyle(
                              fontSize: 12, color: Colors.black54)),
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(
                        color: expiryColor.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: expiryColor),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            expiryStatus == 'expired'
                                ? Icons.dangerous
                                : Icons.verified_outlined,
                            color: expiryColor,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              expiryLabel,
                              style: TextStyle(
                                color: expiryColor,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    Row(
                      children: [
                        Expanded(
                          child: ElevatedButton.icon(
                            onPressed: () => _toggleListen(ttsScript, lang),
                            icon: Icon(_speaking
                                ? Icons.stop_rounded
                                : Icons.volume_up_rounded),
                            label: Text(
                                _speaking ? loc.stopAudio : loc.listenAudio),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: OutlinedButton.icon(
                            style: OutlinedButton.styleFrom(
                              minimumSize: const Size(48, 52),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                            ),
                            onPressed: () => _setReminder(brand, dosage),
                            icon: const Icon(Icons.alarm_add_rounded),
                            label: Text(loc.setReminder),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            _InfoSectionCard(
              icon: Icons.check_circle_outline,
              color: AppTheme.primaryTeal,
              title: loc.usesLabel,
              body: uses,
            ),
            _InfoSectionCard(
              icon: Icons.schedule_rounded,
              color: const Color(0xFF1982C4),
              title: loc.dosageLabel,
              body: dosage,
            ),
            _InfoSectionCard(
              icon: Icons.warning_amber_rounded,
              color: AppTheme.warningAmber,
              title: loc.precautionsLabel,
              body: precautions,
            ),
            _InfoSectionCard(
              icon: Icons.info_outline,
              color: AppTheme.accentCoral,
              title: loc.sideEffectsLabel,
              body: sideEffects,
            ),
            const SizedBox(height: 12),
            const DisclaimerBanner(),
          ],
        ),
      ),
    );
  }
}

class _InfoSectionCard extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final String body;

  const _InfoSectionCard({
    required this.icon,
    required this.color,
    required this.title,
    required this.body,
  });

  @override
  Widget build(BuildContext context) {
    if (body.trim().isEmpty) return const SizedBox.shrink();
    return Card(
      margin: const EdgeInsetsDirectional.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsetsDirectional.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(icon, color: color, size: 20),
                const SizedBox(width: 8),
                Text(
                  title,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.bold,
                        color: color,
                      ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(body, style: const TextStyle(height: 1.45, fontSize: 15)),
          ],
        ),
      ),
    );
  }
}
