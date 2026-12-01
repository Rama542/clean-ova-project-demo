import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../main.dart';
import '../services/cleanova_api.dart';
import 'jobs_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  bool _loading = false;

  Future<void> _signIn() async {
    setState(() => _loading = true);
    try {
      final account = await GoogleSignIn.instance.authenticate();
      final idToken = account.authentication.idToken;
      if (idToken == null) throw 'Google did not return an ID token. Check GOOGLE_SERVER_CLIENT_ID.';
      final staff = await CleanovaApi.signInWithGoogle(idToken);
      if (!mounted) return;
      showSuccess(context, 'Welcome, ${staff['name']}!');
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const JobsScreen()));
    } on GoogleSignInException catch (e) {
      if (e.code != GoogleSignInExceptionCode.canceled && mounted) showError(context, e.description ?? 'Google sign-in failed');
    } catch (e) {
      await GoogleSignIn.instance.signOut();
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      body: SafeArea(
        child: Column(children: [
          const Expanded(
            child: Padding(
              padding: EdgeInsets.all(28),
              child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('🧽', style: TextStyle(fontSize: 48)),
                SizedBox(height: 16),
                Text('Cleanova Partner', style: TextStyle(fontSize: 34, fontWeight: FontWeight.w800, color: Colors.white)),
                SizedBox(height: 8),
                Text('Flutter companion · same API as the React Native app', style: TextStyle(fontSize: 16, color: Colors.white70)),
              ]),
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(24, 28, 24, 24),
            decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
            child: FilledButton.icon(
              onPressed: _loading ? null : _signIn,
              icon: _loading
                  ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Icon(Icons.login),
              label: Text(_loading ? 'Signing in…' : 'Continue with Google'),
            ),
          ),
        ]),
      ),
    );
  }
}
