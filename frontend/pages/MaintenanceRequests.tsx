import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Filter, Eye, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';
import { validateForm, commonRules, getErrorMessage } from '../utils/validation';
import { InputField, TextareaField, SelectField } from '../components/FormField';
import ImageUpload from '../components/ImageUpload';
import ErrorBoundary from '../components/ErrorBoundary';
import type { MaintenanceRequest, CreateMaintenanceRequest, MaintenanceCategory, MaintenanceUrgency } from '~backend/maintenance/requests';

const maintenanceValidationRules = {
  title: { ...commonRules.title, maxLength: 100 },
  description: { ...commonRules.description, maxLength: 1000 },
  category: {
    required: true,
    custom: (value: string) => {
      const validCategories = ['plumbing', 'electrical', 'hvac', 'appliance', 'structural', 'other'];
      if (!validCategories.includes(value)) {
        return 'Please select a valid category';
      }
      return null;
    }
  },
  urgency: {
    required: true,
    custom: (value: string) => {
      const validUrgencies = ['low', 'medium', 'high', 'emergency'];
      if (!validUrgencies.includes(value)) {
        return 'Please select a valid urgency level';
      }
      return null;
    }
  }
};

const categoryOptions = [
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'electrical', label: 'Electrical' },
  { value: 'hvac', label: 'HVAC' },
  { value: 'appliance', label: 'Appliance' },
  { value: 'structural', label: 'Structural' },
  { value: 'other', label: 'Other' },
];

const urgencyOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'emergency', label: 'Emergency' },
];

export default function MaintenanceRequests() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<MaintenanceRequest | null>(null);
  const [formData, setFormData] = useState<CreateMaintenanceRequest>({
    title: '',
    description: '',
    category: 'other',
    urgency: 'medium',
    images: [],
  });
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const backend = useBackend();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: requests, isLoading, error } = useQuery({
    queryKey: ['maintenance-requests'],
    queryFn: () => backend.maintenance.listRequests(),
    retry: 2,
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateMaintenanceRequest) => backend.maintenance.createRequest(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['maintenance-requests'] });
      setIsCreateOpen(false);
      setFormData({
        title: '',
        description: '',
        category: 'other',
        urgency: 'medium',
        images: [],
      });
      setValidationErrors({});
      toast({
        title: 'Success',
        description: 'Maintenance request created successfully',
      });
    },
    onError: (error) => {
      console.error('Error creating maintenance request:', error);
      toast({
        title: 'Request Failed',
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    },
  });

  const validateFormData = () => {
    return validateForm(formData, maintenanceValidationRules);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const errors = validateFormData();
    setValidationErrors(errors);
    
    if (Object.keys(errors).length === 0) {
      createMutation.mutate(formData);
    } else {
      toast({
        title: 'Validation Error',
        description: 'Please correct the errors in the form',
        variant: 'destructive',
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'assigned':
        return 'bg-blue-100 text-blue-800';
      case 'in_progress':
        return 'bg-purple-100 text-purple-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'emergency':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading maintenance requests...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="max-w-md mx-auto mt-8">
        <CardContent className="p-6 text-center">
          <p className="text-red-600 mb-4">
            {getErrorMessage(error)}
          </p>
          <Button onClick={() => window.location.reload()}>
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <ErrorBoundary>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Maintenance Requests</h1>
            <p className="text-gray-600">Manage your maintenance requests</p>
          </div>
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Request
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Maintenance Request</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <InputField
                  label="Title"
                  value={formData.title}
                  onChange={(value) => setFormData({ ...formData, title: value as string })}
                  placeholder="Brief description of the issue"
                  error={validationErrors.title}
                  required
                />
                
                <TextareaField
                  label="Description"
                  value={formData.description}
                  onChange={(value) => setFormData({ ...formData, description: value })}
                  placeholder="Detailed description of the maintenance issue"
                  rows={4}
                  error={validationErrors.description}
                  required
                />
                
                <div className="grid grid-cols-2 gap-4">
                  <SelectField
                    label="Category"
                    value={formData.category}
                    onChange={(value) => setFormData({ ...formData, category: value as MaintenanceCategory })}
                    options={categoryOptions}
                    placeholder="Select category"
                    error={validationErrors.category}
                    required
                  />
                  
                  <SelectField
                    label="Urgency"
                    value={formData.urgency}
                    onChange={(value) => setFormData({ ...formData, urgency: value as MaintenanceUrgency })}
                    options={urgencyOptions}
                    placeholder="Select urgency level"
                    error={validationErrors.urgency}
                    required
                  />
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">
                    Images (Optional)
                  </label>
                  <ImageUpload
                    images={formData.images || []}
                    onImagesChange={(images) => setFormData({ ...formData, images })}
                    maxImages={5}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Add photos to help explain the issue. Maximum 5 images.
                  </p>
                </div>
                
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? 'Creating...' : 'Create Request'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid gap-4">
          {requests?.requests.map((request) => (
            <Card key={request.id}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-gray-900">{request.title}</h3>
                      <Badge className={getStatusColor(request.status)}>
                        {request.status.replace('_', ' ')}
                      </Badge>
                      <Badge className={getUrgencyColor(request.urgency)}>
                        {request.urgency}
                      </Badge>
                      {request.images.length > 0 && (
                        <Badge variant="outline" className="flex items-center gap-1">
                          <ImageIcon className="h-3 w-3" />
                          {request.images.length}
                        </Badge>
                      )}
                    </div>
                    <p className="text-gray-600 mb-2">{request.description}</p>
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <span>Category: {request.category}</span>
                      <span>Created: {new Date(request.createdAt).toLocaleDateString()}</span>
                      {request.apartmentNumber && (
                        <span>Apt: {request.apartmentNumber}</span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedRequest(request)}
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
                <p className="text-gray-500">No maintenance requests found</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Request Details Dialog */}
        <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Request Details</DialogTitle>
            </DialogHeader>
            {selectedRequest && (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-500">Title</label>
                  <p className="text-gray-900">{selectedRequest.title}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-500">Description</label>
                  <p className="text-gray-900 whitespace-pre-wrap">{selectedRequest.description}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Category</label>
                    <p className="text-gray-900">{selectedRequest.category}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Urgency</label>
                    <p className="text-gray-900">{selectedRequest.urgency}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-500">Status</label>
                    <Badge className={getStatusColor(selectedRequest.status)}>
                      {selectedRequest.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">Created</label>
                    <p className="text-gray-900">{new Date(selectedRequest.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
                {selectedRequest.apartmentNumber && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">Apartment</label>
                    <p className="text-gray-900">
                      {selectedRequest.apartmentNumber}
                      {selectedRequest.block && `, Block ${selectedRequest.block}`}
                      {selectedRequest.floor && `, Floor ${selectedRequest.floor}`}
                    </p>
                  </div>
                )}
                {selectedRequest.images.length > 0 && (
                  <div>
                    <label className="text-sm font-medium text-gray-500 mb-2 block">Images</label>
                    <ImageUpload
                      images={selectedRequest.images}
                      onImagesChange={() => {}} // Read-only
                      disabled={true}
                      className="pointer-events-none"
                    />
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  );
}
