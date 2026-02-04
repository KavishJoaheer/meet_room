import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/api_config.dart';
import '../models/user.dart';
import '../models/room.dart';
import '../models/booking.dart';

class ApiService {
  String? _token;

  void setToken(String? token) {
    _token = token;
  }

  Map<String, String> get _headers {
    final headers = {
      'Content-Type': 'application/json',
    };
    if (_token != null) {
      headers['Authorization'] = 'Bearer $_token';
    }
    return headers;
  }

  // Auth
  Future<Map<String, dynamic>> login(String email, String password) async {
    final response = await http.post(
      Uri.parse(ApiConfig.getUrl(ApiConfig.login)),
      headers: _headers,
      body: jsonEncode({
        'email': email,
        'password': password,
      }),
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      final error = jsonDecode(response.body);
      throw Exception(error['error'] ?? 'Login failed');
    }
  }

  Future<User> getCurrentUser() async {
    final response = await http.get(
      Uri.parse(ApiConfig.getUrl(ApiConfig.me)),
      headers: _headers,
    );

    if (response.statusCode == 200) {
      return User.fromJson(jsonDecode(response.body));
    } else {
      throw Exception('Failed to get user info');
    }
  }

  // Rooms
  Future<List<Room>> getRooms() async {
    final response = await http.get(
      Uri.parse(ApiConfig.getUrl(ApiConfig.rooms)),
      headers: _headers,
    );

    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((json) => Room.fromJson(json)).toList();
    } else {
      throw Exception('Failed to load rooms');
    }
  }

  Future<Room> getRoom(int id) async {
    final response = await http.get(
      Uri.parse('${ApiConfig.getUrl(ApiConfig.rooms)}/$id'),
      headers: _headers,
    );

    if (response.statusCode == 200) {
      return Room.fromJson(jsonDecode(response.body));
    } else {
      throw Exception('Failed to load room');
    }
  }

  Future<Map<String, dynamic>> getRoomAvailability(int roomId, String date) async {
    final response = await http.get(
      Uri.parse('${ApiConfig.getUrl(ApiConfig.rooms)}/$roomId/availability?date=$date'),
      headers: _headers,
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception('Failed to load availability');
    }
  }

  // Bookings
  Future<List<Booking>> getUserBookings(int userId, {String? date}) async {
    final url = '${ApiConfig.getUrl(ApiConfig.bookings)}/user/$userId${date != null ? '?date=$date' : ''}';
    final response = await http.get(
      Uri.parse(url),
      headers: _headers,
    );

    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((json) => Booking.fromJson(json)).toList();
    } else {
      throw Exception('Failed to load bookings');
    }
  }

  Future<Booking> createBooking({
    required int roomId,
    required int userId,
    required String bookingDate,
    required int startSlot,
    required int endSlot,
    String? description,
    String? attendees,
  }) async {
    final response = await http.post(
      Uri.parse(ApiConfig.getUrl(ApiConfig.bookings)),
      headers: _headers,
      body: jsonEncode({
        'room_id': roomId,
        'user_id': userId,
        'booking_date': bookingDate,
        'start_slot': startSlot,
        'end_slot': endSlot,
        'description': description,
        'attendees': attendees,
      }),
    );

    if (response.statusCode == 201) {
      return Booking.fromJson(jsonDecode(response.body));
    } else {
      final error = jsonDecode(response.body);
      throw Exception(error['error'] ?? 'Failed to create booking');
    }
  }

  Future<void> cancelBooking(int bookingId, {String? reason}) async {
    final response = await http.delete(
      Uri.parse('${ApiConfig.getUrl(ApiConfig.bookings)}/$bookingId'),
      headers: _headers,
      body: jsonEncode({'reason': reason ?? 'Cancelled by user'}),
    );

    if (response.statusCode != 200) {
      final contentType = response.headers['content-type'] ?? '';
      if (contentType.contains('application/json')) {
        try {
          final error = jsonDecode(response.body) as Map<String, dynamic>;
          throw Exception(error['error'] ?? 'Failed to cancel booking');
        } catch (e) {
          if (e is Exception) rethrow;
          throw Exception('Failed to cancel booking');
        }
      }
      throw Exception(
        'Server error (${response.statusCode}). Please check your connection and try again.',
      );
    }
  }

  Future<List<Booking>> getActiveBookings() async {
    final response = await http.get(
      Uri.parse('${ApiConfig.getUrl(ApiConfig.bookings)}/active/today'),
      headers: _headers,
    );

    if (response.statusCode == 200) {
      final List<dynamic> data = jsonDecode(response.body);
      return data.map((json) => Booking.fromJson(json)).toList();
    } else {
      throw Exception('Failed to load active bookings');
    }
  }

  // NFC check-in/check-out — POST /api/nfc/scan
  // Request: { booking_id, nfc_tag_id }. Response: { status, action, message, booking_id, room, occupancy, timestamp }
  Future<Map<String, dynamic>> scanNfc(int bookingId, String nfcTagId) async {
    print('[API] ========== NFC SCAN REQUEST ==========');
    print('[API] Timestamp: ${DateTime.now().toIso8601String()}');
    print('[API] Booking ID: $bookingId');
    print('[API] NFC Tag ID: $nfcTagId');
    print('[API] Token present: ${_headers['Authorization'] != null}');
    
    try {
      final url = ApiConfig.getUrl(ApiConfig.nfcScan);
      print('[API] URL: $url');
      print('[API] Request body: ${jsonEncode({'booking_id': bookingId, 'nfc_tag_id': nfcTagId})}');
      
      final requestStartTime = DateTime.now();
      final response = await http.post(
        Uri.parse(url),
        headers: _headers,
        body: jsonEncode({
          'booking_id': bookingId,
          'nfc_tag_id': nfcTagId,
        }),
      ).timeout(
        const Duration(seconds: 10),
        onTimeout: () {
          print('[API] ❌ Request timeout after 10 seconds');
          throw Exception('Request timeout. Please check your connection and try again.');
        },
      );

      final requestDuration = DateTime.now().difference(requestStartTime);
      print('[API] Response received in ${requestDuration.inMilliseconds}ms');
      print('[API] Status code: ${response.statusCode}');
      print('[API] Response headers: ${response.headers}');
      print('[API] Response body length: ${response.body.length}');
      print('[API] Response body preview: ${response.body.length > 200 ? response.body.substring(0, 200) + "..." : response.body}');

      final contentType = response.headers['content-type'] ?? '';
      if (contentType.contains('text/html')) {
        final bodyPreview = response.body.length > 200
            ? response.body.substring(0, 200)
            : response.body;
        print('[API] ❌ HTML response received (not JSON): $bodyPreview');
        throw Exception(
            'Server returned an error page (${response.statusCode}). Please check if the backend is running at ${ApiConfig.baseUrl}');
      }

      if (response.statusCode == 200 || response.statusCode == 201) {
        try {
          final decoded = jsonDecode(response.body) as Map<String, dynamic>;
          print('[API] ✅ Successfully decoded JSON response: $decoded');
          print('[API] ========== NFC SCAN SUCCESS ==========');
          return decoded;
        } catch (e) {
          print('[API] ❌ JSON decode error: $e');
          throw Exception(
              'Invalid JSON response from server: ${response.body.substring(0, response.body.length > 100 ? 100 : response.body.length)}');
        }
      } else {
        print('[API] ❌ Non-success status code: ${response.statusCode}');
        try {
          final error = jsonDecode(response.body) as Map<String, dynamic>;
          final errorMessage = error['error'] ?? error['message'] ?? 'NFC scan failed';
          final msg = errorMessage is String ? errorMessage : errorMessage.toString();

          if (msg.contains('not authorized')) {
            throw Exception('You are not authorized for this meeting.');
          }
          if (msg.contains('No active time window')) {
            throw Exception('No active time window for this meeting.');
          }
          if (msg.contains('does not belong') || msg.contains('does not match')) {
            throw Exception('This NFC tag does not belong to the selected room.');
          }
          if (msg.contains('Booking not found')) {
            throw Exception('Booking not found.');
          }
          throw Exception(msg);
        } catch (e) {
          if (e is Exception) rethrow;
          throw Exception(
              'NFC scan failed: ${response.statusCode} - ${response.body.substring(0, response.body.length > 200 ? 200 : response.body.length)}');
        }
      }
    } on FormatException catch (e) {
      print('[API] ❌ FormatException: $e');
      throw Exception(
          'Failed to parse server response. Please check your connection and try again.');
    } catch (e, stackTrace) {
      print('[API] ❌ Exception during NFC scan: $e');
      print('[API] Stack trace: $stackTrace');
      print('[API] ========== NFC SCAN FAILED ==========');
      if (e is Exception) rethrow;
      throw Exception('Network error: ${e.toString()}');
    }
  }

  // Analytics
  Future<Map<String, dynamic>> getDashboardAnalytics({String? startDate, String? endDate}) async {
    final queryParams = <String, String>{};
    if (startDate != null) queryParams['startDate'] = startDate;
    if (endDate != null) queryParams['endDate'] = endDate;

    final uri = Uri.parse(ApiConfig.getUrl('${ApiConfig.analytics}/dashboard'))
        .replace(queryParameters: queryParams);

    final response = await http.get(uri, headers: _headers);

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception('Failed to load analytics');
    }
  }

  Future<Map<String, dynamic>> getTimelineData(String date) async {
    final response = await http.get(
      Uri.parse('${ApiConfig.getUrl(ApiConfig.analytics)}/timeline?date=$date'),
      headers: _headers,
    );

    if (response.statusCode == 200) {
      return jsonDecode(response.body);
    } else {
      throw Exception('Failed to load timeline');
    }
  }
}
