import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/providers/app_providers.dart';
import '../../core/theme/app_theme.dart';
import '../../l10n/app_localizations.dart';

class NearbyCareScreen extends ConsumerStatefulWidget {
  const NearbyCareScreen({super.key});

  @override
  ConsumerState<NearbyCareScreen> createState() => _NearbyCareScreenState();
}

class _NearbyCareScreenState extends ConsumerState<NearbyCareScreen> {
  String _selectedType = 'all';
  bool _loading = true;
  List<Map<String, dynamic>> _places = [];

  @override
  void initState() {
    super.initState();
    _loadNearby();
  }

  Future<void> _loadNearby() async {
    setState(() => _loading = true);
    double lat = 24.8607;
    double lng = 67.0011;
    try {
      final perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.always ||
          perm == LocationPermission.whileInUse) {
        final pos = await Geolocator.getCurrentPosition();
        lat = pos.latitude;
        lng = pos.longitude;
      }
    } catch (_) {}

    try {
      final list = await ref
          .read(apiClientProvider)
          .fetchNearbyCare(lat: lat, lng: lng, type: _selectedType);
      if (mounted) setState(() => _places = list);
    } catch (_) {
      // Offline fallback list
      if (mounted) {
        setState(() {
          _places = [
            {
              'name': 'Aga Khan University Hospital',
              'type': 'hospital',
              'address': 'Stadium Road, Karachi',
              'phone': '+92-21-111-911-911',
              'distance_km': 4.2,
            },
            {
              'name': 'Dvago Pharmacy — Clifton',
              'type': 'pharmacy',
              'address': 'Block 4 Clifton, Karachi',
              'phone': '+92-21-111-138-246',
              'distance_km': 2.8,
            },
          ];
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(loc.nearbyCare)),
      body: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsetsDirectional.symmetric(
                horizontal: 16, vertical: 10),
            child: Row(
              children: ['all', 'hospital', 'pharmacy', 'doctor'].map((t) {
                return Padding(
                  padding: const EdgeInsetsDirectional.only(end: 8),
                  child: ChoiceChip(
                    label: Text(t.toUpperCase()),
                    selected: _selectedType == t,
                    onSelected: (_) {
                      setState(() => _selectedType = t);
                      _loadNearby();
                    },
                  ),
                );
              }).toList(),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : ListView.builder(
                    padding: const EdgeInsetsDirectional.all(16),
                    itemCount: _places.length,
                    itemBuilder: (ctx, i) {
                      final p = _places[i];
                      final phone = (p['phone'] ?? '').toString();
                      return Card(
                        margin: const EdgeInsetsDirectional.only(bottom: 10),
                        child: ListTile(
                          leading: CircleAvatar(
                            backgroundColor: AppTheme.softMint,
                            child: Icon(
                              p['type'] == 'pharmacy'
                                  ? Icons.local_pharmacy
                                  : p['type'] == 'doctor'
                                      ? Icons.medical_information
                                      : Icons.local_hospital,
                              color: AppTheme.primaryTeal,
                            ),
                          ),
                          title: Text(p['name'] ?? '',
                              style:
                                  const TextStyle(fontWeight: FontWeight.bold)),
                          subtitle: Text(
                              '${p['address'] ?? ''}\n${p['distance_km'] ?? '-'} km away'),
                          isThreeLine: true,
                          trailing: phone.isNotEmpty
                              ? IconButton(
                                  icon: const Icon(Icons.call,
                                      color: AppTheme.primaryTeal),
                                  onPressed: () =>
                                      launchUrl(Uri.parse('tel:$phone')),
                                )
                              : null,
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
