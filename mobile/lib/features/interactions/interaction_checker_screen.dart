import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/app_providers.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/disclaimer_banner.dart';

class InteractionCheckerScreen extends ConsumerStatefulWidget {
  const InteractionCheckerScreen({super.key});

  @override
  ConsumerState<InteractionCheckerScreen> createState() =>
      _InteractionCheckerScreenState();
}

class _InteractionCheckerScreenState
    extends ConsumerState<InteractionCheckerScreen> {
  final TextEditingController _medCtrl = TextEditingController();
  final List<String> _selected = ['Brufen 400mg', 'Disprin 300mg'];
  bool _loading = false;
  Map<String, dynamic>? _result;

  @override
  void dispose() {
    _medCtrl.dispose();
    super.dispose();
  }

  Future<void> _check() async {
    if (_selected.length < 2) return;
    setState(() => _loading = true);
    try {
      final lang = ref.read(localeProvider).languageCode;
      final res = await ref
          .read(apiClientProvider)
          .checkInteractions(_selected, lang);
      if (mounted) setState(() => _result = res);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);
    final findings = (_result?['interactions'] as List?) ?? [];

    return Scaffold(
      appBar: AppBar(title: Text(loc.drugInteractions)),
      body: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _medCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Add medicine name',
                      hintText: 'e.g. Ciproxin, Cac-1000 Plus',
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  onPressed: () {
                    final v = _medCtrl.text.trim();
                    if (v.isNotEmpty && !_selected.contains(v)) {
                      setState(() {
                        _selected.add(v);
                        _medCtrl.clear();
                      });
                    }
                  },
                  child: const Icon(Icons.add),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: _selected
                  .map(
                    (med) => Chip(
                      label: Text(med),
                      onDeleted: () => setState(() => _selected.remove(med)),
                    ),
                  )
                  .toList(),
            ),
            const SizedBox(height: 12),
            ElevatedButton.icon(
              onPressed: _selected.length >= 2 && !_loading ? _check : null,
              icon: const Icon(Icons.compare_arrows_rounded),
              label: Text(loc.drugInteractions),
            ),
            if (_loading)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: LinearProgressIndicator(),
              ),
            if (_result != null) ...[
              const SizedBox(height: 16),
              Card(
                color: (_result!['has_conflicts'] == true)
                    ? AppTheme.dangerRed.withOpacity(0.08)
                    : AppTheme.safeGreen.withOpacity(0.08),
                child: Padding(
                  padding: const EdgeInsetsDirectional.all(14),
                  child: Text(
                    (_result!['summary'] ?? '').toString(),
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              ...findings.map((raw) {
                final f = Map<String, dynamic>.from(raw as Map);
                final sev = (f['severity'] ?? 'mild').toString();
                final color = sev == 'severe'
                    ? AppTheme.dangerRed
                    : sev == 'moderate'
                        ? AppTheme.warningAmber
                        : AppTheme.primaryTeal;
                return Card(
                  margin: const EdgeInsetsDirectional.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsetsDirectional.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Chip(
                              backgroundColor: color.withOpacity(0.14),
                              label: Text(sev.toUpperCase(),
                                  style: TextStyle(
                                      color: color,
                                      fontWeight: FontWeight.bold)),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                '${f['medicine_a']} + ${f['medicine_b']}',
                                style: const TextStyle(
                                    fontWeight: FontWeight.bold),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(f['description'] ?? ''),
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
