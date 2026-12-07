import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/app_providers.dart';
import '../../core/services/notification_service.dart';
import '../../core/storage/offline_cache_service.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';

class RemindersScreen extends ConsumerStatefulWidget {
  const RemindersScreen({super.key});

  @override
  ConsumerState<RemindersScreen> createState() => _RemindersScreenState();
}

class _RemindersScreenState extends ConsumerState<RemindersScreen> {
  List<Map<String, dynamic>> _reminders = [];

  @override
  void initState() {
    super.initState();
    _loadReminders();
  }

  void _loadReminders() {
    setState(() {
      _reminders = OfflineCacheService.getLocalReminders();
    });
  }

  Future<void> _addReminderDialog() async {
    final nameCtrl = TextEditingController();
    final doseCtrl = TextEditingController(text: '1 tablet after meal');
    final timeCtrl = TextEditingController(text: '08:00');

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('New Medicine Reminder'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(labelText: 'Medicine Name'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: doseCtrl,
              decoration: const InputDecoration(labelText: 'Dosage Note'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: timeCtrl,
              decoration: const InputDecoration(labelText: 'Time (HH:MM)'),
            ),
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

    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await ref.read(apiClientProvider).createReminder(
            medicineName: nameCtrl.text.trim(),
            dosageText: doseCtrl.text.trim(),
            scheduleTimes: [timeCtrl.text.trim()],
            durationDays: 5,
          );
      await NotificationService.scheduleDailyMedicineReminder(
        id: nameCtrl.text.hashCode.abs() % 100000,
        medicineName: nameCtrl.text.trim(),
        dosageText: doseCtrl.text.trim(),
        hhmm: timeCtrl.text.trim(),
      );
      _loadReminders();
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(loc.reminders)),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _addReminderDialog,
        icon: const Icon(Icons.alarm_add_rounded),
        label: Text(loc.setReminder),
      ),
      body: _reminders.isEmpty
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.alarm_off_rounded,
                        size: 56, color: Colors.black38),
                    const SizedBox(height: 12),
                    Text(loc.remindersSub,
                        style: const TextStyle(color: Colors.black54)),
                  ],
                ),
              ),
            )
          : ListView.builder(
              padding: const EdgeInsetsDirectional.all(16),
              itemCount: _reminders.length,
              itemBuilder: (ctx, i) {
                final rem = _reminders[i];
                final times = ((rem['schedule_times'] as List?) ?? [])
                    .map((e) => e.toString())
                    .join(', ');
                return Card(
                  margin: const EdgeInsetsDirectional.only(bottom: 10),
                  child: ListTile(
                    leading: const CircleAvatar(
                      backgroundColor: AppTheme.softMint,
                      child: Icon(Icons.alarm, color: AppTheme.primaryTeal),
                    ),
                    title: Text(rem['medicine_name'] ?? '',
                        style: const TextStyle(fontWeight: FontWeight.bold)),
                    subtitle: Text('${rem['dosage_text'] ?? ''}\nTimes: $times'),
                    isThreeLine: true,
                    trailing: IconButton(
                      icon: const Icon(Icons.delete_outline,
                          color: AppTheme.dangerRed),
                      onPressed: () async {
                        await OfflineCacheService.deleteLocalReminder(
                            rem['id'].toString());
                        _loadReminders();
                      },
                    ),
                  ),
                );
              },
            ),
    );
  }
}
