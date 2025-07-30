import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Calendar, Clock, MapPin, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';
import type { CreateBookingRequest } from '~backend/amenities/amenities';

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

  const backend = useBackend();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: amenities, isLoading: amenitiesLoading } = useQuery({
    queryKey: ['amenities'],
    queryFn: () => backend.amenities.listAmenities(),
  });

  const { data: bookings, isLoading: bookingsLoading } = useQuery({
    queryKey: ['amenity-bookings'],
    queryFn: () => backend.amenities.listBookings(),
  });

  const bookingMutation = useMutation({
    mutationFn: (data: CreateBookingRequest) => backend.amenities.createBooking(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['amenity-bookings'] });
      setIsBookingOpen(false);
      setSelectedAmenity(null);
      toast({
        title: 'Success',
        description: 'Amenity booked successfully',
      });
    },
    onError: (error) => {
      console.error('Error booking amenity:', error);
      toast({
        title: 'Error',
        description: 'Failed to book amenity',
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
        title: 'Error',
        description: 'Failed to cancel booking',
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
    setIsBookingOpen(true);
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    bookingMutation.mutate(bookingData);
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
    return <div className="flex justify-center py-8">Loading...</div>;
  }

  const upcomingBookings = bookings?.bookings.filter(b => 
    new Date(b.bookingDate) >= new Date() && b.status === 'confirmed'
  ) || [];

  return (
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
                    Cancel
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
                <Label>Amenity</Label>
                <p className="text-gray-900">{selectedAmenity.name}</p>
              </div>
              <div>
                <Label>Date</Label>
                <Input
                  type="date"
                  value={bookingData.bookingDate.toISOString().split('T')[0]}
                  onChange={(e) => setBookingData({ ...bookingData, bookingDate: new Date(e.target.value) })}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    value={bookingData.startTime}
                    onChange={(e) => setBookingData({ ...bookingData, startTime: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label>End Time</Label>
                  <Input
                    type="time"
                    value={bookingData.endTime}
                    onChange={(e) => setBookingData({ ...bookingData, endTime: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div>
                <Label>Purpose</Label>
                <Textarea
                  value={bookingData.purpose}
                  onChange={(e) => setBookingData({ ...bookingData, purpose: e.target.value })}
                  placeholder="Purpose of booking (optional)"
                />
              </div>
              <div>
                <Label>Guest Count</Label>
                <Input
                  type="number"
                  min="1"
                  max={selectedAmenity.capacity || 100}
                  value={bookingData.guestCount}
                  onChange={(e) => setBookingData({ ...bookingData, guestCount: parseInt(e.target.value) })}
                  required
                />
              </div>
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
  );
}
