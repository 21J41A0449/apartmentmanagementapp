import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { amenitiesDB } from "./db";
import { authDB } from "../auth/db";

export type AmenityType = "clubhouse" | "gym" | "pool" | "hall" | "court" | "garden" | "other";
export type BookingStatus = "confirmed" | "cancelled" | "completed";
export type PaymentStatus = "pending" | "paid" | "refunded";

export interface CreateAmenityRequest {
  name: string;
  description?: string;
  type: AmenityType;
  capacity?: number;
  hourlyRate?: number;
  operatingHoursStart?: string;
  operatingHoursEnd?: string;
  advanceBookingDays?: number;
  minBookingDuration?: number;
  maxBookingDuration?: number;
}

export interface Amenity {
  id: number;
  name: string;
  description?: string;
  type: AmenityType;
  capacity?: number;
  hourlyRate: number;
  isActive: boolean;
  operatingHoursStart?: string;
  operatingHoursEnd?: string;
  advanceBookingDays: number;
  minBookingDuration: number;
  maxBookingDuration: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateBookingRequest {
  amenityId: number;
  bookingDate: Date;
  startTime: string;
  endTime: string;
  purpose?: string;
  guestCount?: number;
}

export interface AmenityBooking {
  id: number;
  amenityId: number;
  userId: string;
  bookingDate: Date;
  startTime: string;
  endTime: string;
  purpose?: string;
  guestCount: number;
  totalAmount: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  apartmentNumber?: string;
  block?: string;
  floor?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListAmenitiesResponse {
  amenities: Amenity[];
}

export interface ListBookingsResponse {
  bookings: AmenityBooking[];
}

export interface GetAvailabilityRequest {
  amenityId: number;
  date: Date;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

export interface GetAvailabilityResponse {
  slots: TimeSlot[];
}

// Creates a new amenity (admin only).
export const createAmenity = api<CreateAmenityRequest, Amenity>(
  { auth: true, expose: true, method: "POST", path: "/amenities" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can create amenities");
    }
    
    const result = await amenitiesDB.queryRow<{id: number}>`
      INSERT INTO amenities (
        name, description, type, capacity, hourly_rate, operating_hours_start,
        operating_hours_end, advance_booking_days, min_booking_duration, max_booking_duration
      )
      VALUES (
        ${req.name}, ${req.description}, ${req.type}, ${req.capacity}, ${req.hourlyRate || 0},
        ${req.operatingHoursStart}, ${req.operatingHoursEnd}, ${req.advanceBookingDays || 30},
        ${req.minBookingDuration || 60}, ${req.maxBookingDuration || 480}
      )
      RETURNING id
    `;
    
    const amenity = await amenitiesDB.queryRow<Amenity>`
      SELECT id, name, description, type, capacity, hourly_rate as "hourlyRate", is_active as "isActive",
             operating_hours_start as "operatingHoursStart", operating_hours_end as "operatingHoursEnd",
             advance_booking_days as "advanceBookingDays", min_booking_duration as "minBookingDuration",
             max_booking_duration as "maxBookingDuration", created_at as "createdAt", updated_at as "updatedAt"
      FROM amenities 
      WHERE id = ${result!.id}
    `;
    
    return amenity!;
  }
);

// Lists all active amenities.
export const listAmenities = api<void, ListAmenitiesResponse>(
  { auth: true, expose: true, method: "GET", path: "/amenities" },
  async () => {
    const amenities = await amenitiesDB.queryAll<Amenity>`
      SELECT id, name, description, type, capacity, hourly_rate as "hourlyRate", is_active as "isActive",
             operating_hours_start as "operatingHoursStart", operating_hours_end as "operatingHoursEnd",
             advance_booking_days as "advanceBookingDays", min_booking_duration as "minBookingDuration",
             max_booking_duration as "maxBookingDuration", created_at as "createdAt", updated_at as "updatedAt"
      FROM amenities 
      WHERE is_active = true
      ORDER BY name ASC
    `;
    
    return { amenities };
  }
);

// Creates a new booking.
export const createBooking = api<CreateBookingRequest, AmenityBooking>(
  { auth: true, expose: true, method: "POST", path: "/amenities/bookings" },
  async (req) => {
    const auth = getAuthData()!;
    
    // Verify amenity exists and is active
    const amenity = await amenitiesDB.queryRow<{
      isActive: boolean;
      hourlyRate: number;
      advanceBookingDays: number;
      minBookingDuration: number;
      maxBookingDuration: number;
      operatingHoursStart?: string;
      operatingHoursEnd?: string;
    }>`
      SELECT is_active as "isActive", hourly_rate as "hourlyRate", 
             advance_booking_days as "advanceBookingDays",
             min_booking_duration as "minBookingDuration", 
             max_booking_duration as "maxBookingDuration",
             operating_hours_start as "operatingHoursStart",
             operating_hours_end as "operatingHoursEnd"
      FROM amenities 
      WHERE id = ${req.amenityId}
    `;
    
    if (!amenity) {
      throw APIError.notFound("Amenity not found");
    }
    
    if (!amenity.isActive) {
      throw APIError.invalidArgument("Amenity is not active");
    }
    
    // Validate booking date is within advance booking limit
    const today = new Date();
    const maxBookingDate = new Date(today);
    maxBookingDate.setDate(today.getDate() + amenity.advanceBookingDays);
    
    if (req.bookingDate > maxBookingDate) {
      throw APIError.invalidArgument(`Booking can only be made ${amenity.advanceBookingDays} days in advance`);
    }
    
    if (req.bookingDate < today) {
      throw APIError.invalidArgument("Cannot book for past dates");
    }
    
    // Calculate duration and validate
    const startTime = new Date(`1970-01-01T${req.startTime}:00`);
    const endTime = new Date(`1970-01-01T${req.endTime}:00`);
    const durationMinutes = (endTime.getTime() - startTime.getTime()) / (1000 * 60);
    
    if (durationMinutes < amenity.minBookingDuration) {
      throw APIError.invalidArgument(`Minimum booking duration is ${amenity.minBookingDuration} minutes`);
    }
    
    if (durationMinutes > amenity.maxBookingDuration) {
      throw APIError.invalidArgument(`Maximum booking duration is ${amenity.maxBookingDuration} minutes`);
    }
    
    // Check for overlapping bookings
    const overlapping = await amenitiesDB.queryRow<{count: number}>`
      SELECT COUNT(*) as count
      FROM amenity_bookings 
      WHERE amenity_id = ${req.amenityId} 
        AND booking_date = ${req.bookingDate}
        AND status = 'confirmed'
        AND (
          (start_time <= ${req.startTime} AND end_time > ${req.startTime})
          OR (start_time < ${req.endTime} AND end_time >= ${req.endTime})
          OR (start_time >= ${req.startTime} AND end_time <= ${req.endTime})
        )
    `;
    
    if (overlapping!.count > 0) {
      throw APIError.invalidArgument("Time slot is already booked");
    }
    
    // Calculate total amount
    const totalAmount = (durationMinutes / 60) * amenity.hourlyRate;
    
    // Get user's apartment info
    const user = await authDB.queryRow<{apartmentNumber?: string, block?: string, floor?: number}>`
      SELECT apartment_number as "apartmentNumber", block, floor 
      FROM users 
      WHERE id = ${auth.userID}
    `;
    
    const result = await amenitiesDB.queryRow<{id: number}>`
      INSERT INTO amenity_bookings (
        amenity_id, user_id, booking_date, start_time, end_time, purpose,
        guest_count, total_amount, apartment_number, block, floor
      )
      VALUES (
        ${req.amenityId}, ${auth.userID}, ${req.bookingDate}, ${req.startTime}, ${req.endTime},
        ${req.purpose}, ${req.guestCount || 1}, ${totalAmount}, 
        ${user?.apartmentNumber}, ${user?.block}, ${user?.floor}
      )
      RETURNING id
    `;
    
    const booking = await amenitiesDB.queryRow<AmenityBooking>`
      SELECT id, amenity_id as "amenityId", user_id as "userId", booking_date as "bookingDate",
             start_time as "startTime", end_time as "endTime", purpose, guest_count as "guestCount",
             total_amount as "totalAmount", status, payment_status as "paymentStatus",
             apartment_number as "apartmentNumber", block, floor,
             created_at as "createdAt", updated_at as "updatedAt"
      FROM amenity_bookings 
      WHERE id = ${result!.id}
    `;
    
    return booking!;
  }
);

// Lists bookings for the current user.
export const listBookings = api<void, ListBookingsResponse>(
  { auth: true, expose: true, method: "GET", path: "/amenities/bookings" },
  async () => {
    const auth = getAuthData()!;
    
    let query: string;
    let params: any[];
    
    if (auth.role === "resident") {
      query = `
        SELECT id, amenity_id as "amenityId", user_id as "userId", booking_date as "bookingDate",
               start_time as "startTime", end_time as "endTime", purpose, guest_count as "guestCount",
               total_amount as "totalAmount", status, payment_status as "paymentStatus",
               apartment_number as "apartmentNumber", block, floor,
               created_at as "createdAt", updated_at as "updatedAt"
        FROM amenity_bookings 
        WHERE user_id = $1
        ORDER BY booking_date DESC, start_time DESC
      `;
      params = [auth.userID];
    } else {
      query = `
        SELECT id, amenity_id as "amenityId", user_id as "userId", booking_date as "bookingDate",
               start_time as "startTime", end_time as "endTime", purpose, guest_count as "guestCount",
               total_amount as "totalAmount", status, payment_status as "paymentStatus",
               apartment_number as "apartmentNumber", block, floor,
               created_at as "createdAt", updated_at as "updatedAt"
        FROM amenity_bookings 
        ORDER BY booking_date DESC, start_time DESC
      `;
      params = [];
    }
    
    const bookings = await amenitiesDB.rawQueryAll<AmenityBooking>(query, ...params);
    
    return { bookings };
  }
);

// Gets availability for an amenity on a specific date.
export const getAvailability = api<GetAvailabilityRequest, GetAvailabilityResponse>(
  { auth: true, expose: true, method: "GET", path: "/amenities/:amenityId/availability" },
  async (req) => {
    // Get amenity operating hours
    const amenity = await amenitiesDB.queryRow<{
      operatingHoursStart?: string;
      operatingHoursEnd?: string;
      minBookingDuration: number;
    }>`
      SELECT operating_hours_start as "operatingHoursStart",
             operating_hours_end as "operatingHoursEnd",
             min_booking_duration as "minBookingDuration"
      FROM amenities 
      WHERE id = ${req.amenityId} AND is_active = true
    `;
    
    if (!amenity) {
      throw APIError.notFound("Amenity not found");
    }
    
    // Get existing bookings for the date
    const bookings = await amenitiesDB.queryAll<{startTime: string, endTime: string}>`
      SELECT start_time as "startTime", end_time as "endTime"
      FROM amenity_bookings 
      WHERE amenity_id = ${req.amenityId} 
        AND booking_date = ${req.date}
        AND status = 'confirmed'
      ORDER BY start_time ASC
    `;
    
    // Generate time slots (every 30 minutes)
    const slots: TimeSlot[] = [];
    const startHour = amenity.operatingHoursStart ? parseInt(amenity.operatingHoursStart.split(':')[0]) : 6;
    const endHour = amenity.operatingHoursEnd ? parseInt(amenity.operatingHoursEnd.split(':')[0]) : 22;
    
    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const startTime = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        const endMinute = minute + 30;
        const endTimeHour = endMinute >= 60 ? hour + 1 : hour;
        const endTimeMinute = endMinute >= 60 ? endMinute - 60 : endMinute;
        const endTime = `${endTimeHour.toString().padStart(2, '0')}:${endTimeMinute.toString().padStart(2, '0')}`;
        
        // Check if this slot conflicts with any booking
        const isAvailable = !bookings.some(booking => 
          (startTime >= booking.startTime && startTime < booking.endTime) ||
          (endTime > booking.startTime && endTime <= booking.endTime) ||
          (startTime <= booking.startTime && endTime >= booking.endTime)
        );
        
        slots.push({
          startTime,
          endTime,
          isAvailable
        });
      }
    }
    
    return { slots };
  }
);

// Cancels a booking.
export const cancelBooking = api<{id: number}, AmenityBooking>(
  { auth: true, expose: true, method: "PUT", path: "/amenities/bookings/:id/cancel" },
  async (req) => {
    const auth = getAuthData()!;
    
    const booking = await amenitiesDB.queryRow<{userId: string, bookingDate: Date}>`
      SELECT user_id as "userId", booking_date as "bookingDate"
      FROM amenity_bookings 
      WHERE id = ${req.id}
    `;
    
    if (!booking) {
      throw APIError.notFound("Booking not found");
    }
    
    if (auth.role === "resident" && booking.userId !== auth.userID) {
      throw APIError.permissionDenied("Access denied");
    }
    
    // Check if booking can be cancelled (at least 24 hours before)
    const now = new Date();
    const bookingDateTime = new Date(booking.bookingDate);
    const timeDiff = bookingDateTime.getTime() - now.getTime();
    const hoursDiff = timeDiff / (1000 * 3600);
    
    if (hoursDiff < 24 && auth.role === "resident") {
      throw APIError.invalidArgument("Bookings can only be cancelled at least 24 hours in advance");
    }
    
    await amenitiesDB.exec`
      UPDATE amenity_bookings 
      SET status = 'cancelled', updated_at = NOW()
      WHERE id = ${req.id}
    `;
    
    const updatedBooking = await amenitiesDB.queryRow<AmenityBooking>`
      SELECT id, amenity_id as "amenityId", user_id as "userId", booking_date as "bookingDate",
             start_time as "startTime", end_time as "endTime", purpose, guest_count as "guestCount",
             total_amount as "totalAmount", status, payment_status as "paymentStatus",
             apartment_number as "apartmentNumber", block, floor,
             created_at as "createdAt", updated_at as "updatedAt"
      FROM amenity_bookings 
      WHERE id = ${req.id}
    `;
    
    return updatedBooking!;
  }
);
