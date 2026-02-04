import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../state/auth_provider.dart';
import '../services/api_service.dart';
import '../models/room.dart';
import '../models/booking.dart';

class AdminPanelScreen extends StatefulWidget {
  const AdminPanelScreen({super.key});

  @override
  State<AdminPanelScreen> createState() => _AdminPanelScreenState();
}

class _AdminPanelScreenState extends State<AdminPanelScreen> {
  final ApiService _apiService = ApiService();
  List<Room> _rooms = [];
  List<Booking> _allBookings = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _isLoading = true);

    try {
      final authProvider = Provider.of<AuthProvider>(context, listen: false);
      _apiService.setToken(authProvider.token);

      final rooms = await _apiService.getRooms();
      final bookings = await _apiService.getActiveBookings();
      
      setState(() {
        _rooms = rooms;
        _allBookings = bookings;
        _isLoading = false;
      });
    } catch (e) {
      setState(() => _isLoading = false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error loading data: ${e.toString()}'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Admin Panel'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadData,
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : DefaultTabController(
              length: 2,
              child: Column(
                children: [
                  const TabBar(
                    tabs: [
                      Tab(text: 'Rooms'),
                      Tab(text: 'Bookings'),
                    ],
                  ),
                  Expanded(
                    child: TabBarView(
                      children: [
                        // Rooms Tab
                        ListView.builder(
                          padding: const EdgeInsets.all(16),
                          itemCount: _rooms.length,
                          itemBuilder: (context, index) {
                            final room = _rooms[index];
                            return Card(
                              margin: const EdgeInsets.only(bottom: 12),
                              child: ListTile(
                                title: Text(room.name),
                                subtitle: Text('Capacity: ${room.capacity}'),
                                trailing: Chip(
                                  label: Text(room.status),
                                ),
                              ),
                            );
                          },
                        ),
                        // Bookings Tab
                        ListView.builder(
                          padding: const EdgeInsets.all(16),
                          itemCount: _allBookings.length,
                          itemBuilder: (context, index) {
                            final booking = _allBookings[index];
                            return Card(
                              margin: const EdgeInsets.only(bottom: 12),
                              child: ListTile(
                                title: Text(booking.roomName ?? 'Room'),
                                subtitle: Text(
                                  '${booking.userName} - ${booking.startTime} to ${booking.endTime}',
                                ),
                                trailing: Chip(
                                  label: Text(booking.status),
                                ),
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
    );
  }
}
