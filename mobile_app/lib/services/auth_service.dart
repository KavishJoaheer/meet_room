import 'package:shared_preferences/shared_preferences.dart';
import '../models/user.dart';
import 'api_service.dart';

class AuthService {
  static const String _tokenKey = 'auth_token';
  static const String _userKey = 'user_data';

  final ApiService _apiService = ApiService();

  Future<Map<String, dynamic>> login(String email, String password) async {
    try {
      final response = await _apiService.login(email, password);
      final token = response['token'] as String;
      final userJson = response['user'] as Map<String, dynamic>;

      // Store token and user
      await _storeToken(token);
      await _storeUser(User.fromJson(userJson));

      // Set token in API service
      _apiService.setToken(token);

      return response;
    } catch (e) {
      rethrow;
    }
  }

  Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_userKey);
    _apiService.setToken(null);
  }

  Future<bool> isAuthenticated() async {
    final token = await getToken();
    if (token == null) return false;

    try {
      _apiService.setToken(token);
      await _apiService.getCurrentUser();
      return true;
    } catch (e) {
      await logout();
      return false;
    }
  }

  Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_tokenKey);
  }

  Future<User?> getStoredUser() async {
    final prefs = await SharedPreferences.getInstance();
    final userJson = prefs.getString(_userKey);
    if (userJson == null) return null;

    try {
      final userMap = Map<String, dynamic>.from(
        userJson.split(',').asMap().map((i, e) => MapEntry(i.toString(), e)),
      );
      // Simple parsing - in production use proper JSON
      return null; // Simplified for now
    } catch (e) {
      return null;
    }
  }

  Future<void> _storeToken(String token) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
  }

  Future<void> _storeUser(User user) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_userKey, user.toJson().toString());
  }

  void initializeToken() async {
    final token = await getToken();
    if (token != null) {
      _apiService.setToken(token);
    }
  }
}
