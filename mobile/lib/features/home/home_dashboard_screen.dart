import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/providers/app_providers.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';
import '../../widgets/disclaimer_banner.dart';
import '../../widgets/language_switcher.dart';
import '../ecosystem/emergency_hub_screen.dart';
import '../ecosystem/nearby_care_screen.dart';
import '../interactions/interaction_checker_screen.dart';
import '../lab_report/lab_report_screen.dart';
import '../prescription/prescription_reader_screen.dart';
import '../records/phr_timeline_screen.dart';
import '../reminders/reminders_screen.dart';
import '../scanner/medicine_result_screen.dart';
import '../scanner/medicine_scanner_screen.dart';

class HomeDashboardScreen extends ConsumerStatefulWidget {
  const HomeDashboardScreen({super.key});

  @override
  ConsumerState<HomeDashboardScreen> createState() =>
      _HomeDashboardScreenState();
}

class _HomeDashboardScreenState extends ConsumerState<HomeDashboardScreen> {
  final TextEditingController _searchController = TextEditingController();
  List<Map<String, dynamic>> _searchResults = [];
  bool _searching = false;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _runSearch(String query) async {
    if (query.trim().isEmpty) {
      setState(() => _searchResults = []);
      return;
    }
    setState(() => _searching = true);
    final lang = ref.read(localeProvider).languageCode;
    final items = await ref.read(apiClientProvider).searchMedicines(query, lang);
    if (mounted) {
      setState(() {
        _searchResults = items;
        _searching = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);
    final lang = ref.watch(localeProvider).languageCode;

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const Icon(Icons.medical_services_rounded,
                color: AppTheme.primaryTeal),
            const SizedBox(width: 8),
            Text(loc.appTitle,
                style: const TextStyle(fontWeight: FontWeight.bold)),
          ],
        ),
        actions: const [
          Padding(
            padding: EdgeInsetsDirectional.only(end: 12),
            child: LanguageSwitcherPill(),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsetsDirectional.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              loc.homeGreeting,
              style: Theme.of(context)
                  .textTheme
                  .titleLarge
                  ?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _searchController,
              onChanged: _runSearch,
              decoration: InputDecoration(
                hintText: loc.searchMedicineHint,
                prefixIcon: const Icon(Icons.search),
                suffixIcon: _searchController.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear),
                        onPressed: () {
                          _searchController.clear();
                          _runSearch('');
                        },
                      )
                    : null,
              ),
            ),
            if (_searching)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 8),
                child: LinearProgressIndicator(),
              ),
            if (_searchResults.isNotEmpty) ...[
              const SizedBox(height: 8),
              Card(
                child: ListView.separated(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: _searchResults.length.clamp(0, 5),
                  separatorBuilder: (_, __) => const Divider(height: 1),
                  itemBuilder: (context, idx) {
                    final med = _searchResults[idx];
                    return ListTile(
                      leading: const Icon(Icons.medication_outlined,
                          color: AppTheme.primaryTeal),
                      title: Text(med['brand_name'] ?? ''),
                      subtitle: Text(
                          '${med['generic_name'] ?? ''} • ${med['category'] ?? ''}'),
                      trailing: med['offline'] == true
                          ? const Icon(Icons.offline_pin,
                              color: AppTheme.safeGreen, size: 18)
                          : const Icon(Icons.chevron_right),
                      onTap: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => MedicineResultScreen(
                              resultData: {
                                'medicine': {
                                  'medicine_id': med['id'],
                                  'matched': true,
                                  'brand_name': med['brand_name'],
                                  'generic_name': med['generic_name'],
                                  'manufacturer': med['manufacturer'],
                                  'drap_reg_no': med['drap_reg_no'],
                                  'category': med['category'],
                                },
                                'simplified_explanation':
                                    med['simplified_explanation'] ??
                                        {'language': lang},
                                'ocr': {
                                  'expiry': {'status': 'unknown'}
                                },
                              },
                            ),
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
            ],
            const SizedBox(height: 16),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 12,
              crossAxisSpacing: 12,
              childAspectRatio: 1.08,
              children: [
                _FeatureTile(
                  icon: Icons.document_scanner_rounded,
                  color: AppTheme.primaryTeal,
                  title: loc.scanMedicine,
                  subtitle: loc.scanMedicineSub,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                        builder: (_) => const MedicineScannerScreen()),
                  ),
                ),
                _FeatureTile(
                  icon: Icons.receipt_long_rounded,
                  color: const Color(0xFF1982C4),
                  title: loc.readPrescription,
                  subtitle: loc.readPrescriptionSub,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                        builder: (_) => const PrescriptionReaderScreen()),
                  ),
                ),
                _FeatureTile(
                  icon: Icons.biotech_rounded,
                  color: const Color(0xFF6A4C93),
                  title: loc.labReport,
                  subtitle: loc.labReportSub,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const LabReportScreen()),
                  ),
                ),
                _FeatureTile(
                  icon: Icons.compare_arrows_rounded,
                  color: AppTheme.warningAmber,
                  title: loc.drugInteractions,
                  subtitle: loc.drugInteractionsSub,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                        builder: (_) => const InteractionCheckerScreen()),
                  ),
                ),
                _FeatureTile(
                  icon: Icons.alarm_rounded,
                  color: const Color(0xFF2E7D32),
                  title: loc.reminders,
                  subtitle: loc.remindersSub,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const RemindersScreen()),
                  ),
                ),
                _FeatureTile(
                  icon: Icons.folder_shared_rounded,
                  color: const Color(0xFF0077B6),
                  title: loc.healthRecords,
                  subtitle: loc.healthRecordsSub,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                        builder: (_) => const PhrTimelineScreen()),
                  ),
                ),
                _FeatureTile(
                  icon: Icons.local_hospital_rounded,
                  color: const Color(0xFF0F766E),
                  title: loc.nearbyCare,
                  subtitle: loc.nearbyCareSub,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                        builder: (_) => const NearbyCareScreen()),
                  ),
                ),
                _FeatureTile(
                  icon: Icons.emergency_rounded,
                  color: AppTheme.dangerRed,
                  title: loc.emergencyHub,
                  subtitle: loc.emergencyHubSub,
                  onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(
                        builder: (_) => const EmergencyHubScreen()),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            const DisclaimerBanner(),
          ],
        ),
      ),
    );
  }
}

class _FeatureTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  const _FeatureTile({
    required this.icon,
    required this.color,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Container(
        padding: const EdgeInsetsDirectional.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: color.withOpacity(0.18)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.04),
              blurRadius: 8,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Container(
              padding: const EdgeInsetsDirectional.all(10),
              decoration: BoxDecoration(
                color: color.withOpacity(0.12),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: color, size: 28),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context)
                      .textTheme
                      .titleSmall
                      ?.copyWith(fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context)
                      .textTheme
                      .bodySmall
                      ?.copyWith(color: Colors.black54, fontSize: 11.5),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
