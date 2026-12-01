import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:pinput/pinput.dart';
import 'package:url_launcher/url_launcher.dart';

import '../main.dart';
import '../services/cleanova_api.dart';

/// One screen covering the full job: navigate → verify start OTP (Pinput) → 4 before photos → 4 after → complete.
class PartnerOtpScreen extends StatefulWidget {
  const PartnerOtpScreen({super.key, required this.job});
  final Map<String, dynamic> job;
  @override
  State<PartnerOtpScreen> createState() => _PartnerOtpScreenState();
}

class _PartnerOtpScreenState extends State<PartnerOtpScreen> {
  static const angles = ['Front', 'Rear', 'Left side', 'Right side'];
  late String _status = widget.job['job_status'] as String;
  late bool _hasBefore = (widget.job['before_photos'] as List?)?.isNotEmpty ?? false;
  late bool _hasAfter = (widget.job['after_photos'] as List?)?.isNotEmpty ?? false;
  final _photos = List<String?>.filled(4, null);
  final _remarks = TextEditingController();
  final _picker = ImagePicker();
  bool _busy = false;
  bool _uploadFailed = false;
  String? _otpError;

  int get _id => widget.job['id'] as int;
  String get _phase => _hasBefore ? 'after' : 'before';

  Future<void> _run(Future<void> Function() fn) async {
    setState(() => _busy = true);
    try {
      await fn();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verifyOtp(String otp) => _run(() async {
        try {
          await CleanovaApi.verifyPartnerOtp(_id, otp);
          setState(() { _status = 'in_progress'; _otpError = null; });
          if (mounted) showSuccess(context, 'OTP verified — take the before photos.');
        } catch (e) {
          setState(() => _otpError = CleanovaApi.errorMessage(e));
        }
      });

  Future<void> _capture(int i) async {
    final shot = await _picker.pickImage(source: ImageSource.camera, maxWidth: 1280, imageQuality: 70);
    if (shot != null) setState(() { _photos[i] = shot.path; _uploadFailed = false; });
  }

  Future<void> _upload() => _run(() async {
        try {
          await CleanovaApi.uploadInspectionPhotos(_id, _phase, _photos.cast<String>());
          if (!mounted) return;
          showSuccess(context, '${_phase == 'before' ? 'Before' : 'After'} photos uploaded');
          setState(() {
            if (_phase == 'before') { _hasBefore = true; } else { _hasAfter = true; }
            _photos.fillRange(0, 4, null);
          });
        } catch (e) {
          setState(() => _uploadFailed = true); // photos stay on device → "Retry Upload"
          if (mounted) showError(context, e);
        }
      });

  Future<void> _complete() => _run(() async {
        try {
          await CleanovaApi.completeJob(_id, _remarks.text);
          if (!mounted) return;
          showSuccess(context, 'Job completed — customer notified');
          Navigator.of(context).pop();
        } catch (e) {
          if (mounted) showError(context, e);
        }
      });

  @override
  Widget build(BuildContext context) {
    final j = widget.job;
    final pinTheme = PinTheme(
      width: 60, height: 68,
      textStyle: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
      decoration: BoxDecoration(border: Border.all(color: Colors.black12, width: 2), borderRadius: BorderRadius.circular(16)),
    );

    return Scaffold(
      appBar: AppBar(title: Text('#${j['booking_code']}')),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        Text('${j['time_slot']} · ${j['car_type']} · ${j['service_type']} wash',
            style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        Text('${j['customer_name']} · ${j['address']}'),
        const SizedBox(height: 12),
        Row(children: [
          Expanded(child: OutlinedButton.icon(
            icon: const Icon(Icons.navigation), label: const Text('Navigate'),
            onPressed: () => launchUrl(Uri.parse('https://www.google.com/maps/dir/?api=1&destination=${Uri.encodeComponent(j['address'] as String)}'),
                mode: LaunchMode.externalApplication),
          )),
          const SizedBox(width: 12),
          Expanded(child: OutlinedButton.icon(
            icon: const Icon(Icons.call), label: const Text('Call'),
            onPressed: () => launchUrl(Uri.parse('tel:${j['customer_phone']}')),
          )),
        ]),
        const Divider(height: 40),

        if (_status == 'assigned') ...[
          const Text('Enter the 4-digit start OTP from the customer\'s app', style: TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 16),
          Center(child: Pinput(
            length: 4,
            enabled: !_busy,
            keyboardType: TextInputType.number,
            defaultPinTheme: pinTheme,
            focusedPinTheme: pinTheme.copyBorderWith(border: Border.all(color: brand, width: 2)),
            errorPinTheme: pinTheme.copyBorderWith(border: Border.all(color: Colors.red, width: 2)),
            forceErrorState: _otpError != null,
            errorText: _otpError,
            onCompleted: _verifyOtp,
          )),
          if (_busy) const Padding(padding: EdgeInsets.all(16), child: Center(child: CircularProgressIndicator())),
        ] else if (_status == 'in_progress' && !(_hasBefore && _hasAfter)) ...[
          Text('Take 4 $_phase photos', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
          const SizedBox(height: 12),
          GridView.count(
            crossAxisCount: 2, shrinkWrap: true, physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 12, crossAxisSpacing: 12,
            children: [
              for (var i = 0; i < 4; i++)
                InkWell(
                  onTap: _busy ? null : () => _capture(i),
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: _photos[i] != null ? Colors.green : Colors.black26, width: 2),
                      image: _photos[i] != null ? DecorationImage(image: FileImage(File(_photos[i]!)), fit: BoxFit.cover) : null,
                    ),
                    alignment: Alignment.center,
                    child: _photos[i] == null ? Column(mainAxisSize: MainAxisSize.min, children: [const Icon(Icons.photo_camera, size: 36), Text(angles[i])]) : null,
                  ),
                ),
            ],
          ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _busy || _photos.contains(null) ? null : _upload,
            style: _uploadFailed ? FilledButton.styleFrom(backgroundColor: const Color(0xFF0F172A)) : null,
            child: _busy
                ? const SizedBox.square(dimension: 22, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : Text(_uploadFailed ? 'Retry Upload' : 'Upload ${_photos.where((p) => p != null).length}/4 photos'),
          ),
        ] else if (_status == 'in_progress') ...[
          TextField(controller: _remarks, maxLines: 4, decoration: const InputDecoration(labelText: 'Remarks (optional)', border: OutlineInputBorder())),
          const SizedBox(height: 16),
          FilledButton(onPressed: _busy ? null : _complete, child: const Text('Mark as completed')),
        ] else
          const Center(child: Text('✅ This job is completed', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700))),
      ]),
    );
  }
}
