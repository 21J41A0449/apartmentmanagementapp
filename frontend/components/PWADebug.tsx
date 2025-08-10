import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { usePWA } from '../hooks/usePWA';
import { useToast } from '@/components/ui/use-toast';

export default function PWADebug() {
  const [debugInfo, setDebugInfo] = useState<any>({});
  const { isInstallable, isInstalled, isStandalone, showInstallPrompt, isServiceWorkerRegistered } = usePWA();
  const { toast } = useToast();

  useEffect(() => {
    const getDebugInfo = async () => {
      const info = {
        // Environment info
        protocol: window.location.protocol,
        hostname: window.location.hostname,
        userAgent: navigator.userAgent.substring(0, 100) + '...',
        
        // PWA capabilities
        hasServiceWorker: 'serviceWorker' in navigator,
        hasPushManager: 'PushManager' in window,
        hasNotification: 'Notification' in window,
        
        // PWA status
        isInstallable,
        isInstalled,
        isStandalone,
        isServiceWorkerRegistered,
        
        // Notification permission
        notificationPermission: Notification.permission,
        
        // Display mode
        displayMode: window.matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser',
        
        // Service worker status
        serviceWorkerController: navigator.serviceWorker?.controller ? 'Active' : 'None',
      };

      // Check for manifest
      try {
        const manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement;
        info.manifestUrl = manifestLink?.href || 'Not found';
        
        if (manifestLink?.href) {
          const response = await fetch(manifestLink.href);
          const manifest = await response.json();
          info.manifestValid = !!manifest.name;
          info.manifestName = manifest.name;
        }
      } catch (error) {
        info.manifestError = 'Failed to load manifest';
      }

      setDebugInfo(info);
    };

    getDebugInfo();
  }, [isInstallable, isInstalled, isStandalone, isServiceWorkerRegistered]);

  const handleForceInstall = async () => {
    try {
      await showInstallPrompt();
      toast({
        title: 'Install Attempted',
        description: 'Install prompt was triggered',
      });
    } catch (error: any) {
      toast({
        title: 'Install Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const testNotification = () => {
    if ('Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification('Test Notification', {
          body: 'This is a test notification from the PWA',
          icon: '/icon-192x192.png',
        });
        toast({
          title: 'Notification Sent',
          description: 'Test notification was sent',
        });
      } else {
        Notification.requestPermission().then((permission) => {
          if (permission === 'granted') {
            new Notification('Permission Granted', {
              body: 'Notifications are now enabled',
              icon: '/icon-192x192.png',
            });
          }
        });
      }
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle>PWA Debug Information</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(debugInfo).map(([key, value]) => (
            <div key={key} className="flex justify-between items-center p-2 bg-gray-50 rounded">
              <span className="font-medium text-sm">{key.replace(/([A-Z])/g, ' $1').toLowerCase()}:</span>
              <Badge variant={
                typeof value === 'boolean' 
                  ? (value ? 'default' : 'secondary')
                  : 'outline'
              }>
                {String(value)}
              </Badge>
            </div>
          ))}
        </div>
        
        <div className="flex flex-wrap gap-2 pt-4 border-t">
          <Button onClick={handleForceInstall} size="sm">
            Force Install Prompt
          </Button>
          <Button onClick={testNotification} size="sm" variant="outline">
            Test Notification
          </Button>
          <Button 
            onClick={() => window.location.reload()} 
            size="sm" 
            variant="outline"
          >
            Reload Page
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
