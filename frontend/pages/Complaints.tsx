import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, MessageSquare, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';
import type { CreateComplaintRequest, ComplaintCategory, ComplaintPriority } from '~backend/complaints/complaints';

export default function Complaints() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<any>(null);
  const [formData, setFormData] = useState<CreateComplaintRequest>({
    title: '',
    description: '',
    category: 'other',
    priority: 'medium',
    isAnonymous: false,
  });

  const backend = useBackend();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: complaints, isLoading } = useQuery({
    queryKey: ['complaints'],
    queryFn: () => backend.complaints.listComplaints(),
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateComplaintRequest) => backend.complaints.createComplaint(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      setIsCreateOpen(false);
      setFormData({
        title: '',
        description: '',
        category: 'other',
        priority: 'medium',
        isAnonymous: false,
      });
      toast({
        title: 'Success',
        description: 'Complaint submitted successfully',
      });
    },
    onError: (error) => {
      console.error('Error creating complaint:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit complaint',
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
      case 'open':
        return 'bg-yellow-100 text-yellow-800';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800';
      case 'resolved':
        return 'bg-green-100 text-green-800';
      case 'closed':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'maintenance':
        return 'bg-orange-100 text-orange-800';
      case 'noise':
        return 'bg-red-100 text-red-800';
      case 'parking':
        return 'bg-blue-100 text-blue-800';
      case 'security':
        return 'bg-purple-100 text-purple-800';
      case 'cleanliness':
        return 'bg-green-100 text-green-800';
      case 'amenities':
        return 'bg-indigo-100 text-indigo-800';
      case 'management':
        return 'bg-pink-100 text-pink-800';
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
          <h1 className="text-2xl font-bold text-gray-900">Complaints & Feedback</h1>
          <p className="text-gray-600">Submit complaints and suggestions to improve community living</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Submit Complaint
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Submit Complaint</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="category">Category</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value: ComplaintCategory) => setFormData({ ...formData, category: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                    <SelectItem value="noise">Noise</SelectItem>
                    <SelectItem value="parking">Parking</SelectItem>
                    <SelectItem value="security">Security</SelectItem>
                    <SelectItem value="cleanliness">Cleanliness</SelectItem>
                    <SelectItem value="amenities">Amenities</SelectItem>
                    <SelectItem value="management">Management</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="priority">Priority</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value: ComplaintPriority) => setFormData({ ...formData, priority: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="isAnonymous"
                  checked={formData.isAnonymous}
                  onCheckedChange={(checked) => setFormData({ ...formData, isAnonymous: checked as boolean })}
                />
                <Label htmlFor="isAnonymous">Submit anonymously</Label>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Submitting...' : 'Submit Complaint'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {complaints?.complaints.map((complaint) => (
          <Card key={complaint.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900">{complaint.title}</h3>
                    <Badge className={getStatusColor(complaint.status)}>
                      {complaint.status.replace('_', ' ')}
                    </Badge>
                    <Badge className={getPriorityColor(complaint.priority)}>
                      {complaint.priority}
                    </Badge>
                    <Badge className={getCategoryColor(complaint.category)}>
                      {complaint.category}
                    </Badge>
                    {complaint.isAnonymous && (
                      <Badge variant="outline">Anonymous</Badge>
                    )}
                  </div>
                  <p className="text-gray-600 mb-2">{complaint.description}</p>
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>Created: {new Date(complaint.createdAt).toLocaleDateString()}</span>
                    {complaint.apartmentNumber && (
                      <span>Apt: {complaint.apartmentNumber}</span>
                    )}
                    {complaint.resolvedAt && (
                      <span>Resolved: {new Date(complaint.resolvedAt).toLocaleDateString()}</span>
                    )}
                  </div>
                  {complaint.adminResponse && (
                    <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                      <p className="text-sm font-medium text-blue-900">Admin Response:</p>
                      <p className="text-sm text-blue-800">{complaint.adminResponse}</p>
                    </div>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedComplaint(complaint)}
                >
                  <Eye className="h-4 w-4 mr-2" />
                  View
                </Button>
              </div>
            </CardContent>
          </Card>
        )) || (
          <Card>
            <CardContent className="p-6 text-center">
              <p className="text-gray-500">No complaints found</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Complaint Details Dialog */}
      <Dialog open={!!selectedComplaint} onOpenChange={() => setSelectedComplaint(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Complaint Details</DialogTitle>
          </DialogHeader>
          {selectedComplaint && (
            <div className="space-y-4">
              <div>
                <Label>Title</Label>
                <p className="text-gray-900">{selectedComplaint.title}</p>
              </div>
              <div>
                <Label>Description</Label>
                <p className="text-gray-900">{selectedComplaint.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Category</Label>
                  <Badge className={getCategoryColor(selectedComplaint.category)}>
                    {selectedComplaint.category}
                  </Badge>
                </div>
                <div>
                  <Label>Priority</Label>
                  <Badge className={getPriorityColor(selectedComplaint.priority)}>
                    {selectedComplaint.priority}
                  </Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Status</Label>
                  <Badge className={getStatusColor(selectedComplaint.status)}>
                    {selectedComplaint.status.replace('_', ' ')}
                  </Badge>
                </div>
                <div>
                  <Label>Type</Label>
                  <Badge variant={selectedComplaint.isAnonymous ? "outline" : "secondary"}>
                    {selectedComplaint.isAnonymous ? 'Anonymous' : 'Public'}
                  </Badge>
                </div>
              </div>
              <div>
                <Label>Created</Label>
                <p className="text-gray-900">{new Date(selectedComplaint.createdAt).toLocaleDateString()}</p>
              </div>
              {selectedComplaint.adminResponse && (
                <div>
                  <Label>Admin Response</Label>
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <p className="text-blue-800">{selectedComplaint.adminResponse}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
