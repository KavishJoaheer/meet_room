import 'dart:async';
import 'dart:io' show Platform;

import 'package:flutter/services.dart';
import 'package:nfc_manager/nfc_manager.dart';

/// NFC service for meeting room check-in / check-out.
///
/// **Android:** Uses "Open with" flow. User taps "Scan NFC", holds device
/// near the tag; Android shows "Open with"; user chooses "Meeting Room
/// Booking"; we read the tag from the intent and return it.
///
/// **Other platforms:** Uses nfc_manager startSession (foreground only).
class NfcService {
  static const Duration _scanTimeout = Duration(seconds: 45);

  static const MethodChannel _androidChannel =
      MethodChannel('com.example.meet_room_app/nfc');

  /// Returns true if NFC is available and enabled
  Future<bool> isAvailable() async {
    try {
      return await NfcManager.instance.isAvailable();
    } catch (_) {
      return false;
    }
  }

  /// Returns the room NFC tag ID (e.g. NFC_ROOM_A_001).
  ///
  /// On Android: waits for user to scan then choose "Meeting Room Booking"
  /// from the "Open with" dialog. Throws [NfcException] on failure.
  Future<String> scanNfcTag() async {
    if (!await isAvailable()) {
      throw NfcException('NFC is not available or is turned off.');
    }

    if (Platform.isAndroid) {
      return _scanNfcTagAndroid();
    }
    return _scanNfcTagNfcManager();
  }

  /// Android: wait for "Open with" → user chooses us → we get tag from intent.
  /// First checks for a pending tag (from a previous intent) so the first tap
  /// can succeed if the user already scanned and selected our app.
  Future<String> _scanNfcTagAndroid() async {
    try {
      // Check for a tag that was already delivered (e.g. user scanned before tapping, or from previous attempt)
      final pendingTag = await _androidChannel.invokeMethod<String>('getPendingNfcTag');
      if (pendingTag != null && pendingTag.isNotEmpty) {
        return pendingTag.trim();
      }

      // No pending tag: wait for user to hold device near tag and choose "Meeting Room Booking"
      final tag = await _androidChannel
          .invokeMethod<String>('waitForNfcTag')
          .timeout(
            _scanTimeout,
            onTimeout: () {
              throw TimeoutException(
                'Scan timed out. Tap "Scan NFC Tag", hold device near the tag, '
                'then when "Complete action using" appears choose "Meeting Room Booking" → Just once.',
              );
            },
          );
      if (tag == null || tag.isEmpty) {
        throw NfcException(
          'Could not read tag. Use a tag with plain text (e.g. NFC_ROOM_A_001).',
        );
      }
      return tag.trim();
    } on PlatformException catch (e) {
      throw NfcException(e.message ?? 'NFC error: ${e.code}');
    } on TimeoutException catch (e) {
      throw NfcException(
        e.message ?? 'Scan timed out. Tap "Scan NFC Tag" and try again.',
      );
    }
  }

  /// Non-Android: nfc_manager foreground session
  Future<String> _scanNfcTagNfcManager() async {
    final completer = Completer<String>();

    await NfcManager.instance.startSession(
      alertMessage: 'Hold your device near the room NFC tag',
      onDiscovered: (NfcTag tag) async {
        try {
          final value = await _readNdefTextOnly(tag);
          if (value == null || value.isEmpty) {
            if (!completer.isCompleted) {
              completer.completeError(
                NfcException(
                  'Invalid NFC tag. Expected plain text like NFC_ROOM_A_001.',
                ),
              );
            }
          } else {
            if (!completer.isCompleted) completer.complete(value);
          }
        } catch (e) {
          if (!completer.isCompleted) {
            completer.completeError(
              NfcException('Failed to read NFC tag: $e'),
            );
          }
        } finally {
          await NfcManager.instance.stopSession();
        }
      },
    );

    return await completer.future.timeout(
      _scanTimeout,
      onTimeout: () {
        NfcManager.instance.stopSession(errorMessage: 'Timeout');
        throw NfcException(
          'Scan timed out. Please tap "Scan NFC" and try again.',
        );
      },
    );
  }

  /// Reads ONLY the first NDEF Well-Known Text (T) record.
  ///
  /// Properly handles payload:
  /// [status][languageCode][text]
  static Future<String?> _readNdefTextOnly(NfcTag tag) async {
    final ndef = Ndef.from(tag);
    if (ndef == null) return null;

    final NdefMessage message;
    try {
      message = await ndef.read();
    } catch (_) {
      return null;
    }

    for (final record in message.records) {
      // Must be Well Known Text (T)
      final isTextRecord =
          record.typeNameFormat == NdefTypeNameFormat.nfcWellknown &&
          record.type.isNotEmpty &&
          record.type.first == 0x54; // 'T'

      if (!isTextRecord) continue;

      final payload = record.payload;
      if (payload.isEmpty) continue;

      // Byte 0: status byte, bits 0–5 = language code length
      final languageCodeLength = payload[0] & 0x3F;
      final textStartIndex = 1 + languageCodeLength;

      // Defensive bounds check (prevents RangeError)
      if (payload.length <= textStartIndex) continue;

      final text = String.fromCharCodes(
        payload.sublist(textStartIndex),
      ).trim();

      if (text.isNotEmpty) {
        return text;
      }
    }
    return null;
  }
}

/// NFC-specific error (device off, timeout, malformed tag, etc.)
class NfcException implements Exception {
  final String message;
  NfcException(this.message);

  @override
  String toString() => message;
}
