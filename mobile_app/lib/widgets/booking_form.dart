import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/room.dart';

class BookingForm extends StatefulWidget {
  final List<Room> rooms;
  final Function({
    required int roomId,
    required String bookingDate,
    required int startSlot,
    required int endSlot,
    String? description,
    String? attendees,
  }) onSubmit;

  const BookingForm({
    super.key,
    required this.rooms,
    required this.onSubmit,
  });

  @override
  State<BookingForm> createState() => _BookingFormState();
}

class _BookingFormState extends State<BookingForm> {
  final _formKey = GlobalKey<FormState>();
  final _descriptionController = TextEditingController();
  final _attendeesController = TextEditingController();

  Room? _selectedRoom;
  DateTime _selectedDate = DateTime.now();
  int? _startSlot;
  int? _endSlot;
  List<int> _availableSlots = [];

  @override
  void dispose() {
    _descriptionController.dispose();
    _attendeesController.dispose();
    super.dispose();
  }

  String _getTimeFromSlot(int slot) {
    final totalMinutes = 510 + (slot * 30);
    final hours = totalMinutes ~/ 60;
    final minutes = totalMinutes % 60;
    return '${hours.toString().padLeft(2, '0')}:${minutes.toString().padLeft(2, '0')}';
  }

  Future<void> _selectDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _selectedDate,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 30)),
    );
    if (picked != null) {
      setState(() {
        _selectedDate = picked;
        _startSlot = null;
        _endSlot = null;
      });
      if (_selectedRoom != null) {
        _loadAvailability();
      }
    }
  }

  Future<void> _loadAvailability() async {
    // This would call the API to get available slots
    // For now, we'll show all slots as available
    setState(() {
      _availableSlots = List.generate(23, (i) => i);
    });
  }

  void _handleSlotTap(int slot) {
    if (_startSlot == null || (_startSlot != null && _endSlot != null)) {
      setState(() {
        _startSlot = slot;
        _endSlot = null;
      });
    } else if (slot > _startSlot!) {
      setState(() {
        _endSlot = slot;
      });
    } else {
      setState(() {
        _startSlot = slot;
        _endSlot = null;
      });
    }
  }

  void _handleSubmit() {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedRoom == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select a room')),
      );
      return;
    }
    if (_startSlot == null || _endSlot == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select time slots')),
      );
      return;
    }

    widget.onSubmit(
      roomId: _selectedRoom!.id,
      bookingDate: DateFormat('yyyy-MM-dd').format(_selectedDate),
      startSlot: _startSlot!,
      endSlot: _endSlot!,
      description: _descriptionController.text.trim().isEmpty
          ? null
          : _descriptionController.text.trim(),
      attendees: _attendeesController.text.trim().isEmpty
          ? null
          : _attendeesController.text.trim(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Form(
      key: _formKey,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            DropdownButtonFormField<Room>(
              value: _selectedRoom,
              decoration: InputDecoration(
                labelText: 'Room',
                border: const OutlineInputBorder(),
                prefixIcon: Image.asset(
                  'assets/images/MyMeeting.png',
                  width: 24,
                  height: 24,
                  errorBuilder: (context, error, stackTrace) {
                    return const Icon(Icons.meeting_room);
                  },
                ),
              ),
              items: widget.rooms.map((room) {
                return DropdownMenuItem(
                  value: room,
                  child: Text('${room.name} (${room.capacity} seats)'),
                );
              }).toList(),
              onChanged: (room) {
                setState(() {
                  _selectedRoom = room;
                  _startSlot = null;
                  _endSlot = null;
                });
                if (room != null) {
                  _loadAvailability();
                }
              },
              validator: (value) =>
                  value == null ? 'Please select a room' : null,
            ),
            const SizedBox(height: 16),
            InkWell(
              onTap: _selectDate,
              child: InputDecorator(
                decoration: const InputDecoration(
                  labelText: 'Date',
                  border: OutlineInputBorder(),
                  prefixIcon: Icon(Icons.calendar_today),
                ),
                child: Text(
                  DateFormat('yyyy-MM-dd').format(_selectedDate),
                ),
              ),
            ),
            const SizedBox(height: 16),
            const Text(
              'Time Slots (30-minute intervals)',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.grey[50],
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.grey[300]!),
              ),
              child: Column(
                children: [
                  // Time slot grid with bigger text
                  GridView.builder(
                    shrinkWrap: true,
                    physics: const NeverScrollableScrollPhysics(),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 4,
                      crossAxisSpacing: 8,
                      mainAxisSpacing: 8,
                      childAspectRatio: 2.2, // Adjusted to fit bigger text
                    ),
                    itemCount: 23,
                    itemBuilder: (context, index) {
                      final slot = index;
                      final isSelected = slot >= (_startSlot ?? -1) &&
                          slot < (_endSlot ?? 24) &&
                          _startSlot != null;
                      final isStart = slot == _startSlot;
                      final isEnd = slot == _endSlot;
                      final isInRange = _startSlot != null &&
                          _endSlot != null &&
                          slot > _startSlot! &&
                          slot < _endSlot!;

                      return Material(
                        color: Colors.transparent,
                        child: InkWell(
                          onTap: () => _handleSlotTap(slot),
                          borderRadius: BorderRadius.circular(8),
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 200),
                            curve: Curves.easeInOut,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: isStart || isEnd
                                  ? Theme.of(context).primaryColor
                                  : isInRange
                                      ? Theme.of(context)
                                          .primaryColor
                                          .withOpacity(0.6)
                                      : Colors.white,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(
                                color: isStart || isEnd
                                    ? Theme.of(context).primaryColor
                                    : isInRange
                                        ? Theme.of(context)
                                            .primaryColor
                                            .withOpacity(0.4)
                                        : Colors.grey[300]!,
                                width: isStart || isEnd ? 2 : 1,
                              ),
                              boxShadow: isStart || isEnd
                                  ? [
                                      BoxShadow(
                                        color: Theme.of(context)
                                            .primaryColor
                                            .withOpacity(0.3),
                                        blurRadius: 4,
                                        offset: const Offset(0, 2),
                                      )
                                    ]
                                  : null,
                            ),
                            child: Center(
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  _getTimeFromSlot(slot),
                                  style: TextStyle(
                                    color: isSelected
                                        ? Colors.white
                                        : Colors.black87,
                                    fontWeight: isStart || isEnd
                                        ? FontWeight.bold
                                        : FontWeight.w600,
                                    fontSize: 16, // Increased from 13 to 16
                                  ),
                                  textAlign: TextAlign.center,
                                ),
                              ),
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ],
              ),
            ),
            if (_startSlot != null && _endSlot != null) ...[
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.blue.shade50,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  'Selected: ${_getTimeFromSlot(_startSlot!)} - ${_getTimeFromSlot(_endSlot!)}',
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
              ),
            ],
            const SizedBox(height: 16),
            TextFormField(
              controller: _descriptionController,
              decoration: const InputDecoration(
                labelText: 'Description (Optional)',
                border: OutlineInputBorder(),
                prefixIcon: Icon(Icons.description),
              ),
              maxLines: 3,
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _attendeesController,
              decoration: const InputDecoration(
                labelText: 'Attendees (Comma-separated emails)',
                border: OutlineInputBorder(),
                prefixIcon: Icon(Icons.people),
                helperText: 'Enter email addresses separated by commas',
              ),
              keyboardType: TextInputType.emailAddress,
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: _handleSubmit,
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(vertical: 16),
              ),
              child: const Text('Create Booking'),
            ),
          ],
        ),
      ),
    );
  }
}
