class Booking {
  final int id;
  final int roomId;
  final int userId;
  final String bookingDate;
  final int startSlot;
  final int endSlot;
  final String? description;
  final String? attendees;
  final String status;
  final DateTime? checkedInAt;
  final DateTime? checkedOutAt;
  final String? roomName;
  final String? userName;
  final bool? userCheckedIn; // Per-user check-in status from nfc_events

  Booking({
    required this.id,
    required this.roomId,
    required this.userId,
    required this.bookingDate,
    required this.startSlot,
    required this.endSlot,
    this.description,
    this.attendees,
    required this.status,
    this.checkedInAt,
    this.checkedOutAt,
    this.roomName,
    this.userName,
    this.userCheckedIn,
  });

  factory Booking.fromJson(Map<String, dynamic> json) {
    return Booking(
      id: json['id'] as int,
      roomId: json['room_id'] as int,
      userId: json['user_id'] as int,
      bookingDate: json['booking_date'] as String,
      startSlot: json['start_slot'] as int,
      endSlot: json['end_slot'] as int,
      description: json['description'] as String?,
      attendees: json['attendees'] as String?,
      status: json['status'] as String,
      checkedInAt: json['checked_in_at'] != null
          ? DateTime.parse(json['checked_in_at'])
          : null,
      checkedOutAt: json['checked_out_at'] != null
          ? DateTime.parse(json['checked_out_at'])
          : null,
      roomName: json['room_name'] as String?,
      userName: json['user_name'] as String?,
      // Parse user_checked_in: PostgreSQL returns boolean, but JSON might be string or bool
      userCheckedIn: json['user_checked_in'] == null 
        ? null 
        : json['user_checked_in'] is bool 
          ? json['user_checked_in'] as bool
          : json['user_checked_in'].toString().toLowerCase() == 'true',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'room_id': roomId,
      'user_id': userId,
      'booking_date': bookingDate,
      'start_slot': startSlot,
      'end_slot': endSlot,
      'description': description,
      'attendees': attendees,
      'status': status,
    };
  }

  String getTimeFromSlot(int slot) {
    final totalMinutes = 510 + (slot * 30);
    final hours = totalMinutes ~/ 60;
    final minutes = totalMinutes % 60;
    return '${hours.toString().padLeft(2, '0')}:${minutes.toString().padLeft(2, '0')}';
  }

  String get startTime => getTimeFromSlot(startSlot);
  String get endTime => getTimeFromSlot(endSlot);

  bool get isUpcoming => status == 'upcoming';
  bool get isOngoing => status == 'ongoing';
  bool get isFinished => status == 'finished';
  bool get isCancelled => status == 'cancelled';
  // Use per-user check-in status if available, otherwise fall back to booking-level checked_in_at
  bool get isCheckedIn => userCheckedIn ?? (checkedInAt != null);
}
