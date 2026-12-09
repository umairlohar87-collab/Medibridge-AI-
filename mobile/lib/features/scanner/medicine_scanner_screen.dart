import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../core/providers/app_providers.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/disclaimer_banner.dart';
import 'medicine_result_screen.dart';

class MedicineScannerScreen extends ConsumerStatefulWidget {
  const MedicineScannerScreen({super.key});

  @override
  ConsumerState<MedicineScannerScreen> createState() =>
      _MedicineScannerScreenState();
}

class _MedicineScannerScreenState
    extends ConsumerState<MedicineScannerScreen> {
  final ImagePicker _picker = ImagePicker();
  final TextEditingController _labelTextCtrl = TextEditingController();
  bool _loading = false;
  String? _error;

  @override
  void dispose() {
    _labelTextCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickAndScan(ImageSource source) async {
    final file = await _picker.pickImage(source: source, imageQuality: 85);
    if (file == null) return;
    await _runScan(filePath: file.path);
  }

  Future<void> _runScan({String? filePath, String? ocrText}) async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final lang = ref.read(localeProvider).languageCode;
      final res = await ref.read(apiClientProvider).scanMedicine(
            filePath: filePath,
            ocrText: ocrText,
            language: lang,
          );
      if (res['needs_manual_input'] == true) {
        // The server could not read the photo; never show a guessed medicine.
        if (mounted) {
          setState(() => _error = (res['notice'] ??
                  'Could not read this photo. Please type the label text below.')
              .toString());
        }
        return;
      }
      if (mounted) {
        Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => MedicineResultScreen(resultData: res),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = 'Scan failed: $e');
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(loc.scanMedicine)),
      body: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              padding: const EdgeInsetsDirectional.all(24),
              decoration: BoxDecoration(
                color: AppTheme.softMint,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                    color: AppTheme.primaryTeal.withOpacity(0.35), width: 1.5),
              ),
              child: Column(
                children: [
                  const Icon(Icons.qr_code_scanner_rounded,
                      size: 64, color: AppTheme.primaryTeal),
                  const SizedBox(height: 12),
                  Text(
                    loc.scanMedicine,
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    loc.scanMedicineSub,
                    style: const TextStyle(color: Colors.black54),
                  ),
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: _loading
                              ? null
                              : () => _pickAndScan(ImageSource.camera),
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
                              : () => _pickAndScan(ImageSource.gallery),
                          icon: const Icon(Icons.photo_library_rounded),
                          label: Text(loc.pickGallery),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            TextField(
              controller: _labelTextCtrl,
              maxLines: 3,
              decoration: const InputDecoration(
                labelText: 'Or type medicine name / strip text',
                hintText: 'e.g. Augmentin 625mg EXP: 11/2027',
              ),
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: _loading || _labelTextCtrl.text.trim().isEmpty
                  ? null
                  : () => _runScan(ocrText: _labelTextCtrl.text),
              child: _loading
                  ? const SizedBox(
                      height: 22,
                      width: 22,
                      child: CircularProgressIndicator(
                          color: Colors.white, strokeWidth: 2),
                    )
                  : Text(loc.scanMedicine),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                'Panadol 500mg EXP: 10/2028',
                'Augmentin 625mg EXP: 11/2027',
                'Risek 20mg EXP: 06/2028',
              ]
                  .map(
                    (sample) => ActionChip(
                      label: Text(sample.split(' ').first),
                      onPressed: _loading
                          ? null
                          : () {
                              _labelTextCtrl.text = sample;
                              _runScan(ocrText: sample);
                            },
                    ),
                  )
                  .toList(),
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(_error!, style: const TextStyle(color: AppTheme.dangerRed)),
            ],
            const SizedBox(height: 20),
            const DisclaimerBanner(),
          ],
        ),
      ),
    );
  }
}
