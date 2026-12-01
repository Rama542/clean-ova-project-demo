import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../services/cleanova_api.dart';
import 'login_screen.dart';
import 'partner_otp_screen.dart';

class JobsScreen extends StatelessWidget {
  const JobsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('My jobs', style: TextStyle(fontWeight: FontWeight.w800)),
          actions: [
            TextButton(
              onPressed: () async {
                await CleanovaApi.signOut();
                await GoogleSignIn.instance.signOut();
                if (context.mounted) {
                  Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const LoginScreen()));
                }
              },
              child: const Text('Sign out'),
            ),
          ],
          bottom: const TabBar(tabs: [Tab(text: 'Upcoming'), Tab(text: 'In Progress'), Tab(text: 'Completed')]),
        ),
        body: const TabBarView(children: [
          _JobList(status: 'upcoming'),
          _JobList(status: 'in_progress'),
          _JobList(status: 'completed'),
        ]),
      ),
    );
  }
}

class _JobList extends StatefulWidget {
  const _JobList({required this.status});
  final String status;
  @override
  State<_JobList> createState() => _JobListState();
}

class _JobListState extends State<_JobList> {
  late Future<List<Map<String, dynamic>>> _future = CleanovaApi.jobs(widget.status);

  Future<void> _refresh() async {
    setState(() => _future = CleanovaApi.jobs(widget.status));
    await _future;
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder(
      future: _future,
      builder: (context, snap) {
        if (snap.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
        if (snap.hasError) {
          return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(CleanovaApi.errorMessage(snap.error!)),
            TextButton(onPressed: _refresh, child: const Text('Retry')),
          ]));
        }
        final jobs = snap.data!;
        return RefreshIndicator(
          onRefresh: _refresh,
          child: jobs.isEmpty
              ? ListView(children: const [SizedBox(height: 120), Center(child: Text('☕  Nothing here right now'))])
              : ListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: jobs.length,
                  itemBuilder: (_, i) {
                    final j = jobs[i];
                    return Card(
                      margin: const EdgeInsets.only(bottom: 12),
                      child: ListTile(
                        contentPadding: const EdgeInsets.all(16),
                        title: Text('${j['time_slot']} · ${j['car_type']} · ${j['service_type']} wash',
                            style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text('${j['booking_date']} · #${j['booking_code']}\n📍 ${j['address']}'),
                        isThreeLine: true,
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () async {
                          await Navigator.of(context).push(MaterialPageRoute(builder: (_) => PartnerOtpScreen(job: j)));
                          _refresh();
                        },
                      ),
                    );
                  },
                ),
        );
      },
    );
  }
}

