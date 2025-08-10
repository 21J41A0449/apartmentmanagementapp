import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';

interface NotificationManagerProps {
  className?: string;
}

export default function NotificationManager({ className }: NotificationManagerProps) {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);

  const backend = useBackend();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Check if push notifications are supported
  useEffect(() => {
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      setIsSupported(true);
      setPermission(Notification.permission);
      checkSubscriptionStatus();
    }
  }, []);

  const { data: vapidKey } = useQuery({
    queryKey: ['vapid-key'],
    queryFn: () => backend.notifications.getVAPIDPublicKey(),
    enabled: isSupported,
  });

  const { data: preferences, refetch: refetchPreferences } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: () => backend.notifications.getNotificationPreferences(),
    enabled: isSupported,
  });

  const subscribeMutation = useMutation({
    mutationFn: async () => {
      if (!vapidKey?.publicKey) {
        throw new Error('VAPID key not available');
      }

      // Check if running on HTTPS or localhost
      if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        throw new Error('Push notifications require HTTPS or localhost. Current protocol: ' + location.protocol);
      }

      console.log('Environment check passed:', {
        protocol: location.protocol,
        hostname: location.hostname,
        vapidKey: vapidKey?.publicKey ? 'Available' : 'Missing'
      });

      // Request permission
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error('Notification permission denied');
      }

      // Check if service worker is supported
      if (!('serviceWorker' in navigator)) {
        throw new Error('Service Worker not supported');
      }

      // Register service worker
      let registration;
      try {
        registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/'
        });
        console.log('Service Worker registered:', registration);
      } catch (error) {
        console.error('Service Worker registration failed:', error);
        throw new Error('Failed to register service worker');
      }

      // Wait for service worker to be ready
      await navigator.serviceWorker.ready;
      console.log('Service Worker ready');

      // Check if push manager is available
      if (!registration.pushManager) {
        throw new Error('Push messaging not supported');
      }

      // Subscribe to push notifications
      let subscription;
      try {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey.publicKey),
        });
        console.log('Push subscription created:', subscription);
      } catch (error) {
        console.error('Push subscription failed:', error);
        throw new Error('Failed to create push subscription');
      }

      // Send subscription to backend
      try {
        await backend.notifications.subscribeToPush({
          subscription: {
            endpoint: subscription.endpoint,
            keys: {
              p256dh: arrayBufferToBase64(subscription.getKey('p256dh')!),
              auth: arrayBufferToBase64(subscription.getKey('auth')!),
            },
          },
          userAgent: navigator.userAgent,
        });
        console.log('Subscription sent to backend successfully');
      } catch (error) {
        console.error('Failed to send subscription to backend:', error);
        throw new Error('Failed to register with server');
      }

      return subscription;
    },
    onSuccess: () => {
      setIsSubscribed(true);
      setPermission('granted');
      toast({
        title: 'Success',
        description: 'Push notifications enabled successfully',
      });
    },
    onError: (error) => {
      console.error('Failed to subscribe to push notifications:', error);
      let errorMessage = 'Failed to enable push notifications';
      
      if (error instanceof Error) {
        if (error.message.includes('HTTPS')) {
          errorMessage = 'Push notifications require HTTPS. Please use a secure connection.';
        } else if (error.message.includes('VAPID')) {
          errorMessage = 'Push notification service not configured properly.';
        } else if (error.message.includes('permission')) {
          errorMessage = 'Notification permission denied. Please allow notifications in your browser.';
        } else if (error.message.includes('Service Worker')) {
          errorMessage = 'Service Worker registration failed. Please refresh the page.';
        } else {
          errorMessage = `Error: ${error.message}`;
        }
      }
      
      toast({
        title: 'Push Notification Error',
        description: errorMessage,
        variant: 'destructive',
      });
    },
  });

  const unsubscribeMutation = useMutation({
    mutationFn: async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          await backend.notifications.unsubscribeFromPush({
            endpoint: subscription.endpoint,
          });
          await subscription.unsubscribe();
        }
      }
    },
    onSuccess: () => {
      setIsSubscribed(false);
      toast({
        title: 'Success',
        description: 'Push notifications disabled',
      });
    },
    onError: (error) => {
      console.error('Failed to unsubscribe from push notifications:', error);
      toast({
        title: 'Error',
        description: 'Failed to disable push notifications',
        variant: 'destructive',
      });
    },
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: (updates: any) => backend.notifications.updateNotificationPreferences(updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] });
      toast({
        title: 'Success',
        description: 'Notification preferences updated',
      });
    },
    onError: (error) => {
      console.error('Failed to update preferences:', error);
      toast({
        title: 'Error',
        description: 'Failed to update preferences',
        variant: 'destructive',
      });
    },
  });

  const checkSubscriptionStatus = async () => {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        const subscription = await registration.pushManager.getSubscription();
        setIsSubscribed(!!subscription);
      }
    } catch (error) {
      console.error('Failed to check subscription status:', error);
    }
  };

  const handleToggleNotifications = () => {
    if (isSubscribed) {
      unsubscribeMutation.mutate();
    } else {
      subscribeMutation.mutate();
    }
  };

  const handlePreferenceChange = (key: string, value: boolean) => {
    updatePreferencesMutation.mutate({ [key]: value });
  };

  if (!isSupported) {
    return null;
  }

  return (
    <div className={className}>
      <div className="flex items-center gap-2">
        <Button
          variant={isSubscribed ? "default" : "outline"}
          size="sm"
          onClick={handleToggleNotifications}
          disabled={subscribeMutation.isPending || unsubscribeMutation.isPending}
        >
          {isSubscribed ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
          {subscribeMutation.isPending || unsubscribeMutation.isPending ? 'Loading...' : 
           isSubscribed ? 'Notifications On' : 'Enable Notifications'}
        </Button>

        {isSubscribed && (
          <Dialog open={isPreferencesOpen} onOpenChange={setIsPreferencesOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="sm">
                <Settings className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Notification Preferences</DialogTitle>
              </DialogHeader>
              {preferences && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="maintenance">Maintenance Updates</Label>
                    <Switch
                      id="maintenance"
                      checked={preferences.maintenanceUpdates}
                      onCheckedChange={(checked) => handlePreferenceChange('maintenanceUpdates', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="payments">Payment Reminders</Label>
                    <Switch
                      id="payments"
                      checked={preferences.paymentReminders}
                      onCheckedChange={(checked) => handlePreferenceChange('paymentReminders', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="announcements">Announcements</Label>
                    <Switch
                      id="announcements"
                      checked={preferences.announcements}
                      onCheckedChange={(checked) => handlePreferenceChange('announcements', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="visitors">Visitor Arrivals</Label>
                    <Switch
                      id="visitors"
                      checked={preferences.visitorArrivals}
                      onCheckedChange={(checked) => handlePreferenceChange('visitorArrivals', checked)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="general">General Notifications</Label>
                    <Switch
                      id="general"
                      checked={preferences.generalNotifications}
                      onCheckedChange={(checked) => handlePreferenceChange('generalNotifications', checked)}
                    />
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
}

// Helper functions
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}
