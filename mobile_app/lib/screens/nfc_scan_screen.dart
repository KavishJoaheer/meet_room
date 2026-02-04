import 'dart:io' show Platform;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';
import 'package:http/http.dart' as http;
import '../state/auth_provider.dart';
import '../models/booking.dart';
import '../services/api_service.dart';
import '../services/nfc_service.dart';
import '../config/api_config.dart';

class NfcScanScreen extends StatefulWidget {
  final Booking booking;

  const NfcScanScreen({super.key, required this.booking});

  @override
  State<NfcScanScreen> createState() => _NfcScanScreenState();
}

class _NfcScanScreenState extends State<NfcScanScreen> with WidgetsBindingObserver {
  final NfcService _nfcService = NfcService();
  final ApiService _apiService = ApiService();
  bool _isScanning = false;
  bool _isProcessing = false;
  String? _statusMessage;
  Color? _statusColor;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _checkNfcAvailability();
    // Check for a pending NFC tag immediately when screen opens
    // This handles the case where user scanned before tapping "Scan NFC Tag"
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkForPendingTag();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    // When app comes back to foreground (e.g. after selecting "Meeting Room Booking" in "Open With"),
    // check for pending NFC tag after a short delay so Android has time to deliver the intent.
    if (state == AppLifecycleState.resumed) {
      Future.delayed(const Duration(milliseconds: 400), () {
        if (!mounted) return;
        _checkForPendingTag();
      });
    }
  }

  /// Check if there's a pending NFC tag (e.g. after user selected our app in "Open With").
  /// This is the main path for first-time scan: tap Scan -> Open With -> select app -> we resume and get tag here.
  /// If _scanAndCheckIn() is waiting (timed out), this will process the tag instead.
  Future<void> _checkForPendingTag() async {
    print('[NFC_SCREEN] _checkForPendingTag called: _isScanning=$_isScanning, _isProcessing=$_isProcessing');
    
    // If already processing, don't check (avoid duplicate processing)
    // But if we're just scanning (waiting for tag), we can still check and process
    if (_isProcessing) {
      print('[NFC_SCREEN] ⚠️ Already processing, skipping pending tag check');
      return;
    }
    
    try {
      // On Android, check if there's a tag waiting from the intent (user just selected "Meeting Room Booking")
      if (Platform.isAndroid) {
        const platform = MethodChannel('com.example.meet_room_app/nfc');
        print('[NFC_SCREEN] Checking for pending NFC tag...');
        final pendingTag = await platform.invokeMethod<String>('getPendingNfcTag');
        print('[NFC_SCREEN] getPendingNfcTag result: $pendingTag');
        
        if (pendingTag != null && pendingTag.isNotEmpty && mounted) {
          // Found a pending tag - process it (first-time flow: Open With -> select app -> we get tag here)
          print('[NFC_SCREEN] ✅ Found pending tag: $pendingTag - Processing now');
          // Reset scanning state since we found the tag
          setState(() {
            _isScanning = false;
            _statusMessage = 'Processing…';
            _statusColor = Colors.blue;
          });
          // Process the tag - _processNfcTag will set _isProcessing = true
          await _processNfcTag(pendingTag.trim());
        } else {
          print('[NFC_SCREEN] No pending tag found');
        }
      }
    } catch (e, stackTrace) {
      print('[NFC_SCREEN] ❌ Error checking pending tag: $e');
      print('[NFC_SCREEN] Stack trace: $stackTrace');
    }
  }

  /// Process the NFC tag (extracted from _scanAndCheckIn to reuse).
  /// Only one processing run at a time (e.g. avoid double process when both
  /// lifecycle and waitForNfcTag deliver the same tag).
  Future<void> _processNfcTag(String nfcTagId) async {
    print('[NFC_SCREEN] _processNfcTag called: tag=$nfcTagId, booking=${widget.booking.id}, mounted=$mounted, _isProcessing=$_isProcessing');
    
    if (nfcTagId.isEmpty) {
      print('[NFC_SCREEN] ❌ Empty NFC tag ID');
      return;
    }
    if (!mounted) {
      print('[NFC_SCREEN] ❌ Widget not mounted');
      return;
    }
    if (_isProcessing) {
      print('[NFC_SCREEN] ⚠️ Already processing, skipping duplicate call');
      return;
    }
    
    print('[NFC_SCREEN] ✅ Starting processing: setting _isProcessing=true');
    _isProcessing = true;

    if (!mounted) {
      print('[NFC_SCREEN] ❌ Widget unmounted after setting _isProcessing');
      _isProcessing = false;
      return;
    }
    
    print('[NFC_SCREEN] Setting UI state to "Processing…"');
    setState(() {
      _isScanning = false;
      _statusMessage = 'Processing…';
      _statusColor = Colors.blue;
    });

    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    print('[NFC_SCREEN] Got auth provider: authenticated=${authProvider.isAuthenticated}, hasToken=${authProvider.token != null}');
    
    Map<String, dynamic>? response;
    try {
      print('[NFC_SCREEN] Setting API token and calling scanNfc(bookingId=${widget.booking.id}, nfcTagId=$nfcTagId)');
      _apiService.setToken(authProvider.token);
      final startTime = DateTime.now();
      response = await _apiService.scanNfc(widget.booking.id, nfcTagId);
      final duration = DateTime.now().difference(startTime);
      print('[NFC_SCREEN] ✅ API call completed in ${duration.inMilliseconds}ms: response=$response');
    } catch (e, stackTrace) {
      print('[NFC_SCREEN] ❌ API call failed: $e');
      print('[NFC_SCREEN] Stack trace: $stackTrace');
      if (!mounted) {
        print('[NFC_SCREEN] Widget unmounted during error handling');
        _isProcessing = false;
        return;
      }
      final errorMsg = e.toString().replaceFirst(RegExp(r'^Exception:\s*'), '');
      print('[NFC_SCREEN] Setting error state: $errorMsg');
      setState(() {
        _isProcessing = false;
        _statusMessage = errorMsg;
        _statusColor = Colors.red;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(errorMsg),
          backgroundColor: Colors.red,
          duration: const Duration(seconds: 4),
        ),
      );
      return;
    }

    if (!mounted) {
      print('[NFC_SCREEN] ❌ Widget unmounted after API call');
      _isProcessing = false;
      return;
    }

    print('[NFC_SCREEN] Processing API response: $response');
    
    // Handle backend response (response is guaranteed non-null if we reach here)
    final error = response['error'] as String?;
    if (error != null) {
      print('[NFC_SCREEN] ❌ Backend returned error: $error');
      setState(() {
        _isProcessing = false;
        _statusMessage = error;
        _statusColor = Colors.red;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(error),
          backgroundColor: Colors.red,
          duration: const Duration(seconds: 4),
        ),
      );
      return;
    }

    // Success: use backend message directly
    final backendMessage = response['message'] as String?;
    final String successMessage = backendMessage ?? 'Operation completed successfully';
    print('[NFC_SCREEN] ✅ Success! Message: $successMessage');

    setState(() {
      _isProcessing = false;
      _statusMessage = successMessage;
      _statusColor = Colors.green;
    });

    // Show confirmation UI first; navigation only after that
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.check_circle, color: Colors.white),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                successMessage,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
        backgroundColor: Colors.green,
        duration: const Duration(seconds: 3),
      ),
    );

    // Navigate back only after user has seen the success message
    Future.delayed(const Duration(seconds: 3), () {
      if (mounted) {
        Navigator.pop(context, true);
      }
    });
  }

  Future<void> _checkNfcAvailability() async {
    final isAvailable = await _nfcService.isAvailable();
    if (!isAvailable && mounted) {
      setState(() {
        _statusMessage = 'NFC is not available on this device';
        _statusColor = Colors.orange;
      });
      return;
    }
    
    // Verify backend is reachable
    try {
      final authProvider = Provider.of<AuthProvider>(context, listen: false);
      _apiService.setToken(authProvider.token);
      
      // Try a simple health check
      final response = await http.get(
        Uri.parse('${ApiConfig.baseUrl.replaceAll('/api', '')}/api/health'),
      ).timeout(const Duration(seconds: 5));
      
      if (response.statusCode != 200) {
        if (mounted) {
          setState(() {
            _statusMessage = 'Backend server is not responding. Please check if the server is running.';
            _statusColor = Colors.orange;
          });
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _statusMessage = 'Cannot reach backend server. Please check your connection and server status.';
          _statusColor = Colors.orange;
        });
      }
    }
  }

  Future<void> _scanAndCheckIn() async {
    print('[NFC_SCREEN] _scanAndCheckIn called: _isScanning=$_isScanning, _isProcessing=$_isProcessing');
    
    if (_isScanning || _isProcessing) {
      print('[NFC_SCREEN] ⚠️ Already scanning or processing, skipping');
      return;
    }

    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (!authProvider.isAuthenticated || authProvider.token == null) {
      print('[NFC_SCREEN] ❌ Not authenticated');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Please log in first'), backgroundColor: Colors.red),
        );
      }
      return;
    }

    // 1) Disable button and show "Scanning NFC tag…"
    if (!mounted) {
      print('[NFC_SCREEN] ❌ Widget not mounted');
      return;
    }
    
    print('[NFC_SCREEN] Setting UI to scanning state');
    setState(() {
      _isScanning = true;
      _statusMessage = 'Scanning NFC tag…';
      _statusColor = Colors.blue;
    });

    String nfcTagId;
    try {
      print('[NFC_SCREEN] Calling _nfcService.scanNfcTag()...');
      final scanStartTime = DateTime.now();
      // 2) MUST await scan result — do not navigate or pop before this completes
      nfcTagId = await _nfcService.scanNfcTag();
      final scanDuration = DateTime.now().difference(scanStartTime);
      print('[NFC_SCREEN] ✅ NFC tag scanned in ${scanDuration.inMilliseconds}ms: $nfcTagId');
    } on NfcException catch (e) {
      print('[NFC_SCREEN] ❌ NFCException: ${e.message}');
      if (!mounted) return;
      // Reset both scanning and processing flags on error
      _isScanning = false;
      _isProcessing = false;
      setState(() {
        _statusMessage = e.message;
        _statusColor = Colors.red;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.message),
          backgroundColor: Colors.red,
          duration: const Duration(seconds: 4),
        ),
      );
      // After timeout error, check if there's a pending tag (user might have selected app after timeout)
      print('[NFC_SCREEN] After timeout, checking for pending tag...');
      Future.delayed(const Duration(milliseconds: 500), () {
        if (mounted && !_isProcessing) {
          _checkForPendingTag();
        }
      });
      return;
    } catch (e) {
      print('[NFC_SCREEN] ❌ Exception during scan: $e');
      if (!mounted) return;
      final msg = e.toString().replaceFirst(RegExp(r'^Exception:\s*'), '');
      // Reset both scanning and processing flags on error
      _isScanning = false;
      _isProcessing = false;
      setState(() {
        _statusMessage = msg;
        _statusColor = Colors.red;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(msg), backgroundColor: Colors.red, duration: const Duration(seconds: 4)),
      );
      return;
    }

    if (nfcTagId.isEmpty) {
      print('[NFC_SCREEN] ❌ Empty NFC tag ID from scan');
      return;
    }
    if (!mounted) {
      print('[NFC_SCREEN] ❌ Widget unmounted after scan');
      return;
    }

    print('[NFC_SCREEN] Calling _processNfcTag with tag: $nfcTagId');
    // 3) Process the NFC tag
    await _processNfcTag(nfcTagId);
  }

  @override
  Widget build(BuildContext context) {
    final roomName = widget.booking.roomName ?? 'Room';
    return Scaffold(
      appBar: AppBar(
        title: Text('NFC Scan - $roomName'),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '${widget.booking.roomName ?? 'Room'} · ${widget.booking.startTime} - ${widget.booking.endTime}',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Colors.grey[600]),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 20),
              Icon(
                Icons.nfc,
                size: 100,
                color: _isScanning || _isProcessing
                    ? Colors.blue
                    : Colors.grey[400],
              ),
              const SizedBox(height: 20),
              Text(
                _isScanning
                    ? 'Scanning NFC tag…'
                    : _isProcessing
                        ? 'Processing…'
                        : 'Tap to Scan NFC',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
              ),
              if (_isScanning || _isProcessing)
                const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child: SizedBox(
                    width: 28,
                    height: 28,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                ),
              const SizedBox(height: 12),
              if (_statusMessage != null)
                Container(
                  padding: const EdgeInsets.all(12),
                  margin: const EdgeInsets.symmetric(vertical: 8),
                  decoration: BoxDecoration(
                    color: _statusColor?.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: _statusColor ?? Colors.grey,
                      width: 2,
                    ),
                  ),
                  child: Text(
                    _statusMessage!,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: _statusColor,
                      fontWeight: FontWeight.w600,
                      fontSize: 14,
                    ),
                  ),
                ),
              const SizedBox(height: 20),
              ElevatedButton.icon(
                onPressed: (_isScanning || _isProcessing) ? null : _scanAndCheckIn,
                icon: Icon(_isScanning || _isProcessing
                    ? Icons.hourglass_empty
                    : Icons.nfc,
                    size: 20),
                label: Text(_isScanning
                    ? 'Scanning...'
                    : _isProcessing
                        ? 'Processing...'
                        : 'Scan NFC Tag'),
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 24,
                    vertical: 12,
                  ),
                  minimumSize: const Size(180, 44),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                Platform.isAndroid
                    ? 'Instructions:\n1. Tap "Scan NFC Tag" below\n2. Hold your device near the room\'s NFC tag\n3. When "Complete action using" appears, tap "Meeting Room Booking" then "Just once"\n4. Wait for confirmation'
                    : 'Instructions:\n1. Tap the button above\n2. Hold your device near the NFC tag\n3. Wait for confirmation',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.grey[600], fontSize: 13),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
