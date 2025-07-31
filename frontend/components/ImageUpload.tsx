import { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { useBackend } from '../hooks/useBackend';
import { cn } from '@/lib/utils';

interface ImageUploadProps {
  images: string[];
  onImagesChange: (images: string[]) => void;
  maxImages?: number;
  disabled?: boolean;
  className?: string;
}

interface UploadingImage {
  id: string;
  file: File;
  progress: number;
  error?: string;
}

export default function ImageUpload({ 
  images, 
  onImagesChange, 
  maxImages = 5, 
  disabled = false,
  className 
}: ImageUploadProps) {
  const [uploadingImages, setUploadingImages] = useState<UploadingImage[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const backend = useBackend();
  const { toast } = useToast();

  const handleFiles = async (files: FileList) => {
    const fileArray = Array.from(files);
    const imageFiles = fileArray.filter(file => file.type.startsWith('image/'));
    
    if (imageFiles.length === 0) {
      toast({
        title: 'Invalid files',
        description: 'Please select only image files',
        variant: 'destructive',
      });
      return;
    }

    if (images.length + imageFiles.length > maxImages) {
      toast({
        title: 'Too many images',
        description: `Maximum ${maxImages} images allowed`,
        variant: 'destructive',
      });
      return;
    }

    // Add files to uploading state
    const newUploadingImages: UploadingImage[] = imageFiles.map(file => ({
      id: Math.random().toString(36).substring(2, 15),
      file,
      progress: 0,
    }));

    setUploadingImages(prev => [...prev, ...newUploadingImages]);

    // Upload each file
    for (const uploadingImage of newUploadingImages) {
      try {
        await uploadImage(uploadingImage);
      } catch (error) {
        console.error('Upload failed:', error);
        setUploadingImages(prev => 
          prev.map(img => 
            img.id === uploadingImage.id 
              ? { ...img, error: 'Upload failed' }
              : img
          )
        );
      }
    }
  };

  const uploadImage = async (uploadingImage: UploadingImage) => {
    try {
      // Get upload URL
      const { uploadUrl, imageKey } = await backend.maintenance.getUploadUrl({
        fileName: uploadingImage.file.name,
        contentType: uploadingImage.file.type,
      });

      // Upload file to signed URL
      const xhr = new XMLHttpRequest();
      
      return new Promise<void>((resolve, reject) => {
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded / event.total) * 100);
            setUploadingImages(prev => 
              prev.map(img => 
                img.id === uploadingImage.id 
                  ? { ...img, progress }
                  : img
              )
            );
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status === 200) {
            // Add image key to the list
            onImagesChange([...images, imageKey]);
            
            // Remove from uploading state
            setUploadingImages(prev => prev.filter(img => img.id !== uploadingImage.id));
            
            resolve();
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        });

        xhr.addEventListener('error', () => {
          reject(new Error('Upload failed'));
        });

        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', uploadingImage.file.type);
        xhr.send(uploadingImage.file);
      });
    } catch (error) {
      console.error('Error getting upload URL:', error);
      throw error;
    }
  };

  const removeImage = async (imageKey: string) => {
    try {
      await backend.maintenance.deleteImage({ imageKey });
      onImagesChange(images.filter(img => img !== imageKey));
      toast({
        title: 'Success',
        description: 'Image removed successfully',
      });
    } catch (error) {
      console.error('Error removing image:', error);
      toast({
        title: 'Error',
        description: 'Failed to remove image',
        variant: 'destructive',
      });
    }
  };

  const removeUploadingImage = (id: string) => {
    setUploadingImages(prev => prev.filter(img => img.id !== id));
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (disabled) return;
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFiles(e.target.files);
    }
  };

  const openFileDialog = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const canAddMore = images.length + uploadingImages.length < maxImages;

  return (
    <div className={cn('space-y-4', className)}>
      {/* Upload Area */}
      {canAddMore && !disabled && (
        <Card
          className={cn(
            'border-2 border-dashed transition-colors cursor-pointer',
            dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
          )}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={openFileDialog}
        >
          <CardContent className="p-6 text-center">
            <Upload className="mx-auto h-8 w-8 text-gray-400 mb-2" />
            <p className="text-sm text-gray-600 mb-1">
              Click to upload or drag and drop
            </p>
            <p className="text-xs text-gray-500">
              PNG, JPG, GIF up to 10MB ({images.length}/{maxImages} images)
            </p>
          </CardContent>
        </Card>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        onChange={handleFileInput}
        className="hidden"
      />

      {/* Image Grid */}
      {(images.length > 0 || uploadingImages.length > 0) && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {/* Uploaded Images */}
          {images.map((imageKey) => (
            <ImagePreview
              key={imageKey}
              imageKey={imageKey}
              onRemove={() => removeImage(imageKey)}
              disabled={disabled}
            />
          ))}

          {/* Uploading Images */}
          {uploadingImages.map((uploadingImage) => (
            <div key={uploadingImage.id} className="relative">
              <Card className="aspect-square">
                <CardContent className="p-2 h-full flex flex-col items-center justify-center">
                  {uploadingImage.error ? (
                    <>
                      <X className="h-8 w-8 text-red-500 mb-2" />
                      <p className="text-xs text-red-600 text-center">
                        {uploadingImage.error}
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => removeUploadingImage(uploadingImage.id)}
                        className="mt-2"
                      >
                        Remove
                      </Button>
                    </>
                  ) : (
                    <>
                      <Loader2 className="h-8 w-8 text-blue-500 animate-spin mb-2" />
                      <p className="text-xs text-gray-600 text-center mb-1">
                        Uploading...
                      </p>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-blue-600 h-2 rounded-full transition-all"
                          style={{ width: `${uploadingImage.progress}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {uploadingImage.progress}%
                      </p>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface ImagePreviewProps {
  imageKey: string;
  onRemove: () => void;
  disabled?: boolean;
}

function ImagePreview({ imageKey, onRemove, disabled }: ImagePreviewProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  
  const backend = useBackend();

  const loadImage = async () => {
    try {
      const { downloadUrl } = await backend.maintenance.getDownloadUrl({ imageKey });
      setImageUrl(downloadUrl);
    } catch (error) {
      console.error('Error loading image:', error);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  // Load image URL when component mounts
  React.useEffect(() => {
    loadImage();
  }, [imageKey]);

  return (
    <div className="relative group">
      <Card className="aspect-square overflow-hidden">
        <CardContent className="p-0 h-full">
          {loading ? (
            <div className="h-full flex items-center justify-center bg-gray-100">
              <Loader2 className="h-6 w-6 text-gray-400 animate-spin" />
            </div>
          ) : error ? (
            <div className="h-full flex flex-col items-center justify-center bg-gray-100">
              <ImageIcon className="h-8 w-8 text-gray-400 mb-2" />
              <p className="text-xs text-gray-500 text-center">
                Failed to load
              </p>
            </div>
          ) : (
            <img
              src={imageUrl!}
              alt="Maintenance request"
              className="w-full h-full object-cover"
            />
          )}
        </CardContent>
      </Card>
      
      {!disabled && (
        <Button
          size="sm"
          variant="destructive"
          className="absolute top-2 right-2 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={onRemove}
        >
          <X className="h-3 w-3" />
        </Button>
      )}
    </div>
  );
}
