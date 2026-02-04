import 'package:socket_io_client/socket_io_client.dart' as IO;
import '../config/api_config.dart';

class SocketService {
  IO.Socket? _socket;
  bool _isConnected = false;

  void connect() {
    if (_socket != null && _isConnected) return;

    _socket = IO.io(
      ApiConfig.socketUrl,
      IO.OptionBuilder()
          .setTransports(['websocket', 'polling'])
          .enableAutoConnect()
          .build(),
    );

    _socket!.onConnect((_) {
      _isConnected = true;
      print('[Socket] Connected');
      _socket!.emit('subscribe:rooms');
      _socket!.emit('subscribe:bookings');
    });

    _socket!.onDisconnect((_) {
      _isConnected = false;
      print('[Socket] Disconnected');
    });

    _socket!.onError((error) {
      print('[Socket] Error: $error');
    });
  }

  void disconnect() {
    _socket?.disconnect();
    _socket?.dispose();
    _socket = null;
    _isConnected = false;
  }

  void onRoomStatusUpdate(Function(List<dynamic>) callback) {
    _socket?.on('room-status-update', (data) {
      callback(data);
    });
  }

  void onBookingUpdate(Function(dynamic) callback) {
    _socket?.on('booking-update', (data) {
      callback(data);
    });
  }

  void offRoomStatusUpdate() {
    _socket?.off('room-status-update');
  }

  void offBookingUpdate() {
    _socket?.off('booking-update');
  }

  bool get isConnected => _isConnected;
}
