import apiClient from './api';

export function fetchRooms({ signal } = {}) {
  return apiClient.get('/rooms', { signal }).then((response) => response.data.rooms);
}

export function fetchSlots(roomId, date, { signal } = {}) {
  return apiClient
    .get('/rooms/slots', { params: { roomId, date }, signal })
    .then((response) => response.data.slots);
}

export function createBooking(payload) {
  return apiClient.post('/bookings', payload).then((response) => response.data.booking);
}

export function fetchBookings({ status, search, page, limit, signal } = {}) {
  const params = status ? { status } : {};
  if (search && search.trim()) params.search = search.trim();
  if (page) params.page = page;
  if (limit) params.limit = limit;
  return apiClient.get('/bookings', { params, signal }).then((response) => response.data.bookings);
}

export function cancelBooking(bookingId) {
  return apiClient.delete(`/bookings/${bookingId}`).then((response) => response.data);
}

export function fetchBookingStats({ signal } = {}) {
  return apiClient.get('/bookings/stats', { signal }).then((response) => response.data.stats);
}

export function approveBooking(bookingId) {
  return apiClient
    .patch(`/bookings/${bookingId}/approve`)
    .then((response) => response.data.booking);
}

export function rejectBooking(bookingId, rejectReason) {
  return apiClient
    .patch(`/bookings/${bookingId}/reject`, { rejectReason })
    .then((response) => response.data.booking);
}

function addTwoHours(time) {
  const [hour, minute] = time.split(':').map(Number);
  const nextHour = Math.min(hour + 2, 23);
  return `${String(nextHour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function buildEndOptions(slots, startTime) {
  if (!startTime) return [];

  const startIndex = slots.findIndex((slot) => slot.slot === startTime);
  if (startIndex < 0) return [];

  const ends = [addTwoHours(startTime)];

  for (let index = startIndex + 1; index < slots.length; index += 1) {
    if (!slots[index].available) break;
    ends.push(addTwoHours(slots[index].slot));
  }

  return [...new Set(ends)];
}
