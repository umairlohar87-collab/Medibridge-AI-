import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/app_providers.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/disclaimer_banner.dart';

class LabReportScreen extends ConsumerStatefulWidget {
  const LabReportScreen({super.key});

  @override
  ConsumerState<LabReportScreen> createState() => _LabReportScreenState();
}

class _LabReportScreenState extends ConsumerState<LabReportScreen> {
  final TextEditingController _textCtrl = TextEditingController();
  bool _loading = false;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _textCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickFileAndAnalyze() async {
    final picked = await FilePicker.platform.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['jpg', 'jpeg', 'png', 'pdf'],
    );
    if (picked == null || picked.files.single.path == null) return;
    await _analyze(filePath: picked.files.single.path);
  }

  Future<void> _analyze({String? filePath, String? ocrText}) async {
    setState(() => _loading = true);
    try {
      final lang = ref.read(localeProvider).languageCode;
      final res = await ref.read(apiClientProvider).scanLabReport(
            filePath: filePath,
            ocrText: ocrText,
            language: lang,
          );
      if (mounted) setState(() => _result = res);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);
    final lang = ref.watch(localeProvider).languageCode;
    final biomarkers = (_result?['biomarkers'] as List?) ?? [];

    return Scaffold(
      appBar: AppBar(title: Text(loc.labReport)),
      body: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ElevatedButton.icon(
              onPressed: _loading ? null : _pickFileAndAnalyze,
              icon: const Icon(Icons.upload_file_rounded),
              label: const Text('Upload Lab Report (Image / PDF)'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _textCtrl,
              maxLines: 4,
              decoration: const InputDecoration(
                labelText: 'Or paste lab values',
                hintText:
                    'Hemoglobin: 9.8 g/dL\nFasting Blood Glucose: 165 mg/dL',
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: _loading
                        ? null
                        : () {
                            _textCtrl.text =
                                'Hemoglobin: 9.8 g/dL\nWBC Count: 12800 /uL\nPlatelets: 245000 /uL\nFasting Blood Glucose: 156 mg/dL';
                            _analyze(ocrText: _textCtrl.text);
                          },
                    child: const Text('Sample CBC + Sugar'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _loading || _textCtrl.text.trim().isEmpty
                        ? null
                        : () => _analyze(ocrText: _textCtrl.text),
                    child: const Text('Explain Report'),
                  ),
                ),
              ],
            ),
            if (_loading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: LinearProgressIndicator(),
              ),
            if (_result != null) ...[
              const SizedBox(height: 16),
              Card(
                color: AppTheme.softMint,
                child: Padding(
                  padding: const EdgeInsetsDirectional.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        (_result!['summary'] ?? '').toString(),
                        style: const TextStyle(
                            fontWeight: FontWeight.bold, fontSize: 15),
                      ),
                      const SizedBox(height: 8),
                      ElevatedButton.icon(
                        onPressed: () {
                          final script =
                              (_result!['tts_script'] ?? '').toString();
                          ref.read(ttsServiceProvider).speak(script, lang);
                        },
                        icon: const Icon(Icons.volume_up_rounded),
                        label: Text(loc.listenAudio),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              ...biomarkers.map((raw) {
                final b = Map<String, dynamic>.from(raw as Map);
                final status = (b['status'] ?? 'normal').toString();
                final color = status == 'normal'
                    ? AppTheme.safeGreen
                    : status == 'high'
                        ? AppTheme.dangerRed
                        : AppTheme.warningAmber;
                return Card(
                  margin: const EdgeInsetsDirectional.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsetsDirectional.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                b['test_name'] ?? '',
                                style: const TextStyle(
                                    fontWeight: FontWeight.bold, fontSize: 15),
                              ),
                            ),
                            Chip(
                              backgroundColor: color.withOpacity(0.12),
                              label: Text(
                                '${b['value']} ${b['unit']} • ${status.toUpperCase()}',
                                style: TextStyle(
                                    color: color,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 12),
                              ),
                            ),
                          ],
                        ),
                        Text('Normal Range: ${b['reference_range']}',
                            style: const TextStyle(
                                fontSize: 12, color: Colors.black54)),
                        const SizedBox(height: 6),
                        Text(b['explanation'] ?? '',
                            style: const TextStyle(height: 1.4)),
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
