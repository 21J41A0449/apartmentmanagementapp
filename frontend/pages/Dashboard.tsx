import { useQuery } from '@tanstack/react-query';
import { 
  Wrench, 
  Users, 
  CreditCard, 
  Megaphone, 
  AlertTriangle,
  Calendar,
  CheckCircle,
  Clock,
  TrendingUp,
  Activity,
  Bell,
  Home,
  Zap,
  RefreshCw,
  Sparkles,
  Star,
  Heart,
  Flame
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useBackend } from '../hooks/useBackend';
import InstallPWA from '../components/InstallPWA';
import PWADebug from '../components/PWADebug';
import NotificationManager from '../components/NotificationManager';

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
        return 'bg-gradient-to-r from-yellow-400 to-orange-500 text-white font-bold shadow-lg border-0';
      case 'in_progress':
      case 'assigned':
        return 'bg-gradient-to-r from-blue-400 to-indigo-600 text-white font-bold shadow-lg border-0';
      case 'completed':
        return 'bg-gradient-to-r from-green-400 to-emerald-600 text-white font-bold shadow-lg border-0';
      case 'cancelled':
        return 'bg-gradient-to-r from-gray-400 to-slate-600 text-white font-bold shadow-lg border-0';
      default:
        return 'bg-gradient-to-r from-gray-400 to-slate-600 text-white font-bold shadow-lg border-0';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-gradient-to-r from-red-500 to-pink-600 text-white font-bold shadow-lg border-0 animate-pulse';
      case 'high':
        return 'bg-gradient-to-r from-orange-400 to-red-500 text-white font-bold shadow-lg border-0';
      case 'medium':
        return 'bg-gradient-to-r from-yellow-400 to-orange-500 text-white font-bold shadow-lg border-0';
      case 'low':
        return 'bg-gradient-to-r from-green-400 to-teal-500 text-white font-bold shadow-lg border-0';
      default:
        return 'bg-gradient-to-r from-gray-400 to-slate-600 text-white font-bold shadow-lg border-0';
    }
  };

  return (
<div className="space-y-8 bg-gradient-to-br from-pink-500 via-red-500 to-yellow-500 min-h-screen p-6">
      <div className="text-center py-8">
        <h1 className="text-5xl font-extrabold text-white drop-shadow-2xl mb-4 animate-pulse">🏠 Dashboard</h1>
        <p className="text-white text-xl opacity-90">Welcome to your vibrant apartment management dashboard ✨</p>
      </div>

      {/* PWA Install Banner */}
      <InstallPWA variant="banner" className="mb-6" />
      
      {/* Notification Manager */}
      <Card className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-xl border-0 mb-6">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-white bg-opacity-20 rounded-full p-2">
                <Bell className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  🔔 Push Notifications
                </p>
                <p className="text-xs text-white opacity-90">
                  Stay updated with important alerts
                </p>
              </div>
            </div>
            <NotificationManager />
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.name} className="bg-gradient-to-br from-blue-600 via-purple-600 to-pink-600 text-white shadow-2xl border-0">
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="rounded-full p-3 bg-white bg-opacity-20 backdrop-blur-sm">
                    <Icon className="h-8 w-8 text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-semibold text-white opacity-90">{stat.name}</p>
                    <p className="text-3xl font-bold text-white">{stat.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Recent Maintenance Requests */}
        <Card className="bg-gradient-to-br from-orange-400 to-red-500 text-white shadow-xl border-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-white">
              <Wrench className="h-6 w-6 text-yellow-200" />
              <Sparkles className="h-4 w-4 text-yellow-200" />
              Recent Maintenance Requests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {maintenanceRequests?.requests.slice(0, 5).map((request) => (
                <div key={request.id} className="flex items-center justify-between p-4 bg-white bg-opacity-20 backdrop-blur-sm rounded-xl border border-white/30">
                  <div className="flex-1">
                    <p className="font-bold text-white">{request.title}</p>
                    <p className="text-sm text-white opacity-80">{request.category}</p>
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
                <p className="text-white opacity-70 text-center py-4">No maintenance requests</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Announcements */}
        <Card className="bg-gradient-to-br from-green-400 to-blue-500 text-white shadow-xl border-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-white">
              <Megaphone className="h-6 w-6 text-yellow-200" />
              <Bell className="h-4 w-4 text-yellow-200" />
              Recent Announcements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {announcements?.announcements.slice(0, 5).map((announcement) => (
                <div key={announcement.id} className="p-4 bg-white bg-opacity-20 backdrop-blur-sm rounded-xl border border-white/30">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-bold text-white">{announcement.title}</p>
                      <p className="text-sm text-white opacity-80 mt-1">{announcement.content}</p>
                    </div>
                    <Badge className={getPriorityColor(announcement.priority)}>
                      {announcement.priority}
                    </Badge>
                  </div>
                  <p className="text-xs text-white opacity-60 mt-2">
                    {new Date(announcement.createdAt).toLocaleDateString()}
                  </p>
                </div>
              )) || (
                <p className="text-white opacity-70 text-center py-4">No announcements</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Pending Payments */}
        <Card className="bg-gradient-to-br from-purple-500 to-pink-600 text-white shadow-xl border-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-white">
              <CreditCard className="h-6 w-6 text-yellow-200" />
              <TrendingUp className="h-4 w-4 text-yellow-200" />
              Pending Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {paymentDues?.dues.filter(d => d.status === 'pending').slice(0, 5).map((due) => (
                <div key={due.id} className="flex items-center justify-between p-4 bg-white bg-opacity-20 backdrop-blur-sm rounded-xl border border-white/30">
                  <div className="flex-1">
                    <p className="font-bold text-white">{due.title}</p>
                    <p className="text-sm text-white opacity-80">Due: {new Date(due.dueDate).toLocaleDateString()}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-white text-xl">₹{due.amount}</p>
                    <Badge className={getStatusColor(due.status)}>
                      {due.status}
                    </Badge>
                  </div>
                </div>
              )) || (
                <p className="text-white opacity-70 text-center py-4">No pending payments</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Bookings */}
        <Card className="bg-gradient-to-br from-teal-400 to-cyan-600 text-white shadow-xl border-0">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-white">
              <Calendar className="h-6 w-6 text-yellow-200" />
              <Star className="h-4 w-4 text-yellow-200" />
              Upcoming Bookings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {amenityBookings?.bookings
                .filter(b => new Date(b.bookingDate) >= new Date() && b.status === 'confirmed')
                .slice(0, 5)
                .map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between p-4 bg-white bg-opacity-20 backdrop-blur-sm rounded-xl border border-white/30">
                    <div className="flex-1">
                      <p className="font-bold text-white">Amenity #{booking.amenityId}</p>
                      <p className="text-sm text-white opacity-80">
                        {new Date(booking.bookingDate).toLocaleDateString()} • {booking.startTime} - {booking.endTime}
                      </p>
                    </div>
                    <Badge className={getStatusColor(booking.status)}>
                      {booking.status}
                    </Badge>
                  </div>
                )) || (
                <p className="text-white opacity-70 text-center py-4">No upcoming bookings</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* PWA Debug Info */}
      <PWADebug />
    </div>
  );
}
