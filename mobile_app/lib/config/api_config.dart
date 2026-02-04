class ApiConfig {
  // Backend base URL - Update this to your server IP
  static const String baseUrl = 'http://10.61.70.205:5000/api';
  
  // Socket.IO URL
  static const String socketUrl = 'http://10.61.70.205:5000';
  
  // API Endpoints
  static const String login = '/auth/login';
  static const String register = '/auth/register';
  static const String me = '/auth/me';
  
  static const String rooms = '/rooms';
  static const String bookings = '/bookings';
  static const String nfcScan = '/nfc/scan';
  static const String analytics = '/analytics';
  
  // Helper method to build full URL
  static String getUrl(String endpoint) {
    return '$baseUrl$endpoint';
  }
}
