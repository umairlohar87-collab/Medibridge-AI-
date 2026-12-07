import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/constants/app_constants.dart';
import '../../core/providers/app_providers.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';

class EmergencyHubScreen extends ConsumerStatefulWidget {
  const EmergencyHubScreen({super.key});

  @override
  ConsumerState<EmergencyHubScreen> createState() => _EmergencyHubScreenState();
}

class _EmergencyHubScreenState extends ConsumerState<EmergencyHubScreen> {
  List<Map<String, dynamic>> _hotlines = AppConstants.pakistanEmergencyHotlines;
  List<Map<String, dynamic>> _personal = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final lang = ref.read(localeProvider).languageCode;
    final data = await ref.read(apiClientProvider).fetchEmergencyHub(lang);
    if (mounted) {
      setState(() {
        _hotlines =
            (data['hotlines'] as List?)?.cast<Map<String, dynamic>>() ??
                AppConstants.pakistanEmergencyHotlines;
        _personal = (data['personal_contacts'] as List?)
                ?.cast<Map<String, dynamic>>() ??
            [];
      });
    }
  }

  Future<void> _addContactDialog() async {
    final nameCtrl = TextEditingController();
    final relCtrl = TextEditingController(text: 'Family');
    final phoneCtrl = TextEditingController();

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Personal Emergency Contact'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
                controller: nameCtrl,
                decoration: const InputDecoration(labelText: 'Name')),
            const SizedBox(height: 8),
            TextField(
                controller: relCtrl,
                decoration: const InputDecoration(labelText: 'Relation')),
            const SizedBox(height: 8),
            TextField(
                controller: phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Phone Number')),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Cancel')),
          ElevatedButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Save')),
        ],
      ),
    );
    if (ok == true &&
        nameCtrl.text.trim().isNotEmpty &&
        phoneCtrl.text.trim().isNotEmpty) {
      await ref.read(apiClientProvider).addEmergencyContact(
            name: nameCtrl.text.trim(),
            relation: relCtrl.text.trim(),
            phoneNumber: phoneCtrl.text.trim(),
          );
      _load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(loc.emergencyHub)),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _addContactDialog,
        icon: const Icon(Icons.person_add_alt_1_rounded),
        label: const Text('Add Contact'),
      ),
      body: ListView(
        padding: const EdgeInsetsDirectional.all(16),
        children: [
          Text(
            'Pakistan National Emergency Services',
            style: Theme.of(context)
                .textTheme
                .titleMedium
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 10),
          ..._hotlines.map((h) {
            final phone = (h['phone'] ?? '').toString();
            return Card(
              margin: const EdgeInsetsDirectional.only(bottom: 10),
              child: ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFFEE2E2),
                  child: Icon(Icons.emergency, color: AppTheme.dangerRed),
                ),
                title: Text(h['name'] ?? '',
                    style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('${h['category'] ?? ''} • $phone'),
                trailing: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.dangerRed,
                    minimumSize: const Size(90, 42),
                  ),
                  onPressed: () => launchUrl(Uri.parse('tel:$phone')),
                  icon: const Icon(Icons.call, size: 18),
                  label: Text(loc.callNow),
                ),
              ),
            );
          }),
          if (_personal.isNotEmpty) ...[
            const SizedBox(height: 16),
            Text(
              'Personal Emergency Contacts',
              style: Theme.of(context)
                  .textTheme
                  .titleMedium
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            ..._personal.map((c) {
              final phone = (c['phone_number'] ?? '').toString();
              return Card(
                child: ListTile(
                  leading: const Icon(Icons.contact_phone,
                      color: AppTheme.primaryTeal),
                  title: Text(c['name'] ?? ''),
                  subtitle: Text('${c['relation'] ?? ''} • $phone'),
                  trailing: IconButton(
                    icon: const Icon(Icons.call, color: AppTheme.primaryTeal),
                    onPressed: () => launchUrl(Uri.parse('tel:$phone')),
                  ),
                ),
              );
            }),
          ],
        ],
      ),
    );
  }
}
