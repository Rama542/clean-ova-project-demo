import 'package:flutter/material.dart';
import 'package:google_sign_in/google_sign_in.dart';

import 'screens/jobs_screen.dart';
import 'screens/login_screen.dart';
import 'services/cleanova_api.dart';

const brand = Color(0xFF0891B2);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await GoogleSignIn.instance.initialize(
    // The *Web* OAuth client ID — makes Google include an idToken the backend can verify.
    serverClientId: const String.fromEnvironment('GOOGLE_SERVER_CLIENT_ID'),
  );
  final signedIn = await CleanovaApi.isSignedIn();
  runApp(CleanovaCompanion(signedIn: signedIn));
}

class CleanovaCompanion extends StatelessWidget {
  const CleanovaCompanion({super.key, required this.signedIn});
  final bool signedIn;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Cleanova Partner',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: brand),
        useMaterial3: true,
        filledButtonTheme: FilledButtonThemeData(
          style: FilledButton.styleFrom(
            minimumSize: const Size.fromHeight(56),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
        ),
      ),
      home: signedIn ? const JobsScreen() : const LoginScreen(),
    );
  }
}

void showError(BuildContext context, Object e) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
    content: Text(e is String ? e : CleanovaApi.errorMessage(e)),
    backgroundColor: Colors.red.shade700,
    behavior: SnackBarBehavior.floating,
  ));
}

void showSuccess(BuildContext context, String msg) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(
    content: Text(msg),
    backgroundColor: Colors.green.shade700,
    behavior: SnackBarBehavior.floating,
  ));
}
