import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/providers/app_providers.dart';
import '../../core/services/notification_service.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/disclaimer_banner.dart';

class PrescriptionReaderScreen extends ConsumerStatefulWidget {
  const PrescriptionReaderScreen({super.key});

  @override
  ConsumerState<PrescriptionReaderScreen> createState() =>
      _PrescriptionReaderScreenState();
}

class _PrescriptionReaderScreenState
    extends ConsumerState<PrescriptionReaderScreen> {
  final ImagePicker _picker = ImagePicker();
  final TextEditingController _correctionController = TextEditingController();
  bool _loading = false;
  bool _showCorrectionBox = false;
  Map<String, dynamic>? _parsedResult;

  @override
  void dispose() {
    _correctionController.dispose();
    super.dispose();
  }

  Future<void> _captureForOcr(ImageSource source) async {
    final file = await _picker.pickImage(source: source, imageQuality: 85);
    if (file == null) return;
    setState(() => _loading = true);
    try {
      final lang = ref.read(localeProvider).languageCode;
      final res = await ref.read(apiClientProvider).scanPrescription(
            filePath: file.path,
            language: lang,
          );
      final rawText = (res['ocr']?['raw_text'] ?? '').toString();
      if (mounted) {
        setState(() {
          _correctionController.text = rawText;
          _showCorrectionBox = true;
          _parsedResult = null;
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _processCorrectedText() async {
    if (_correctionController.text.trim().isEmpty) return;
    setState(() => _loading = true);
    try {
      final lang = ref.read(localeProvider).languageCode;
      final res = await ref.read(apiClientProvider).scanPrescription(
            correctedText: _correctionController.text.trim(),
            language: lang,
          );
      if (mounted) {
        setState(() => _parsedResult = res);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _scheduleAllReminders(List items) async {
    for (final raw in items) {
      final item = Map<String, dynamic>.from(raw as Map);
      final name = (item['medicine_name'] ?? 'Medicine').toString();
      final instr = (item['simple_instruction'] ?? '').toString();
      final times = ((item['schedule_times'] as List?) ?? ['08:00', '20:00'])
          .map((e) => e.toString())
          .toList();
      final days = (item['duration_days'] as int?) ?? 5;
      await ref.read(apiClientProvider).createReminder(
            medicineName: name,
            dosageText: instr,
            scheduleTimes: times,
            durationDays: days,
          );
      if (times.isNotEmpty) {
        await NotificationService.scheduleDailyMedicineReminder(
          id: name.hashCode.abs() % 100000,
          medicineName: name,
          dosageText: instr,
          hhmm: times.first,
        );
      }
    }
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Scheduled ${items.length} medicine reminders')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);
    final lang = ref.watch(localeProvider).languageCode;
    final items = (_parsedResult?['items'] as List?) ?? [];
    final interactions = (_parsedResult?['interactions'] as List?) ?? [];

    return Scaffold(
      appBar: AppBar(title: Text(loc.readPrescription)),
      body: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed:
                        _loading ? null : () => _captureForOcr(ImageSource.camera),
                    icon: const Icon(Icons.camera_alt_rounded),
                    label: Text(loc.captureCamera),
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
                    onPressed: _loading
                        ? null
                        : () => _captureForOcr(ImageSource.gallery),
                    icon: const Icon(Icons.photo_library_rounded),
                    label: Text(loc.pickGallery),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextButton.icon(
              onPressed: () {
                setState(() {
                  _correctionController.text =
                      '1. Tab Augmentin 625mg 1+0+1 x 5 days after meal\n'
                      '2. Tab Panadol 500mg 1+1+1 SOS fever\n'
                      '3. Cap Risek 20mg 1+0+0 before breakfast x 7 days';
                  _showCorrectionBox = true;
                });
              },
              icon: const Icon(Icons.edit_note_rounded),
              label: const Text('Load Sample Prescription / Type Manually'),
            ),
            if (_showCorrectionBox) ...[
              const SizedBox(height: 12),
              Text(
                loc.manualCorrectionTitle,
                style: Theme.of(context)
                    .textTheme
                    .titleMedium
                    ?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 4),
              Text(loc.manualCorrectionHint,
                  style: const TextStyle(color: Colors.black54, fontSize: 13)),
              const SizedBox(height: 8),
              TextField(
                controller: _correctionController,
                maxLines: 6,
                decoration: const InputDecoration(
                  hintText: '1. Tab Panadol 500mg 1+0+1 x 5 days',
                ),
              ),
              const SizedBox(height: 12),
              ElevatedButton.icon(
                onPressed: _loading ? null : _processCorrectedText,
                icon: const Icon(Icons.auto_fix_high_rounded),
                label: Text(loc.processPrescription),
              ),
            ],
            if (_loading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: LinearProgressIndicator(),
              ),
            if (interactions.isNotEmpty) ...[
              const SizedBox(height: 14),
              Container(
                padding: const EdgeInsetsDirectional.all(14),
                decoration: BoxDecoration(
                  color: AppTheme.dangerRed.withOpacity(0.08),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppTheme.dangerRed),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Row(
                      children: [
                        Icon(Icons.warning_rounded, color: AppTheme.dangerRed),
                        SizedBox(width: 8),
                        Text('Interaction Warning',
                            style: TextStyle(
                                color: AppTheme.dangerRed,
                                fontWeight: FontWeight.bold)),
                      ],
                    ),
                    const SizedBox(height: 6),
                    ...interactions.map((inter) {
                      final m = Map<String, dynamic>.from(inter as Map);
                      return Padding(
                        padding: const EdgeInsets.only(top: 4),
                        child: Text(
                            '• [${m['severity']}] ${m['medicine_a']} + ${m['medicine_b']}: ${m['description']}'),
                      );
                    }),
                  ],
                ),
              ),
            ],
            if (items.isNotEmpty) ...[
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: ElevatedButton.icon(
                      onPressed: () {
                        final script =
                            (_parsedResult?['tts_script'] ?? '').toString();
                        ref.read(ttsServiceProvider).speak(script, lang);
                      },
                      icon: const Icon(Icons.volume_up_rounded),
                      label: Text(loc.listenAudio),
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
                      onPressed: () => _scheduleAllReminders(items),
                      icon: const Icon(Icons.alarm_add_rounded),
                      label: Text(loc.setReminder),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              ...items.map((raw) {
                final item = Map<String, dynamic>.from(raw as Map);
                return Card(
                  margin: const EdgeInsetsDirectional.only(bottom: 10),
                  child: ListTile(
                    leading: const CircleAvatar(
                      backgroundColor: AppTheme.softMint,
                      child: Icon(Icons.medication, color: AppTheme.primaryTeal),
                    ),
                    title: Text(
                      item['medicine_name'] ?? '',
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                    subtitle: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item['generic_name'] ?? '',
                            style: const TextStyle(
                                fontSize: 12, color: AppTheme.primaryDark)),
                        const SizedBox(height: 4),
                        Text(item['simple_instruction'] ?? ''),
                      ],
                    ),
                  ),
                );
              }),
            ],
            const SizedBox(height: 16),
            const DisclaimerBanner(),
          ],
        ),
      ),
    );
  }
}
