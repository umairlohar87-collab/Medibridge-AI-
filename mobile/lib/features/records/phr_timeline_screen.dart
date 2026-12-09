import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/app_providers.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/disclaimer_banner.dart';

class PhrTimelineScreen extends ConsumerStatefulWidget {
  const PhrTimelineScreen({super.key});

  @override
  ConsumerState<PhrTimelineScreen> createState() => _PhrTimelineScreenState();
}

class _PhrTimelineScreenState extends ConsumerState<PhrTimelineScreen> {
  List<Map<String, dynamic>> _records = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final items = await ref.read(apiClientProvider).fetchRecords();
    if (mounted) {
      setState(() {
        _records = items;
        _loading = false;
      });
    }
  }

  Future<void> _confirmDeleteAll(AppLocalizations loc) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(loc.deleteMyData),
        content: Text(loc.deleteMyDataConfirm),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.dangerRed),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(loc.deleteMyData),
          ),
        ],
      ),
    );
    if (confirm == true) {
      final serverPurged = await ref.read(apiClientProvider).deleteMyData();
      await _load();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(serverPurged
                ? 'All personal health records purged.'
                : 'Deleted on this phone, but the server could not be reached. Try again when online.'),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(loc.healthRecords),
        actions: [
          TextButton.icon(
            onPressed: () => _confirmDeleteAll(loc),
            icon: const Icon(Icons.delete_forever, color: AppTheme.dangerRed),
            label: Text(loc.deleteMyData,
                style: const TextStyle(color: AppTheme.dangerRed)),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : ListView(
                padding: const EdgeInsetsDirectional.all(16),
                children: [
                  if (_records.isEmpty)
                    const Card(
                      child: Padding(
                        padding: EdgeInsets.all(24),
                        child: Center(
                          child: Text(
                              'No saved scans, prescriptions, or lab reports yet.'),
                        ),
                      ),
                    ),
                  ..._records.map((rec) {
                    final rType = (rec['record_type'] ?? 'scan').toString();
                    final simplified = Map<String, dynamic>.from(
                        rec['simplified_output'] ?? const {});
                    final title = simplified['medicine']?['brand_name'] ??
                        (rType == 'prescription'
                            ? 'Prescription (${(simplified['items'] as List?)?.length ?? 0} meds)'
                            : rType == 'lab'
                                ? 'Lab Report'
                                : 'Medicine Scan');
                    return Card(
                      margin: const EdgeInsetsDirectional.only(bottom: 10),
                      child: ListTile(
                        leading: Icon(
                          rType == 'prescription'
                              ? Icons.receipt_long
                              : rType == 'lab'
                                  ? Icons.biotech
                                  : Icons.medication,
                          color: AppTheme.primaryTeal,
                        ),
                        title: Text(title.toString(),
                            style:
                                const TextStyle(fontWeight: FontWeight.bold)),
                        subtitle: Text(
                            '${rType.toUpperCase()} • ${rec['created_at'] ?? ''}'),
                        trailing: IconButton(
                          icon: const Icon(Icons.delete_outline,
                              color: AppTheme.dangerRed),
                          onPressed: () async {
                            await ref
                                .read(apiClientProvider)
                                .deleteRecord(rec['id'].toString());
                            await _load();
                          },
                        ),
                      ),
                    );
                  }),
                  const SizedBox(height: 16),
                  const DisclaimerBanner(),
                ],
              ),
      ),
    );
  }
}
