import 'package:flutter/foundation.dart';
import '../models/user.dart';
import '../services/auth_service.dart';
import '../services/api_service.dart';

class AuthProvider with ChangeNotifier {
  final AuthService _authService = AuthService();
  final ApiService _apiService = ApiService();

  User? _user;
  String? _token;
  bool _isLoading = false;

  User? get user => _user;
  String? get token => _token;
  bool get isAuthenticated => _user != null && _token != null;
  bool get isLoading => _isLoading;

  AuthProvider() {
    // Don't auto-login - user must explicitly log in
    _isLoading = false;
  }

  // Check if user is already logged in (for app restart)
  Future<void> checkExistingSession() async {
    _isLoading = true;
    notifyListeners();

    try {
      final token = await _authService.getToken();
      if (token != null) {
        _token = token;
        _apiService.setToken(token);
        
        // Verify token is still valid
        try {
          _user = await _apiService.getCurrentUser();
        } catch (e) {
          // Token invalid, clear it
          await logout();
        }
      }
    } catch (e) {
      await logout();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> login(String email, String password) async {
    _isLoading = true;
    notifyListeners();

    try {
      final response = await _authService.login(email, password);
      _token = response['token'] as String;
      _user = User.fromJson(response['user'] as Map<String, dynamic>);
      _apiService.setToken(_token!);
    } catch (e) {
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    await _authService.logout();
    _user = null;
    _token = null;
    _apiService.setToken(null);
    notifyListeners();
  }
}
