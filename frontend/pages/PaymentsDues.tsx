import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Calendar, DollarSign, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';
import type { CreatePaymentRequest, PaymentMethod } from '~backend/payments/dues';

export default function PaymentsDues() {
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [selectedDue, setSelectedDue] = useState<any>(null);
  const [paymentData, setPaymentData] = useState<CreatePaymentRequest>({
    dueId: 0,
    amount: 0,
    paymentMethod: 'upi',
  });

  const backend = useBackend();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: dues, isLoading: duesLoading } = useQuery({
    queryKey: ['payment-dues'],
    queryFn: () => backend.payments.listDues(),
  });

  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ['payments'],
    queryFn: () => backend.payments.listPayments(),
  });

  const paymentMutation = useMutation({
    mutationFn: (data: CreatePaymentRequest) => backend.payments.createPayment(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment-dues'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      setIsPaymentOpen(false);
      setSelectedDue(null);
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

  const handlePayment = (due: any) => {
    setSelectedDue(due);
    setPaymentData({
      dueId: due.id,
      amount: due.amount,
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
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'overdue':
        return 'bg-red-100 text-red-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'rent':
        return 'bg-blue-100 text-blue-800';
      case 'maintenance':
        return 'bg-purple-100 text-purple-800';
      case 'utility':
        return 'bg-orange-100 text-orange-800';
      case 'parking':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (duesLoading || paymentsLoading) {
    return <div className="flex justify-center py-8">Loading...</div>;
  }

  const pendingDues = dues?.dues.filter(d => d.status === 'pending' || d.status === 'overdue') || [];
  const totalPending = pendingDues.reduce((sum, due) => sum + due.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payments & Dues</h1>
          <p className="text-gray-600">Manage your payments and view payment history</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="rounded-md p-3 bg-red-100">
                <DollarSign className="h-6 w-6 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Pending</p>
                <p className="text-2xl font-bold text-gray-900">₹{totalPending}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="rounded-md p-3 bg-yellow-100">
                <Receipt className="h-6 w-6 text-yellow-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Pending Dues</p>
                <p className="text-2xl font-bold text-gray-900">{pendingDues.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="rounded-md p-3 bg-green-100">
                <CreditCard className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Payments</p>
                <p className="text-2xl font-bold text-gray-900">{payments?.payments.length || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending Dues */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Dues</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {pendingDues.map((due) => (
              <div key={due.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">{due.title}</h3>
                    <Badge className={getTypeColor(due.type)}>
                      {due.type}
                    </Badge>
                    <Badge className={getStatusColor(due.status)}>
                      {due.status}
                    </Badge>
                  </div>
                  {due.description && (
                    <p className="text-gray-600 mb-2">{due.description}</p>
                  )}
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      <span>Due: {new Date(due.dueDate).toLocaleDateString()}</span>
                    </div>
                    <span className="font-bold text-gray-900">₹{due.amount}</span>
                  </div>
                </div>
                <Button onClick={() => handlePayment(due)}>
                  Pay Now
                </Button>
              </div>
            ))}
            {pendingDues.length === 0 && (
              <p className="text-gray-500 text-center py-4">No pending dues</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {payments?.payments.slice(0, 10).map((payment) => (
              <div key={payment.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">Payment #{payment.id}</h3>
                    <Badge className={getStatusColor(payment.status)}>
                      {payment.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>Method: {payment.paymentMethod}</span>
                    <span>Date: {new Date(payment.paymentDate).toLocaleDateString()}</span>
                    {payment.transactionId && (
                      <span>TxnID: {payment.transactionId}</span>
                    )}
                  </div>
                </div>
                <span className="font-bold text-gray-900">₹{payment.amount}</span>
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
            <DialogTitle>Make Payment</DialogTitle>
          </DialogHeader>
          {selectedDue && (
            <form onSubmit={handleSubmitPayment} className="space-y-4">
              <div>
                <Label>Payment For</Label>
                <p className="text-gray-900">{selectedDue.title}</p>
              </div>
              <div>
                <Label>Amount</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={paymentData.amount}
                  onChange={(e) => setPaymentData({ ...paymentData, amount: parseFloat(e.target.value) })}
                  required
                />
              </div>
              <div>
                <Label>Payment Method</Label>
                <Select
                  value={paymentData.paymentMethod}
                  onValueChange={(value: PaymentMethod) => setPaymentData({ ...paymentData, paymentMethod: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="cheque">Cheque</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Transaction ID (Optional)</Label>
                <Input
                  value={paymentData.transactionId || ''}
                  onChange={(e) => setPaymentData({ ...paymentData, transactionId: e.target.value })}
                />
              </div>
              <div>
                <Label>Notes (Optional)</Label>
                <Textarea
                  value={paymentData.notes || ''}
                  onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsPaymentOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={paymentMutation.isPending}>
                  {paymentMutation.isPending ? 'Processing...' : 'Pay Now'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
