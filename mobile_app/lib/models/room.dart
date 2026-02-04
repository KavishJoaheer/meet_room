class Room {
  final int id;
  final String name;
  final int capacity;
  final String nfcTagId;
  final String status;

  Room({
    required this.id,
    required this.name,
    required this.capacity,
    required this.nfcTagId,
    required this.status,
  });

  factory Room.fromJson(Map<String, dynamic> json) {
    return Room(
      id: json['id'] as int,
      name: json['name'] as String,
      capacity: json['capacity'] as int? ?? 10,
      nfcTagId: json['nfc_tag_id'] as String,
      status: json['status'] as String? ?? 'available',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'capacity': capacity,
      'nfc_tag_id': nfcTagId,
      'status': status,
    };
  }

  bool get isAvailable => status == 'available';
  bool get isBooked => status == 'booked';
  bool get isOccupied => status == 'occupied';
}
