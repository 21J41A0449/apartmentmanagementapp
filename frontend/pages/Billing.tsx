import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Calendar, CheckCircle, AlertTriangle, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';
import type { ProcessPaymentRequest } from '~backend/billing/billing';

export default function Billing() {
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<any>(null);
  const [paymentData, setPaymentData] = useState<ProcessPaymentRequest>({
    paymentId: 0,
    paymentMethod: 'upi',
  });

  const backend = useBackend();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: subscription, isLoading: subscriptionLoading } = useQuery({
    queryKey: ['subscription'],
    queryFn: () => backend.billing.getSubscription(),
  });

  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ['billing-payments'],
    queryFn: () => backend.billing.listPayments(),
  });

  const convertMutation = useMutation({
    mutationFn: () => backend.billing.convertToPaid(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      queryClient.invalidateQueries({ queryKey: ['billing-access'] });
      toast({
        title: 'Success',
        description: 'Successfully subscribed to monthly plan',
      });
    },
    onError: (error) => {
      console.error('Error converting to paid:', error);
      toast({
        title: 'Error',
        description: 'Failed to subscribe',
        variant: 'destructive',
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => backend.billing.cancelSubscription(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      toast({
        title: 'Success',
        description: 'Subscription cancelled successfully',
      });
    },
    onError: (error) => {
      console.error('Error cancelling subscription:', error);
      toast({
        title: 'Error',
        description: 'Failed to cancel subscription',
        variant: 'destructive',
      });
    },
  });

  const paymentMutation = useMutation({
    mutationFn: (data: ProcessPaymentRequest) => backend.billing.processPayment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-payments'] });
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
      setIsPaymentOpen(false);
      setSelectedPayment(null);
      toast({
        title: 'Success',
        description: 'Payment processed successfully',
      });
    },
    onError: (error) => {
      console.error('Error processing payment:', error);
      toast({
        title: 'Error',
        description: 'Failed to process payment',
        variant: 'destructive',
      });
    },
  });

  const handlePayment = (payment: any) => {
    setSelectedPayment(payment);
    setPaymentData({
      paymentId: payment.id,
      paymentMethod: 'upi',
    });
    setIsPaymentOpen(true);
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    paymentMutation.mutate(paymentData);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'trial':
        return 'bg-blue-100 text-blue-800';
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      case 'expired':
        return 'bg-red-100 text-red-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (subscriptionLoading || paymentsLoading) {
    return <div className="flex justify-center py-8">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Billing & Subscription</h1>
        <p className="text-gray-600">Manage your subscription and payment history</p>
      </div>

      {/* Subscription Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Subscription Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          {subscription ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">
                      {subscription.isTrialActive ? 'Free Trial' : 'Monthly Subscription'}
                    </h3>
                    <Badge className={getStatusColor(subscription.subscription.status)}>
                      {subscription.subscription.status}
                    </Badge>
                  </div>
                  <p className="text-gray-600">
                    {subscription.isTrialActive 
                      ? `${subscription.daysRemaining} days remaining in trial`
                      : subscription.daysRemaining > 0 
                        ? `${subscription.daysRemaining} days remaining`
                        : 'Subscription expired'
                    }
                  </p>
                </div>
                <div className="text-right">
                  {subscription.isTrialActive ? (
                    <p className="text-2xl font-bold text-green-600">Free</p>
                  ) : (
                    <p className="text-2xl font-bold text-gray-900">₹1,200/month</p>
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                {subscription.isTrialActive && (
                  <Button onClick={() => convertMutation.mutate()} disabled={convertMutation.isPending}>
                    {convertMutation.isPending ? 'Converting...' : 'Subscribe Now'}
                  </Button>
                )}
                {subscription.subscription.status === 'active' && (
                  <Button 
                    variant="outline" 
                    onClick={() => cancelMutation.mutate()} 
                    disabled={cancelMutation.isPending}
                  >
                    {cancelMutation.isPending ? 'Cancelling...' : 'Cancel Subscription'}
                  </Button>
                )}
              </div>

              {subscription.nextPaymentDue && (
                <div className="p-4 bg-yellow-50 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-600" />
                    <span className="font-medium text-yellow-900">Payment Due</span>
                  </div>
                  <p className="text-sm text-yellow-800">
                    Next payment of ₹{subscription.nextPaymentDue.amount} is due on{' '}
                    {new Date(subscription.nextPaymentDue.dueDate).toLocaleDateString()}
                  </p>
                  <Button 
                    size="sm" 
                    className="mt-2"
                    onClick={() => handlePayment(subscription.nextPaymentDue)}
                  >
                    Pay Now
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-4">No subscription found</p>
              <Button>Start Free Trial</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            Payment History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {payments?.payments.map((payment) => (
              <div key={payment.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">Payment #{payment.id}</h3>
                    <Badge className={getStatusColor(payment.status)}>
                      {payment.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      <span>
                        {new Date(payment.billingPeriodStart).toLocaleDateString()} - {' '}
                        {new Date(payment.billingPeriodEnd).toLocaleDateString()}
                      </span>
                    </div>
                    <span>Due: {new Date(payment.dueDate).toLocaleDateString()}</span>
                    {payment.paidAt && (
                      <span>Paid: {new Date(payment.paidAt).toLocaleDateString()}</span>
                    )}
                  </div>
                  {payment.paymentMethod && (
                    <p className="text-sm text-gray-500 mt-1">
                      Method: {payment.paymentMethod}
                      {payment.transactionId && ` • TxnID: ${payment.transactionId}`}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-bold text-gray-900">₹{payment.amount}</p>
                  {payment.status === 'pending' && (
                    <Button size="sm" className="mt-2" onClick={() => handlePayment(payment)}>
                      Pay Now
                    </Button>
                  )}
                </div>
              </div>
            )) || (
              <p className="text-gray-500 text-center py-4">No payment history</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Payment Dialog */}
      <Dialog open={isPaymentOpen} onOpenChange={setIsPaymentOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Process Payment</DialogTitle>
          </DialogHeader>
          {selectedPayment && (
            <form onSubmit={handleSubmitPayment} className="space-y-4">
              <div>
                <Label>Amount</Label>
                <p className="text-2xl font-bold text-gray-900">₹{selectedPayment.amount}</p>
              </div>
              <div>
                <Label>Billing Period</Label>
                <p className="text-gray-900">
                  {new Date(selectedPayment.billingPeriodStart).toLocaleDateString()} - {' '}
                  {new Date(selectedPayment.billingPeriodEnd).toLocaleDateString()}
                </p>
              </div>
              <div>
                <Label>Payment Method</Label>
                <Select
                  value={paymentData.paymentMethod}
                  onValueChange={(value) => setPaymentData({ ...paymentData, paymentMethod: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="card">Credit/Debit Card</SelectItem>
                    <SelectItem value="netbanking">Net Banking</SelectItem>
                    <SelectItem value="wallet">Digital Wallet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Transaction ID (Optional)</Label>
                <Input
                  value={paymentData.transactionId || ''}
                  onChange={(e) => setPaymentData({ ...paymentData, transactionId: e.target.value })}
                  placeholder="Enter transaction ID if available"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsPaymentOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={paymentMutation.isPending}>
                  {paymentMutation.isPending ? 'Processing...' : 'Process Payment'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
