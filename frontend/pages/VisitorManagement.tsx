import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Calendar, Clock, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';
import type { CreateVisitorApprovalRequest } from '~backend/visitors/approvals';

export default function VisitorManagement() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState<CreateVisitorApprovalRequest>({
    visitorName: '',
    visitorPhone: '',
    purpose: '',
    expectedDate: new Date(),
  });

  const backend = useBackend();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: approvals, isLoading } = useQuery({
    queryKey: ['visitor-approvals'],
    queryFn: () => backend.visitors.listApprovals(),
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateVisitorApprovalRequest) => backend.visitors.createApproval(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['visitor-approvals'] });
      setIsCreateOpen(false);
      setFormData({
        visitorName: '',
        visitorPhone: '',
        purpose: '',
        expectedDate: new Date(),
      });
      toast({
        title: 'Success',
        description: 'Visitor approval created successfully',
      });
    },
    onError: (error) => {
      console.error('Error creating visitor approval:', error);
      toast({
        title: 'Error',
        description: 'Failed to create visitor approval',
        variant: 'destructive',
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => backend.visitors.cancelApproval({ id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['visitor-approvals'] });
      toast({
        title: 'Success',
        description: 'Visitor approval cancelled successfully',
      });
    },
    onError: (error) => {
      console.error('Error cancelling visitor approval:', error);
      toast({
        title: 'Error',
        description: 'Failed to cancel visitor approval',
        variant: 'destructive',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-8">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Visitor Management</h1>
          <p className="text-gray-600">Pre-approve visitors and manage guest access</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Pre-approve Visitor
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Pre-approve Visitor</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="visitorName">Visitor Name</Label>
                <Input
                  id="visitorName"
                  value={formData.visitorName}
                  onChange={(e) => setFormData({ ...formData, visitorName: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="visitorPhone">Visitor Phone</Label>
                <Input
                  id="visitorPhone"
                  type="tel"
                  value={formData.visitorPhone}
                  onChange={(e) => setFormData({ ...formData, visitorPhone: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="purpose">Purpose of Visit</Label>
                <Textarea
                  id="purpose"
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="expectedDate">Expected Date</Label>
                <Input
                  id="expectedDate"
                  type="date"
                  value={formData.expectedDate.toISOString().split('T')[0]}
                  onChange={(e) => setFormData({ ...formData, expectedDate: new Date(e.target.value) })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="expectedTimeFrom">Expected Time From (Optional)</Label>
                <Input
                  id="expectedTimeFrom"
                  type="time"
                  value={formData.expectedTimeFrom || ''}
                  onChange={(e) => setFormData({ ...formData, expectedTimeFrom: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="expectedTimeTo">Expected Time To (Optional)</Label>
                <Input
                  id="expectedTimeTo"
                  type="time"
                  value={formData.expectedTimeTo || ''}
                  onChange={(e) => setFormData({ ...formData, expectedTimeTo: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Pre-approve Visitor'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {approvals?.approvals.map((approval) => (
          <Card key={approval.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">{approval.visitorName}</h3>
                    <Badge className={getStatusColor(approval.status)}>
                      {approval.status}
                    </Badge>
                  </div>
                  <div className="space-y-1 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      <span>{approval.visitorPhone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>{new Date(approval.expectedDate).toLocaleDateString()}</span>
                    </div>
                    {approval.expectedTimeFrom && approval.expectedTimeTo && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        <span>{approval.expectedTimeFrom} - {approval.expectedTimeTo}</span>
                      </div>
                    )}
                    <p className="mt-2">{approval.purpose}</p>
                  </div>
                  {approval.apartmentNumber && (
                    <p className="text-xs text-gray-500 mt-2">
                      Apartment: {approval.apartmentNumber}
                      {approval.block && `, Block ${approval.block}`}
                      {approval.floor && `, Floor ${approval.floor}`}
                    </p>
                  )}
                </div>
                {approval.status === 'approved' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => cancelMutation.mutate(approval.id)}
                    disabled={cancelMutation.isPending}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )) || (
          <Card>
            <CardContent className="p-6 text-center">
              <p className="text-gray-500">No visitor approvals found</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
