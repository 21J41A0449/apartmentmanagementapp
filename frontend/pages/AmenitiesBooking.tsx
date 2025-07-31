import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Calendar, Clock, MapPin, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';
import { validateForm, commonRules, getErrorMessage } from '../utils/validation';
import { InputField, TextareaField } from '../components/FormField';
import ErrorBoundary from '../components/ErrorBoundary';
import type { CreateBookingRequest } from '~backend/amenities/amenities';

const bookingValidationRules = {
  amenityId: commonRules.positiveInteger,
  bookingDate: commonRules.futureDate,
  startTime: { ...commonRules.time, required: true },
  endTime: { ...commonRules.time, required: true },
  purpose: { maxLength: 500 },
  guestCount: {
    required: true,
    min: 1,
    max: 100,
    custom: (value: number) => {
      if (!Number.isInteger(value) || value < 1) {
        return 'Guest count must be at least 1';
      }
      return null;
    }
  }
};

export default function AmenitiesBooking() {
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [selectedAmenity, setSelectedAmenity] = useState<any>(null);
  const [bookingData, setBookingData] = useState<CreateBookingRequest>({
    amenityId: 0,
    bookingDate: new Date(),
    startTime: '',
    endTime: '',
    purpose: '',
    guestCount: 1,
  });
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const backend = useBackend();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: amenities, isLoading: amenitiesLoading, error: amenitiesError } = useQuery({
    queryKey: ['amenities'],
    queryFn: () => backend.amenities.listAmenities(),
    retry: 2,
  });

  const { data: bookings, isLoading: bookingsLoading, error: bookingsError } = useQuery({
    queryKey: ['amenity-bookings'],
    queryFn: () => backend.amenities.listBookings(),
    retry: 2,
  });

  const bookingMutation = useMutation({
    mutationFn: (data: CreateBookingRequest) => backend.amenities.createBooking(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['amenity-bookings'] });
      setIsBookingOpen(false);
      setSelectedAmenity(null);
      setValidationErrors({});
      toast({
        title: 'Success',
        description: 'Amenity booked successfully',
      });
    },
    onError: (error) => {
      console.error('Error booking amenity:', error);
      toast({
        title: 'Booking Failed',
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => backend.amenities.cancelBooking({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['amenity-bookings'] });
      toast({
        title: 'Success',
        description: 'Booking cancelled successfully',
      });
    },
    onError: (error) => {
      console.error('Error cancelling booking:', error);
      toast({
        title: 'Cancellation Failed',
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    },
  });

  const handleBookAmenity = (amenity: any) => {
    setSelectedAmenity(amenity);
    setBookingData({
      amenityId: amenity.id,
      bookingDate: new Date(),
      startTime: '',
      endTime: '',
      purpose: '',
      guestCount: 1,
    });
    setValidationErrors({});
    setIsBookingOpen(true);
  };

  const validateBookingData = () => {
    const errors = validateForm(bookingData, bookingValidationRules);
    
    // Additional validation for time range
    if (bookingData.startTime && bookingData.endTime) {
      const startTime = new Date(`1970-01-01T${bookingData.startTime}:00`);
      const endTime = new Date(`1970-01-01T${bookingData.endTime}:00`);
      
      if (startTime >= endTime) {
        errors.endTime = 'End time must be after start time';
      }
    }

    // Validate guest count against amenity capacity
    if (selectedAmenity?.capacity && bookingData.guestCount > selectedAmenity.capacity) {
      errors.guestCount = `Guest count cannot exceed amenity capacity (${selectedAmenity.capacity})`;
    }

    return errors;
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    
    const errors = validateBookingData();
    setValidationErrors(errors);
    
    if (Object.keys(errors).length === 0) {
      bookingMutation.mutate(bookingData);
    } else {
      toast({
        title: 'Validation Error',
        description: 'Please correct the errors in the form',
        variant: 'destructive',
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'clubhouse':
        return 'bg-purple-100 text-purple-800';
      case 'gym':
        return 'bg-orange-100 text-orange-800';
      case 'pool':
        return 'bg-blue-100 text-blue-800';
      case 'hall':
        return 'bg-green-100 text-green-800';
      case 'court':
        return 'bg-red-100 text-red-800';
      case 'garden':
        return 'bg-emerald-100 text-emerald-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (amenitiesLoading || bookingsLoading) {
    return (
      <div className="flex justify-center items-center py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading amenities...</p>
        </div>
      </div>
    );
  }

  if (amenitiesError || bookingsError) {
    return (
      <Card className="max-w-md mx-auto mt-8">
        <CardContent className="p-6 text-center">
          <p className="text-red-600 mb-4">
            {getErrorMessage(amenitiesError || bookingsError)}
          </p>
          <Button onClick={() => window.location.reload()}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const upcomingBookings = bookings?.bookings.filter(b => 
    new Date(b.bookingDate) >= new Date() && b.status === 'confirmed'
  ) || [];

  return (
    <ErrorBoundary>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Amenities Booking</h1>
          <p className="text-gray-600">Book common spaces and amenities for your events</p>
        </div>

        {/* Available Amenities */}
        <Card>
          <CardHeader>
            <CardTitle>Available Amenities</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {amenities?.amenities.map((amenity) => (
                <Card key={amenity.id} className="border">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-gray-900">{amenity.name}</h3>
                      <Badge className={getTypeColor(amenity.type)}>
                        {amenity.type}
                      </Badge>
                    </div>
                    {amenity.description && (
                      <p className="text-gray-600 text-sm mb-3">{amenity.description}</p>
                    )}
                    <div className="space-y-1 text-sm text-gray-500 mb-3">
                      {amenity.capacity && (
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4" />
                          <span>Capacity: {amenity.capacity}</span>
                        </div>
                      )}
                      {amenity.hourlyRate > 0 && (
                        <div className="flex items-center gap-1">
                          <span>₹{amenity.hourlyRate}/hour</span>
                        </div>
                      )}
                      {amenity.operatingHoursStart && amenity.operatingHoursEnd && (
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          <span>{amenity.operatingHoursStart} - {amenity.operatingHoursEnd}</span>
                        </div>
                      )}
                    </div>
                    <Button 
                      size="sm" 
                      className="w-full"
                      onClick={() => handleBookAmenity(amenity)}
                    >
                      Book Now
                    </Button>
                  </CardContent>
                </Card>
              )) || (
                <p className="text-gray-500 text-center py-4 col-span-full">No amenities available</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* My Bookings */}
        <Card>
          <CardHeader>
            <CardTitle>My Bookings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {bookings?.bookings.map((booking) => (
                <div key={booking.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-gray-900">Amenity #{booking.amenityId}</h3>
                      <Badge className={getStatusColor(booking.status)}>
                        {booking.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        <span>{new Date(booking.bookingDate).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        <span>{booking.startTime} - {booking.endTime}</span>
                      </div>
                      {booking.guestCount > 1 && (
                        <div className="flex items-center gap-1">
                          <Users className="h-4 w-4" />
                          <span>{booking.guestCount} guests</span>
                        </div>
                      )}
                      {booking.totalAmount > 0 && (
                        <span className="font-medium">₹{booking.totalAmount}</span>
                      )}
                    </div>
                    {booking.purpose && (
                      <p className="text-sm text-gray-600 mt-1">{booking.purpose}</p>
                    )}
                  </div>
                  {booking.status === 'confirmed' && new Date(booking.bookingDate) > new Date() && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => cancelMutation.mutate(booking.id)}
                      disabled={cancelMutation.isPending}
                    >
                      {cancelMutation.isPending ? 'Cancelling...' : 'Cancel'}
                    </Button>
                  )}
                </div>
              )) || (
                <p className="text-gray-500 text-center py-4">No bookings found</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Booking Dialog */}
        <Dialog open={isBookingOpen} onOpenChange={setIsBookingOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Book Amenity</DialogTitle>
            </DialogHeader>
            {selectedAmenity && (
              <form onSubmit={handleSubmitBooking} className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Amenity</label>
                  <p className="text-gray-900">{selectedAmenity.name}</p>
                  {selectedAmenity.capacity && (
                    <p className="text-sm text-gray-500">Maximum capacity: {selectedAmenity.capacity} guests</p>
                  )}
                </div>
                
                <InputField
                  label="Date"
                  type="date"
                  value={bookingData.bookingDate.toISOString().split('T')[0]}
                  onChange={(value) => setBookingData({ ...bookingData, bookingDate: new Date(value as string) })}
                  error={validationErrors.bookingDate}
                  required
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <InputField
                    label="Start Time"
                    type="time"
                    value={bookingData.startTime}
                    onChange={(value) => setBookingData({ ...bookingData, startTime: value as string })}
                    error={validationErrors.startTime}
                    required
                  />
                  <InputField
                    label="End Time"
                    type="time"
                    value={bookingData.endTime}
                    onChange={(value) => setBookingData({ ...bookingData, endTime: value as string })}
                    error={validationErrors.endTime}
                    required
                  />
                </div>
                
                <TextareaField
                  label="Purpose"
                  value={bookingData.purpose || ''}
                  onChange={(value) => setBookingData({ ...bookingData, purpose: value })}
                  placeholder="Purpose of booking (optional)"
                  error={validationErrors.purpose}
                />
                
                <InputField
                  label="Guest Count"
                  type="number"
                  value={bookingData.guestCount}
                  onChange={(value) => setBookingData({ ...bookingData, guestCount: value as number })}
                  min={1}
                  max={selectedAmenity.capacity || 100}
                  error={validationErrors.guestCount}
                  required
                />
                
                {selectedAmenity.hourlyRate > 0 && (
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <p className="text-sm text-blue-800">
                      Rate: ₹{selectedAmenity.hourlyRate}/hour
                    </p>
                  </div>
                )}
                
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsBookingOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={bookingMutation.isPending}>
                    {bookingMutation.isPending ? 'Booking...' : 'Book Amenity'}
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  );
}
