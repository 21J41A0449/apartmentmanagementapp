import { useQuery } from '@tanstack/react-query';
import { Bell, Clock, CheckCircle, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useBackend } from '../hooks/useBackend';
import NotificationManager from '../components/NotificationManager';

export default function Notifications() {
  const backend = useBackend();

  const { data: logs, isLoading } = useQuery({
    queryKey: ['notification-logs'],
    queryFn: () => backend.notifications.listNotificationLogs(),
  });

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'maintenance':
        return 'bg-orange-100 text-orange-800';
      case 'payment':
        return 'bg-green-100 text-green-800';
      case 'announcement':
        return 'bg-blue-100 text-blue-800';
      case 'visitor':
        return 'bg-purple-100 text-purple-800';
      case 'general':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'sent':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'delivered':
        return <CheckCircle className="h-4 w-4" />;
      case 'sent':
        return <Clock className="h-4 w-4" />;
      case 'failed':
        return <XCircle className="h-4 w-4" />;
      default:
        return <Bell className="h-4 w-4" />;
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-8">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="text-gray-600">Manage your notification settings and view notification history</p>
        </div>
        <NotificationManager />
      </div>

      {/* Notification History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notification History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {logs?.logs.map((log) => (
              <div key={log.id} className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
                <div className={`rounded-md p-2 ${getTypeColor(log.type)}`}>
                  {getStatusIcon(log.deliveryStatus)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">{log.title}</h3>
                    <Badge className={getTypeColor(log.type)}>
                      {log.type}
                    </Badge>
                    <Badge className={getStatusColor(log.deliveryStatus)}>
                      {log.deliveryStatus}
                    </Badge>
                  </div>
                  <p className="text-gray-600 mb-2">{log.body}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>{new Date(log.sentAt).toLocaleString()}</span>
                    </div>
                    {log.errorMessage && (
                      <span className="text-red-600">Error: {log.errorMessage}</span>
                    )}
                  </div>
                  {log.data && Object.keys(log.data).length > 0 && (
                    <details className="mt-2">
                      <summary className="text-sm text-gray-500 cursor-pointer">Additional Data</summary>
                      <pre className="text-xs text-gray-600 mt-1 p-2 bg-gray-100 rounded overflow-auto">
                        {JSON.stringify(log.data, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              </div>
            )) || (
              <p className="text-gray-500 text-center py-4">No notifications found</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
