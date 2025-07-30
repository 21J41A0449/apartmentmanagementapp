import { useQuery } from '@tanstack/react-query';
import { 
  Wrench, 
  Users, 
  CreditCard, 
  Megaphone, 
  AlertTriangle,
  Calendar,
  CheckCircle,
  Clock
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useBackend } from '../hooks/useBackend';

export default function Dashboard() {
  const backend = useBackend();

  const { data: maintenanceRequests } = useQuery({
    queryKey: ['maintenance-requests'],
    queryFn: () => backend.maintenance.listRequests(),
  });

  const { data: paymentDues } = useQuery({
    queryKey: ['payment-dues'],
    queryFn: () => backend.payments.listDues(),
  });

  const { data: announcements } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => backend.announcements.listAnnouncements(),
  });

  const { data: amenityBookings } = useQuery({
    queryKey: ['amenity-bookings'],
    queryFn: () => backend.amenities.listBookings(),
  });

  const pendingMaintenance = maintenanceRequests?.requests.filter(r => r.status === 'pending').length || 0;
  const pendingPayments = paymentDues?.dues.filter(d => d.status === 'pending').length || 0;
  const urgentAnnouncements = announcements?.announcements.filter(a => a.priority === 'urgent').length || 0;
  const upcomingBookings = amenityBookings?.bookings.filter(b => 
    new Date(b.bookingDate) >= new Date() && b.status === 'confirmed'
  ).length || 0;

  const stats = [
    {
      name: 'Pending Maintenance',
      value: pendingMaintenance,
      icon: Wrench,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100',
    },
    {
      name: 'Pending Payments',
      value: pendingPayments,
      icon: CreditCard,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
    },
    {
      name: 'Urgent Announcements',
      value: urgentAnnouncements,
      icon: Megaphone,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
    },
    {
      name: 'Upcoming Bookings',
      value: upcomingBookings,
      icon: Calendar,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'in_progress':
      case 'assigned':
        return 'bg-blue-100 text-blue-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600">Welcome to your apartment management dashboard</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.name}>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className={`rounded-md p-3 ${stat.bgColor}`}>
                    <Icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">{stat.name}</p>
                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Maintenance Requests */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              Recent Maintenance Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {maintenanceRequests?.requests.slice(0, 5).map((request) => (
                <div key={request.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{request.title}</p>
                    <p className="text-sm text-gray-600">{request.category}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getStatusColor(request.status)}>
                      {request.status.replace('_', ' ')}
                    </Badge>
                    <Badge className={getPriorityColor(request.urgency)}>
                      {request.urgency}
                    </Badge>
                  </div>
                </div>
              )) || (
                <p className="text-gray-500 text-center py-4">No maintenance requests</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Announcements */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5" />
              Recent Announcements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {announcements?.announcements.slice(0, 5).map((announcement) => (
                <div key={announcement.id} className="p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{announcement.title}</p>
                      <p className="text-sm text-gray-600 mt-1">{announcement.content}</p>
                    </div>
                    <Badge className={getPriorityColor(announcement.priority)}>
                      {announcement.priority}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">
                    {new Date(announcement.createdAt).toLocaleDateString()}
                  </p>
                </div>
              )) || (
                <p className="text-gray-500 text-center py-4">No announcements</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Pending Payments */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Pending Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {paymentDues?.dues.filter(d => d.status === 'pending').slice(0, 5).map((due) => (
                <div key={due.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">{due.title}</p>
                    <p className="text-sm text-gray-600">Due: {new Date(due.dueDate).toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-900">₹{due.amount}</p>
                    <Badge className={getStatusColor(due.status)}>
                      {due.status}
                    </Badge>
                  </div>
                </div>
              )) || (
                <p className="text-gray-500 text-center py-4">No pending payments</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Bookings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Upcoming Bookings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {amenityBookings?.bookings
                .filter(b => new Date(b.bookingDate) >= new Date() && b.status === 'confirmed')
                .slice(0, 5)
                .map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">Amenity #{booking.amenityId}</p>
                      <p className="text-sm text-gray-600">
                        {new Date(booking.bookingDate).toLocaleDateString()} • {booking.startTime} - {booking.endTime}
                      </p>
                    </div>
                    <Badge className={getStatusColor(booking.status)}>
                      {booking.status}
                    </Badge>
                  </div>
                )) || (
                <p className="text-gray-500 text-center py-4">No upcoming bookings</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
