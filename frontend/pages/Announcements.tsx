import { useQuery } from '@tanstack/react-query';
import { Megaphone, Calendar, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useBackend } from '../hooks/useBackend';

export default function Announcements() {
  const backend = useBackend();

  const { data: announcements, isLoading } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => backend.announcements.listAnnouncements(),
  });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'normal':
        return 'bg-blue-100 text-blue-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'emergency':
        return 'bg-red-100 text-red-800';
      case 'maintenance':
        return 'bg-orange-100 text-orange-800';
      case 'event':
        return 'bg-purple-100 text-purple-800';
      case 'notice':
        return 'bg-blue-100 text-blue-800';
      case 'general':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityIcon = (priority: string) => {
    if (priority === 'urgent' || priority === 'high') {
      return <AlertTriangle className="h-4 w-4" />;
    }
    return <Megaphone className="h-4 w-4" />;
  };

  if (isLoading) {
    return <div className="flex justify-center py-8">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Announcements</h1>
        <p className="text-gray-600">Stay updated with community announcements and notices</p>
      </div>

      <div className="space-y-4">
        {announcements?.announcements.map((announcement) => (
          <Card key={announcement.id} className={announcement.priority === 'urgent' ? 'border-red-200 bg-red-50' : ''}>
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className={`rounded-md p-2 ${announcement.priority === 'urgent' ? 'bg-red-100' : 'bg-blue-100'}`}>
                  {getPriorityIcon(announcement.priority)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">{announcement.title}</h3>
                    <Badge className={getPriorityColor(announcement.priority)}>
                      {announcement.priority}
                    </Badge>
                    <Badge className={getTypeColor(announcement.type)}>
                      {announcement.type}
                    </Badge>
                  </div>
                  <p className="text-gray-700 mb-3 whitespace-pre-wrap">{announcement.content}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      <span>{new Date(announcement.createdAt).toLocaleDateString()}</span>
                    </div>
                    {announcement.targetAudience !== 'all' && (
                      <span>Target: {announcement.targetAudience}</span>
                    )}
                    {announcement.expiresAt && (
                      <span>Expires: {new Date(announcement.expiresAt).toLocaleDateString()}</span>
                    )}
                  </div>
                  {(announcement.targetBlocks.length > 0 || announcement.targetFloors.length > 0) && (
                    <div className="mt-2 text-sm text-gray-500">
                      {announcement.targetBlocks.length > 0 && (
                        <span>Blocks: {announcement.targetBlocks.join(', ')} </span>
                      )}
                      {announcement.targetFloors.length > 0 && (
                        <span>Floors: {announcement.targetFloors.join(', ')}</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )) || (
          <Card>
            <CardContent className="p-6 text-center">
              <p className="text-gray-500">No announcements available</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
