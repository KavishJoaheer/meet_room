import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../state/auth_provider.dart';
import '../models/room.dart';
import '../models/booking.dart';
import '../services/api_service.dart';
import '../services/socket_service.dart';
import '../widgets/room_card.dart';
import 'book_room_screen.dart';
import 'timeline_screen.dart';
import 'analytics_screen.dart';
import 'admin_panel_screen.dart';
import 'nfc_scan_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final ApiService _apiService = ApiService();
  final SocketService _socketService = SocketService();
  
  List<Room> _rooms = [];
  List<Booking> _activeBookings = [];
  List<Booking> _myBookings = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _initializeServices();
    _loadData();
  }

  void _initializeServices() {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    if (authProvider.token != null) {
      _apiService.setToken(authProvider.token);
    }
    _socketService.connect();
    _socketService.onRoomStatusUpdate((data) {
      _loadData();
    });
    _socketService.onBookingUpdate((data) {
      _loadData();
    });
  }

  Future<void> _loadData() async {
    setState(() => _isLoading = true);

    try {
      final authProvider = Provider.of<AuthProvider>(context, listen: false);
      final rooms = await _apiService.getRooms();
      final bookings = await _apiService.getActiveBookings();
      
      // Get user's bookings
      final myBookings = await _apiService.getUserBookings(authProvider.user!.id);
      
      // Debug: Log raw booking data before filtering
      print('[DASHBOARD] Raw bookings from API: ${myBookings.length} total');
      final statusCounts = <String, int>{};
      for (final booking in myBookings) {
        statusCounts[booking.status] = (statusCounts[booking.status] ?? 0) + 1;
        print('[DASHBOARD] Booking ${booking.id}: status=${booking.status}, room=${booking.roomName}, date=${booking.bookingDate}, slots=${booking.startSlot}-${booking.endSlot}, userCheckedIn=${booking.userCheckedIn}, checkedInAt=${booking.checkedInAt}');
      }
      print('[DASHBOARD] Status breakdown: $statusCounts');
      
      setState(() {
        _rooms = rooms;
        _activeBookings = bookings;
        // UI State Rules:
        // - Green card: booking.isCheckedIn == true (checked_in_at is set)
        // - Red card / Remove: booking.checkedOutAt != null (checked out)
        // - Only show upcoming/ongoing bookings that haven't been checked out
        // - When user checks out, card disappears from My Bookings on next refresh
        _myBookings = myBookings.where((b) => 
          (b.status == 'upcoming' || b.status == 'ongoing') && 
          b.checkedOutAt == null // Exclude checked-out bookings (they disappear)
        ).toList();
        _isLoading = false;
      });
      
      // Debug: Log filtered bookings and their check-in status
      print('[DASHBOARD] Filtered bookings for display: ${_myBookings.length}');
      if (_myBookings.isEmpty && myBookings.isNotEmpty) {
        print('[DASHBOARD] ⚠️ All bookings were filtered out! Reasons:');
        for (final booking in myBookings) {
          final reasons = <String>[];
          if (booking.status != 'upcoming' && booking.status != 'ongoing') {
            reasons.add('status=${booking.status}');
          }
          if (booking.checkedOutAt != null) {
            reasons.add('checkedOutAt=${booking.checkedOutAt}');
          }
          print('[DASHBOARD]   Booking ${booking.id}: ${reasons.join(", ")}');
        }
      }
      for (final booking in _myBookings) {
        print('[DASHBOARD] Display Booking ${booking.id}: isCheckedIn=${booking.isCheckedIn}, will show green=${booking.isCheckedIn}');
      }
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

  Future<void> _cancelBooking(Booking booking) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cancel Booking'),
        content: Text(
          'Are you sure you want to cancel this booking?\n\n'
          'Room: ${booking.roomName}\n'
          'Time: ${booking.startTime} - ${booking.endTime}\n\n'
          'All attendees will be notified via email.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('No'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('Yes, Cancel'),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    try {
      await _apiService.cancelBooking(booking.id);
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Booking cancelled successfully. Attendees have been notified.'),
            backgroundColor: Colors.green,
          ),
        );
        _loadData();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to cancel booking: ${e.toString()}'),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  Future<void> _handleNfcScanFromBooking(Booking booking) async {
    final result = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => NfcScanScreen(booking: booking),
      ),
    );
    if (result == true) {
      print('[DASHBOARD] NFC scan completed, refreshing data...');
      // Show loading indicator while refreshing
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Updating booking status...'),
            duration: Duration(seconds: 1),
          ),
        );
      }
      // Force refresh to update check-in status
      await _loadData();
      print('[DASHBOARD] Data refreshed after NFC scan');
      
      // Verify the booking status was updated and show confirmation
      final updatedBooking = _myBookings.firstWhere(
        (b) => b.id == booking.id,
        orElse: () => booking,
      );
      if (mounted) {
        if (updatedBooking.isCheckedIn) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('✅ You have successfully checked in to ${updatedBooking.roomName ?? 'the room'}'),
              backgroundColor: Colors.green,
              duration: const Duration(seconds: 3),
            ),
          );
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('✅ You have successfully checked out of ${updatedBooking.roomName ?? 'the room'}'),
              backgroundColor: Colors.blue,
              duration: const Duration(seconds: 3),
            ),
          );
        }
      }
    }
  }

  Future<void> _handleNfcScanFromRoom(Room room) async {
    final meetingsInRoom = _myBookings.where((b) => b.roomId == room.id).toList();
    if (meetingsInRoom.isEmpty) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('No meeting selected for ${room.name}. Choose a meeting from My Bookings or book first.'),
            backgroundColor: Colors.orange,
          ),
        );
      }
      return;
    }
    if (meetingsInRoom.length == 1) {
      await _handleNfcScanFromBooking(meetingsInRoom.first);
      return;
    }
    if (!mounted) return;
    final selected = await showModalBottomSheet<Booking>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text(
                'Scan NFC for which meeting in ${room.name}?',
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
            ...meetingsInRoom.map((b) => ListTile(
              title: Text('${b.startTime} - ${b.endTime}'),
              subtitle: b.description != null ? Text(b.description!, maxLines: 1, overflow: TextOverflow.ellipsis) : null,
              onTap: () => Navigator.pop(ctx, b),
            )),
          ],
        ),
      ),
    );
    if (selected != null) {
      await _handleNfcScanFromBooking(selected);
    }
  }

  @override
  void dispose() {
    _socketService.disconnect();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final authProvider = Provider.of<AuthProvider>(context);
    final user = authProvider.user;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Meeting Rooms'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _loadData,
          ),
          PopupMenuButton<String>(
            onSelected: (value) {
              switch (value) {
                case 'logout':
                  authProvider.logout();
                  break;
              }
            },
            itemBuilder: (context) => [
              PopupMenuItem(
                value: 'logout',
                child: Row(
                  children: [
                    Image.asset(
                      'assets/images/MyMeeting.png',
                      width: 20,
                      height: 20,
                      errorBuilder: (context, error, stackTrace) {
                        return const Icon(Icons.logout, size: 20);
                      },
                    ),
                    const SizedBox(width: 8),
                    const Text('Logout'),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
      drawer: Drawer(
        child: ListView(
          padding: EdgeInsets.zero,
          children: [
            DrawerHeader(
              decoration: BoxDecoration(
                color: Theme.of(context).primaryColor,
              ),
              child: SafeArea(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircleAvatar(
                      radius: 28,
                      child: Text(
                        user?.name.substring(0, 1).toUpperCase() ?? 'U',
                        style: const TextStyle(fontSize: 22),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Flexible(
                      child: Text(
                        user?.name ?? 'User',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Flexible(
                      child: Text(
                        user?.email ?? '',
                        style: const TextStyle(
                          color: Colors.white70,
                          fontSize: 12,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Chip(
                      label: Text(
                        user?.role.toUpperCase() ?? 'USER',
                        style: const TextStyle(fontSize: 9),
                      ),
                      backgroundColor: Colors.white24,
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                  ],
                ),
              ),
            ),
            ListTile(
              leading: const Icon(Icons.dashboard),
              title: const Text('Dashboard'),
              onTap: () {
                Navigator.pop(context);
              },
            ),
            ListTile(
              leading: const Icon(Icons.add),
              title: const Text('Book Room'),
              onTap: () {
                Navigator.pop(context);
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const BookRoomScreen()),
                );
              },
            ),
            ListTile(
              leading: const Icon(Icons.timeline),
              title: const Text('Timeline'),
              onTap: () {
                Navigator.pop(context);
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const TimelineScreen()),
                );
              },
            ),
            if (user?.isOrganizer ?? false)
              ListTile(
                leading: const Icon(Icons.analytics),
                title: const Text('Analytics'),
                onTap: () {
                  Navigator.pop(context);
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const AnalyticsScreen()),
                  );
                },
              ),
            if (user?.isAdmin ?? false)
              ListTile(
                leading: const Icon(Icons.admin_panel_settings),
                title: const Text('Admin Panel'),
                onTap: () {
                  Navigator.pop(context);
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const AdminPanelScreen()),
                  );
                },
              ),
          ],
        ),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _loadData,
              child: Column(
                children: [
                  // Stats
                  Container(
                    padding: const EdgeInsets.all(16),
                    color: Theme.of(context).primaryColor.withOpacity(0.1),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        _buildStatCard(
                          context,
                          'Total Rooms',
                          _rooms.length.toString(),
                          Icons.meeting_room,
                        ),
                        _buildStatCard(
                          context,
                          'Active',
                          _rooms.where((r) => r.status != 'available').length.toString(),
                          Icons.event_busy,
                        ),
                        _buildStatCard(
                          context,
                          'Available',
                          _rooms.where((r) => r.isAvailable).length.toString(),
                          Icons.check_circle,
                        ),
                      ],
                    ),
                  ),
                  // My Bookings Section
                  Container(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                    child: Row(
                      children: [
                        Icon(Icons.event, color: Theme.of(context).primaryColor),
                        const SizedBox(width: 8),
                        Text(
                          'My Bookings',
                          style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.bold,
                              ),
                        ),
                      ],
                    ),
                  ),
                  if (_myBookings.isEmpty) ...[
                    Container(
                      padding: const EdgeInsets.all(24),
                      margin: const EdgeInsets.symmetric(horizontal: 16),
                      decoration: BoxDecoration(
                        color: Colors.grey[50],
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: Colors.grey[300]!),
                      ),
                      child: Column(
                        children: [
                          Icon(Icons.event_busy, size: 48, color: Colors.grey[400]),
                          const SizedBox(height: 12),
                          Text(
                            'No upcoming bookings',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                              color: Colors.grey[700],
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Book a room to get started',
                            style: TextStyle(
                              fontSize: 14,
                              color: Colors.grey[600],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ] else ...[
                    SizedBox(
                      height: 180,
                      child: ListView.builder(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        itemCount: _myBookings.length,
                        itemBuilder: (context, index) {
                          final booking = _myBookings[index];
                          return Container(
                            width: 280,
                            margin: const EdgeInsets.only(right: 12),
                            child: Card(
                              elevation: 2,
                              // Visual state: Green card when checked in (checked_in_at is set)
                              // Cards with checkedOutAt are filtered out and don't appear here
                              color: booking.isCheckedIn 
                                ? Colors.green.shade50 
                                : null,
                              shape: booking.isCheckedIn
                                ? RoundedRectangleBorder(
                                    side: BorderSide(color: Colors.green.shade300, width: 2),
                                    borderRadius: BorderRadius.circular(8),
                                  )
                                : null,
                              child: Padding(
                                padding: const EdgeInsets.all(12),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Expanded(
                                          child: Text(
                                            booking.roomName ?? 'Room',
                                            style: const TextStyle(
                                              fontWeight: FontWeight.bold,
                                              fontSize: 16,
                                            ),
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                        ),
                                        if (booking.status == 'upcoming')
                                          IconButton(
                                            icon: const Icon(Icons.cancel, color: Colors.red),
                                            onPressed: () => _cancelBooking(booking),
                                            tooltip: 'Cancel Booking',
                                            iconSize: 20,
                                            padding: const EdgeInsets.all(4),
                                            constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                                          ),
                                      ],
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      '${booking.startTime} - ${booking.endTime}',
                                      style: TextStyle(
                                        color: Colors.grey[700],
                                        fontSize: 14,
                                      ),
                                    ),
                                    if (booking.description != null && booking.description!.isNotEmpty) ...[
                                      const SizedBox(height: 4),
                                      Text(
                                        booking.description!,
                                        style: TextStyle(
                                          color: Colors.grey[600],
                                          fontSize: 12,
                                        ),
                                        maxLines: 2,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ],
                                    const Spacer(),
                                    Row(
                                      children: [
                                        if (booking.isCheckedIn)
                                          Padding(
                                            padding: const EdgeInsets.only(right: 6),
                                            child: Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                Icon(Icons.check_circle, size: 14, color: Colors.green),
                                                const SizedBox(width: 4),
                                                Text('Checked In', style: TextStyle(color: Colors.green, fontSize: 11, fontWeight: FontWeight.w600)),
                                              ],
                                            ),
                                          ),
                                        TextButton.icon(
                                          onPressed: () => _handleNfcScanFromBooking(booking),
                                          icon: const Icon(Icons.nfc, size: 16),
                                          label: const Text('Scan NFC', style: TextStyle(fontSize: 12)),
                                          style: TextButton.styleFrom(
                                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                            minimumSize: Size.zero,
                                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ],
                  const Divider(height: 32),
                  // Rooms List
                  Expanded(
                    child: ListView.builder(
                      padding: const EdgeInsets.all(16),
                      itemCount: _rooms.length,
                      itemBuilder: (context, index) {
                        final room = _rooms[index];
                        final roomBookings = _activeBookings
                            .where((b) => b.roomId == room.id)
                            .toList();
                        return RoomCard(
                          room: room,
                          bookings: roomBookings,
                          onTap: () {
                            // Navigate to room details or booking
                          },
                          onNfcScan: () => _handleNfcScanFromRoom(room),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const BookRoomScreen()),
          );
        },
        icon: const Icon(Icons.add),
        label: const Text('Book Room'),
      ),
    );
  }

  Widget _buildStatCard(
    BuildContext context,
    String label,
    String value,
    IconData icon,
  ) {
    return Column(
      children: [
        Icon(icon, size: 32, color: Theme.of(context).primaryColor),
        const SizedBox(height: 8),
        Text(
          value,
          style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.bold,
              ),
        ),
        Text(
          label,
          style: Theme.of(context).textTheme.bodySmall,
        ),
      ],
    );
  }
}
