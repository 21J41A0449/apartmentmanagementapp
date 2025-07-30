import { useQuery } from '@tanstack/react-query';
import { Phone, MapPin, Clock, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useBackend } from '../hooks/useBackend';

export default function EmergencyContacts() {
  const backend = useBackend();

  const { data: contacts, isLoading } = useQuery({
    queryKey: ['emergency-contacts'],
    queryFn: () => backend.emergency.listContacts(),
  });

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'hospital':
        return 'bg-red-100 text-red-800';
      case 'police':
        return 'bg-blue-100 text-blue-800';
      case 'fire':
        return 'bg-orange-100 text-orange-800';
      case 'ambulance':
        return 'bg-red-100 text-red-800';
      case 'utility':
        return 'bg-yellow-100 text-yellow-800';
      case 'maintenance':
        return 'bg-green-100 text-green-800';
      case 'security':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'hospital':
      case 'ambulance':
        return <AlertTriangle className="h-5 w-5 text-red-600" />;
      case 'police':
        return <AlertTriangle className="h-5 w-5 text-blue-600" />;
      case 'fire':
        return <AlertTriangle className="h-5 w-5 text-orange-600" />;
      default:
        return <Phone className="h-5 w-5 text-gray-600" />;
    }
  };

  const handleCall = (phone: string) => {
    window.open(`tel:${phone}`, '_self');
  };

  if (isLoading) {
    return <div className="flex justify-center py-8">Loading...</div>;
  }

  // Group contacts by category
  const groupedContacts = contacts?.contacts.reduce((acc, contact) => {
    if (!acc[contact.category]) {
      acc[contact.category] = [];
    }
    acc[contact.category].push(contact);
    return acc;
  }, {} as Record<string, typeof contacts.contacts>) || {};

  const categoryOrder = ['hospital', 'ambulance', 'police', 'fire', 'security', 'utility', 'maintenance', 'other'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Emergency Contacts</h1>
        <p className="text-gray-600">Important contact numbers for emergencies and services</p>
      </div>

      <div className="grid gap-6">
        {categoryOrder.map((category) => {
          const categoryContacts = groupedContacts[category];
          if (!categoryContacts || categoryContacts.length === 0) return null;

          return (
            <Card key={category}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 capitalize">
                  {getCategoryIcon(category)}
                  {category}
                  <Badge className={getCategoryColor(category)}>
                    {categoryContacts.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  {categoryContacts.map((contact) => (
                    <Card key={contact.id} className="border">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <h3 className="font-semibold text-gray-900">{contact.name}</h3>
                            {contact.description && (
                              <p className="text-sm text-gray-600 mt-1">{contact.description}</p>
                            )}
                          </div>
                          {contact.is24x7 && (
                            <Badge variant="outline" className="text-xs">
                              24/7
                            </Badge>
                          )}
                        </div>
                        
                        <div className="space-y-2 text-sm text-gray-600 mb-3">
                          <div className="flex items-center gap-2">
                            <Phone className="h-4 w-4" />
                            <span className="font-medium">{contact.phone}</span>
                          </div>
                          
                          {contact.address && (
                            <div className="flex items-start gap-2">
                              <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
                              <span>{contact.address}</span>
                            </div>
                          )}
                          
                          {contact.operatingHours && !contact.is24x7 && (
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4" />
                              <span>{contact.operatingHours}</span>
                            </div>
                          )}
                        </div>
                        
                        <Button 
                          size="sm" 
                          className="w-full"
                          onClick={() => handleCall(contact.phone)}
                        >
                          <Phone className="h-4 w-4 mr-2" />
                          Call Now
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {Object.keys(groupedContacts).length === 0 && (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-gray-500">No emergency contacts available</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
