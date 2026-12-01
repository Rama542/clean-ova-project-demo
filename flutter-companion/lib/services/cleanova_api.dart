import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Thin client for the Cleanova Node.js API — the same endpoints the React Native apps use.
/// Configure at build time (no keys in source):
///   flutter run --dart-define=API_URL=http://192.168.1.20:5000 --dart-define=GOOGLE_SERVER_CLIENT_ID=xxx.apps.googleusercontent.com
class CleanovaApi {
  static const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://10.0.2.2:5000');
  static const _storage = FlutterSecureStorage();
  static const _tokenKey = 'cleanova_staff_jwt';

  static final Dio client = Dio(BaseOptions(
    baseUrl: '$apiUrl/api',
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 60),
  ))
    ..interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final jwt = await _storage.read(key: _tokenKey);
        if (jwt != null) options.headers['Authorization'] = 'Bearer $jwt';
        handler.next(options);
      },
      onError: (e, handler) async {
        if (e.response?.statusCode == 401) await _storage.delete(key: _tokenKey);
        handler.next(e);
      },
    ));

  /// Human-readable message from any API error.
  static String errorMessage(Object e) {
    if (e is DioException) {
      final data = e.response?.data;
      if (data is Map && data['error'] != null) return data['error'] as String;
      if (e.type == DioExceptionType.connectionError || e.type == DioExceptionType.connectionTimeout) {
        return 'No internet connection or server unreachable.';
      }
    }
    return 'Something went wrong, please try again.';
  }

  static Future<bool> isSignedIn() async => (await _storage.read(key: _tokenKey)) != null;
  static Future<void> signOut() => _storage.delete(key: _tokenKey);

  /// Exchange a Google ID token for a Cleanova staff JWT.
  static Future<Map<String, dynamic>> signInWithGoogle(String idToken) async {
    final res = await client.post('/auth/google', data: {'id_token': idToken, 'role': 'staff'});
    await _storage.write(key: _tokenKey, value: res.data['token'] as String);
    return Map<String, dynamic>.from(res.data['user'] as Map);
  }

  /// status: upcoming | in_progress | completed
  static Future<List<Map<String, dynamic>>> jobs(String status) async {
    final res = await client.get('/staff/jobs', queryParameters: {'status': status});
    return (res.data['jobs'] as List).map((j) => Map<String, dynamic>.from(j as Map)).toList();
  }

  /// Verify the customer's 4-digit in-app start OTP.
  static Future<Response> verifyPartnerOtp(int bookingId, String otp) {
    return client.post('/partner/verify-otp', data: {'booking_id': bookingId, 'entered_otp': otp});
  }

  /// Multipart upload of exactly 4 before/after photos (backend streams them to Cloudflare R2).
  static Future<Response> uploadInspectionPhotos(int bookingId, String phase, List<String> paths) async {
    final formData = FormData.fromMap({
      'booking_id': bookingId,
      'phase': phase, // 'before' or 'after'
      'photos': [
        for (var i = 0; i < paths.length; i++)
          await MultipartFile.fromFile(paths[i], filename: '$phase-${i + 1}.jpg', contentType: DioMediaType('image', 'jpeg')),
      ],
    });
    return client.post('/upload-photos', data: formData);
  }

  static Future<Response> completeJob(int bookingId, String remarks) {
    return client.post('/complete-job', data: {'booking_id': bookingId, 'remarks': remarks});
  }
}
