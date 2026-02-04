/**
 * Time slot utilities for 30-minute intervals from 08:30 to 20:00
 * Total: 23 slots (08:30, 09:00, 09:30, ..., 19:30)
 */

const START_HOUR = 8;
const START_MINUTE = 30;
const END_HOUR = 20;
const END_MINUTE = 0;
const SLOT_DURATION_MINUTES = 30;
const TOTAL_SLOTS = 23; // From 08:30 to 20:00 (23 slots)

/**
 * Convert slot number to time string (e.g., 0 -> "08:30", 1 -> "09:00")
 */
function slotToTime(slot) {
  if (slot < 0 || slot >= TOTAL_SLOTS) {
    throw new Error(`Invalid slot number: ${slot}. Must be between 0 and ${TOTAL_SLOTS - 1}`);
  }
  
  const totalMinutes = START_HOUR * 60 + START_MINUTE + slot * SLOT_DURATION_MINUTES;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Convert time string to slot number (e.g., "08:30" -> 0, "09:00" -> 1)
 */
function timeToSlot(timeString) {
  const [hours, minutes] = timeString.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes;
  const startMinutes = START_HOUR * 60 + START_MINUTE;
  
  if (totalMinutes < startMinutes || totalMinutes >= END_HOUR * 60 + END_MINUTE) {
    throw new Error(`Time ${timeString} is outside booking hours (08:30-20:00)`);
  }
  
  const slot = (totalMinutes - startMinutes) / SLOT_DURATION_MINUTES;
  
  if (!Number.isInteger(slot)) {
    throw new Error(`Time ${timeString} does not align with 30-minute slots`);
  }
  
  return slot;
}

/**
 * Get all available time slots
 */
function getAllSlots() {
  return Array.from({ length: TOTAL_SLOTS }, (_, i) => ({
    slot: i,
    time: slotToTime(i),
    label: slotToTime(i)
  }));
}

/**
 * Check if two slot ranges overlap
 */
function slotsOverlap(start1, end1, start2, end2) {
  return start1 < end2 && start2 < end1;
}

module.exports = {
  START_HOUR,
  START_MINUTE,
  END_HOUR,
  END_MINUTE,
  SLOT_DURATION_MINUTES,
  TOTAL_SLOTS,
  slotToTime,
  timeToSlot,
  getAllSlots,
  slotsOverlap
};
