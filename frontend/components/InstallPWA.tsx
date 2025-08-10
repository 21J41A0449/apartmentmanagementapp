import { Download, Smartphone, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { usePWA } from '../hooks/usePWA';
import { useToast } from '@/components/ui/use-toast';

interface InstallPWAProps {
  className?: string;
  variant?: 'button' | 'card' | 'banner';
}

export default function InstallPWA({ className, variant = 'button' }: InstallPWAProps) {
  const { isInstallable, isInstalled, isStandalone, showInstallPrompt } = usePWA();
  const { toast } = useToast();

  const handleInstall = async () => {
    try {
      await showInstallPrompt();
      toast({
        title: 'Success!',
        description: 'App installed successfully. You can now use it from your home screen.',
      });
    } catch (error) {
      console.error('Install failed:', error);
      
      let errorMessage = 'Unable to install the app. Please try again later.';
      
      if (error instanceof Error) {
        if (error.message.includes('not available')) {
          errorMessage = 'Install prompt not available. The app may already be installed or your browser doesn\'t support installation.';
        } else if (error.message.includes('dismissed')) {
          errorMessage = 'Installation was cancelled.';
        } else if (error.message.includes('criteria')) {
          errorMessage = 'App doesn\'t meet installation criteria. Please ensure you\'re using HTTPS and have a valid service worker.';
        } else {
          errorMessage = `Install error: ${error.message}`;
        }
      }
      
      toast({
        title: 'Install Failed',
        description: errorMessage,
        variant: 'destructive',
      });
    }
  };

  // For debugging: show install button even if not installable
  // Comment out the line below to always show the install button for testing
  // if (isInstalled || isStandalone || !isInstallable) {
  //   return null;
  // }

  if (variant === 'card') {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="flex items-center space-x-4">
            <div className="flex-shrink-0">
              <Smartphone className="h-8 w-8 text-blue-600" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-900">Install App</h3>
              <p className="text-sm text-gray-600">
                Install our app on your device for a better experience and offline access.
              </p>
            </div>
            <Button onClick={handleInstall} className="flex-shrink-0">
              <Download className="h-4 w-4 mr-2" />
              Install
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (variant === 'banner') {
    return (
      <div className={`bg-gradient-to-r from-indigo-600 to-purple-600 border-2 border-white rounded-xl p-4 shadow-2xl ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-white bg-opacity-20 rounded-full p-2">
              <Smartphone className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">
                📱 Install Apartment App
              </p>
              <p className="text-xs text-white opacity-90">
                Get quick access and offline features ✨
              </p>
            </div>
          </div>
          <Button size="sm" onClick={handleInstall} className="bg-white text-indigo-600 hover:bg-gray-100 font-bold">
            Install
          </Button>
        </div>
      </div>
    );
  }

  // Default button variant
  return (
    <Button 
      onClick={handleInstall} 
      variant="outline" 
      size="sm"
      className={className}
    >
      <Download className="h-4 w-4 mr-2" />
      Install App
    </Button>
  );
}

// Status indicator component to show PWA status
export function PWAStatus({ className }: { className?: string }) {
  const { isInstalled, isStandalone, isServiceWorkerRegistered } = usePWA();

  if (!isServiceWorkerRegistered && !isInstalled) {
    return null;
  }

  return (
    <div className={`flex items-center space-x-2 text-sm ${className}`}>
      {(isInstalled || isStandalone) && (
        <div className="flex items-center space-x-1 text-green-600">
          <Check className="h-4 w-4" />
          <span>App Installed</span>
        </div>
      )}
      {isServiceWorkerRegistered && (
        <div className="flex items-center space-x-1 text-blue-600">
          <div className="h-2 w-2 bg-blue-600 rounded-full"></div>
          <span>Offline Ready</span>
        </div>
      )}
    </div>
  );
}
