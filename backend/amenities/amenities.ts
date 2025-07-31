import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { amenitiesDB } from "./db";
import { authDB } from "../auth/db";
import { validateForm, commonRules, createValidationError } from "../utils/validation";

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

// Validation rules for amenity creation
const createAmenityRules = {
  name: { ...commonRules.name, maxLength: 100 },
  description: { maxLength: 500 },
  type: { 
    required: true,
    custom: (value: string) => {
      const validTypes = ["clubhouse", "gym", "pool", "hall", "court", "garden", "other"];
      if (!validTypes.includes(value)) {
        return 'Please select a valid amenity type';
      }
      return null;
    }
  },
  capacity: {
    min: 1,
    max: 1000,
    custom: (value: number) => {
      if (value !== undefined && (!Number.isInteger(value) || value < 1)) {
        return 'Capacity must be a positive whole number';
      }
      return null;
    }
  },
  hourlyRate: {
    min: 0,
    custom: (value: number) => {
      if (value !== undefined && (typeof value !== 'number' || value < 0)) {
        return 'Hourly rate must be a non-negative number';
      }
      return null;
    }
  },
  operatingHoursStart: commonRules.time,
  operatingHoursEnd: commonRules.time,
  advanceBookingDays: {
    min: 1,
    max: 365,
    custom: (value: number) => {
      if (value !== undefined && (!Number.isInteger(value) || value < 1 || value > 365)) {
        return 'Advance booking days must be between 1 and 365';
      }
      return null;
    }
  },
  minBookingDuration: {
    min: 15,
    max: 1440,
    custom: (value: number) => {
      if (value !== undefined && (!Number.isInteger(value) || value < 15)) {
        return 'Minimum booking duration must be at least 15 minutes';
      }
      return null;
    }
  },
  maxBookingDuration: {
    min: 30,
    max: 1440,
    custom: (value: number) => {
      if (value !== undefined && (!Number.isInteger(value) || value < 30)) {
        return 'Maximum booking duration must be at least 30 minutes';
      }
      return null;
    }
  }
};

// Validation rules for booking creation
const createBookingRules = {
  amenityId: commonRules.positiveInteger,
  bookingDate: commonRules.futureDate,
  startTime: { ...commonRules.time, required: true },
  endTime: { ...commonRules.time, required: true },
  purpose: { maxLength: 500 },
  guestCount: {
    min: 1,
    max: 100,
    custom: (value: number) => {
      if (value !== undefined && (!Number.isInteger(value) || value < 1)) {
        return 'Guest count must be at least 1';
      }
      return null;
    }
  }
};

// Creates a new amenity (admin only).
export const createAmenity = api<CreateAmenityRequest, Amenity>(
  { auth: true, expose: true, method: "POST", path: "/amenities" },
  async (req) => {
    const auth = getAuthData()!;
    
    if (auth.role !== "admin") {
      throw APIError.permissionDenied("Only admins can create amenities");
    }

    // Validate input
    const errors = validateForm(req, createAmenityRules);
    if (Object.keys(errors).length > 0) {
      throw APIError.invalidArgument(`Validation failed: ${Object.values(errors).join(', ')}`);
    }

    // Additional validation for operating hours
    if (req.operatingHoursStart && req.operatingHoursEnd) {
      const startTime = new Date(`1970-01-01T${req.operatingHoursStart}:00`);
      const endTime = new Date(`1970-01-01T${req.operatingHoursEnd}:00`);
      
      if (startTime >= endTime) {
        throw APIError.invalidArgument("Operating end time must be after start time");
      }
    }

    // Validate min/max booking duration relationship
    const minDuration = req.minBookingDuration || 60;
    const maxDuration = req.maxBookingDuration || 480;
    
    if (minDuration >= maxDuration) {
      throw APIError.invalidArgument("Maximum booking duration must be greater than minimum booking duration");
    }
    
    const result = await amenitiesDB.queryRow<{id: number}>`
      INSERT INTO amenities (
        name, description, type, capacity, hourly_rate, operating_hours_start,
        operating_hours_end, advance_booking_days, min_booking_duration, max_booking_duration
      )
      VALUES (
        ${req.name}, ${req.description}, ${req.type}, ${req.capacity}, ${req.hourlyRate || 0},
        ${req.operatingHoursStart}, ${req.operatingHoursEnd}, ${req.advanceBookingDays || 30},
        ${minDuration}, ${maxDuration}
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
    
    // Validate input
    const errors = validateForm(req, createBookingRules);
    if (Object.keys(errors).length > 0) {
      throw APIError.invalidArgument(`Validation failed: ${Object.values(errors).join(', ')}`);
    }

    // Validate time range
    const startTime = new Date(`1970-01-01T${req.startTime}:00`);
    const endTime = new Date(`1970-01-01T${req.endTime}:00`);
    
    if (startTime >= endTime) {
      throw APIError.invalidArgument("End time must be after start time");
    }

    // Verify amenity exists and is active
    const amenity = await amenitiesDB.queryRow<{
      isActive: boolean;
      hourlyRate: number;
      capacity?: number;
      advanceBookingDays: number;
      minBookingDuration: number;
      maxBookingDuration: number;
      operatingHoursStart?: string;
      operatingHoursEnd?: string;
    }>`
      SELECT is_active as "isActive", hourly_rate as "hourlyRate", capacity,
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
      throw APIError.invalidArgument("Amenity is not available for booking");
    }

    // Validate guest count against capacity
    const guestCount = req.guestCount || 1;
    if (amenity.capacity && guestCount > amenity.capacity) {
      throw APIError.invalidArgument(`Guest count (${guestCount}) exceeds amenity capacity (${amenity.capacity})`);
    }
    
    // Validate booking date is within advance booking limit
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const bookingDate = new Date(req.bookingDate);
    bookingDate.setHours(0, 0, 0, 0);
    const maxBookingDate = new Date(today);
    maxBookingDate.setDate(today.getDate() + amenity.advanceBookingDays);
    
    if (bookingDate > maxBookingDate) {
      throw APIError.invalidArgument(`Booking can only be made ${amenity.advanceBookingDays} days in advance`);
    }
    
    if (bookingDate < today) {
      throw APIError.invalidArgument("Cannot book for past dates");
    }

    // Validate operating hours
    if (amenity.operatingHoursStart && amenity.operatingHoursEnd) {
      const opStart = new Date(`1970-01-01T${amenity.operatingHoursStart}:00`);
      const opEnd = new Date(`1970-01-01T${amenity.operatingHoursEnd}:00`);
      
      if (startTime < opStart || endTime > opEnd) {
        throw APIError.invalidArgument(`Booking must be within operating hours (${amenity.operatingHoursStart} - ${amenity.operatingHoursEnd})`);
      }
    }
    
    // Calculate duration and validate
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
      throw APIError.invalidArgument("This time slot is already booked. Please choose a different time.");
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
        ${req.purpose}, ${guestCount}, ${totalAmount}, 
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
    // Validate input
    if (!req.amenityId || req.amenityId <= 0) {
      throw APIError.invalidArgument("Invalid amenity ID");
    }

    if (!req.date || isNaN(new Date(req.date).getTime())) {
      throw APIError.invalidArgument("Invalid date");
    }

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
      throw APIError.notFound("Amenity not found or not available");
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
    
    if (!req.id || req.id <= 0) {
      throw APIError.invalidArgument("Invalid booking ID");
    }
    
    const booking = await amenitiesDB.queryRow<{userId: string, bookingDate: Date, status: string}>`
      SELECT user_id as "userId", booking_date as "bookingDate", status
      FROM amenity_bookings 
      WHERE id = ${req.id}
    `;
    
    if (!booking) {
      throw APIError.notFound("Booking not found");
    }

    if (booking.status === 'cancelled') {
      throw APIError.invalidArgument("Booking is already cancelled");
    }

    if (booking.status === 'completed') {
      throw APIError.invalidArgument("Cannot cancel a completed booking");
    }
    
    if (auth.role === "resident" && booking.userId !== auth.userID) {
      throw APIError.permissionDenied("You can only cancel your own bookings");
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
