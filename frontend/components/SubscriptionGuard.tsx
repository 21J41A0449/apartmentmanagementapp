import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { AlertTriangle, CreditCard, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';

interface SubscriptionGuardProps {
  children: React.ReactNode;
}

export default function SubscriptionGuard({ children }: SubscriptionGuardProps) {
  const backend = useBackend();

  const { data: access, isLoading: accessLoading } = useQuery({
    queryKey: ['billing-access'],
    queryFn: () => backend.billing.checkAccess(),
    retry: false,
  });

  const { data: subscription, isLoading: subscriptionLoading } = useQuery({
    queryKey: ['subscription'],
    queryFn: () => backend.billing.getSubscription(),
    retry: false,
  });

  if (accessLoading || subscriptionLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // If user has access, show the app
  if (access?.hasAccess) {
    return (
      <>
        {children}
        {subscription && (
          <SubscriptionBanner subscription={subscription} />
        )}
      </>
    );
  }

  // Show subscription required screen
  return <SubscriptionRequired access={access} subscription={subscription} />;
}

function SubscriptionBanner({ subscription }: { subscription: any }) {
  if (!subscription.isTrialActive || subscription.daysRemaining > 7) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Card className="w-80 border-orange-200 bg-orange-50">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="h-4 w-4 text-orange-600" />
            <span className="font-medium text-orange-900">Trial Ending Soon</span>
          </div>
          <p className="text-sm text-orange-800 mb-3">
            Your free trial ends in {subscription.daysRemaining} days. Subscribe to continue using the app.
          </p>
          <Button size="sm" className="w-full">
            Subscribe Now
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function SubscriptionRequired({ access, subscription }: { access: any; subscription: any }) {
  const backend = useBackend();
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createSubscriptionMutation = useMutation({
    mutationFn: async (data) => {
      console.log('mutationFn called with data:', data);
      try {
        const result = await backend.billing.createSubscription(data);
        console.log('createSubscription API result:', result);
        return result;
      } catch (error) {
        console.error('API call failed:', error);
        throw error;
      }
    },
    onSuccess: (data) => {
      console.log('createSubscription success:', data);
      // Invalidate and refetch access and subscription queries
      queryClient.invalidateQueries({ queryKey: ['billing-access'] });
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      toast({
        title: "🎉 Trial Started!",
        description: "Your 30-day free trial has been activated. Enjoy full access to all features!",
      });
    },
    onError: (error: any) => {
      console.error('createSubscription error:', error);
      console.error('Error details:', {
        message: error?.message,
        cause: error?.cause,
        stack: error?.stack,
        response: error?.response,
        status: error?.status,
        errorCode: error?.code
      });
      
      let errorMessage = "Failed to start trial. Please try again.";
      
      if (error?.message?.includes('already has a subscription')) {
        errorMessage = "You already have an active subscription.";
      } else if (error?.message?.includes('Authentication')) {
        errorMessage = "Authentication failed. Please sign out and back in.";
      } else if (error?.message?.includes('network') || error?.code === 'NETWORK_ERROR') {
        errorMessage = "Network error. Please check your connection and try again.";
      } else if (error?.cause?.message) {
        errorMessage = error.cause.message;
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      toast({
        title: "❌ Error Starting Trial",
        description: errorMessage,
        variant: "destructive",
      });
    },
    retry: (failureCount, error) => {
      // Retry up to 2 times for network errors
      if (failureCount < 2 && (error?.code === 'NETWORK_ERROR' || error?.message?.includes('network'))) {
        return true;
      }
      return false;
    },
    retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const handleStartTrial = async () => {
    try {
      console.log('Starting trial for user:', userId);
      if (!userId) {
        console.error('User ID not available');
        toast({
          title: "Authentication Error",
          description: "User not authenticated. Please try signing out and back in.",
          variant: "destructive",
        });
        return;
      }
      console.log('Calling createSubscription with userId:', userId);
      await createSubscriptionMutation.mutateAsync({ userId: userId! });
    } catch (error) {
      console.error('Error in handleStartTrial:', error);
      // Error is already handled in the mutation's onError
    }
  };

  const handleSubscribe = async () => {
    try {
      await backend.billing.convertToPaid();
      window.location.reload();
    } catch (error) {
      console.error('Error subscribing:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-4">
              <CreditCard className="h-6 w-6 text-blue-600" />
            </div>
            <CardTitle className="text-xl">Subscription Required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {!subscription ? (
              // No subscription - offer trial
              <div className="text-center space-y-4">
                <p className="text-gray-600">
                  Start your free 30-day trial to access all apartment management features.
                </p>
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Calendar className="h-5 w-5 text-blue-600" />
                    <span className="font-medium text-blue-900">Free Trial</span>
                  </div>
                  <p className="text-sm text-blue-800">30 days free, then ₹1,200/month</p>
                </div>
                <Button 
                  onClick={handleStartTrial} 
                  className="w-full"
                  disabled={createSubscriptionMutation.isPending}
                >
                  {createSubscriptionMutation.isPending ? 'Starting Trial...' : 'Start Free Trial'}
                </Button>
              </div>
            ) : subscription.isTrialActive ? (
              // Trial expired
              <div className="text-center space-y-4">
                <p className="text-gray-600">
                  Your free trial has ended. Subscribe to continue using the app.
                </p>
                <div className="bg-green-50 p-4 rounded-lg">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <CreditCard className="h-5 w-5 text-green-600" />
                    <span className="font-medium text-green-900">Monthly Subscription</span>
                  </div>
                  <p className="text-2xl font-bold text-green-900">₹1,200</p>
                  <p className="text-sm text-green-800">per month</p>
                </div>
                <Button onClick={handleSubscribe} className="w-full">
                  Subscribe Now
                </Button>
              </div>
            ) : (
              // Subscription expired or cancelled
              <div className="text-center space-y-4">
                <p className="text-gray-600">
                  Your subscription has {access?.reason?.includes('expired') ? 'expired' : 'been cancelled'}. 
                  Renew to continue using the app.
                </p>
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <CreditCard className="h-5 w-5 text-blue-600" />
                    <span className="font-medium text-blue-900">Renew Subscription</span>
                  </div>
                  <p className="text-2xl font-bold text-blue-900">₹1,200</p>
                  <p className="text-sm text-blue-800">per month</p>
                </div>
                <Button onClick={handleSubscribe} className="w-full">
                  Renew Subscription
                </Button>
              </div>
            )}

            <div className="text-center">
              <p className="text-xs text-gray-500">
                Secure payment • Cancel anytime • No hidden fees
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
