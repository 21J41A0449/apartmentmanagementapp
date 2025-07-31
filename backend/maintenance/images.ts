import { api, APIError } from "encore.dev/api";
import { getAuthData } from "~encore/auth";
import { Bucket } from "encore.dev/storage/objects";

// Create a bucket for maintenance request images
const maintenanceImages = new Bucket("maintenance-images", {
  public: false,
  versioned: false,
});

export interface UploadImageRequest {
  fileName: string;
  contentType: string;
}

export interface UploadImageResponse {
  uploadUrl: string;
  imageKey: string;
}

export interface GetImageUrlRequest {
  imageKey: string;
}

export interface GetImageUrlResponse {
  downloadUrl: string;
}

// Generates a signed upload URL for maintenance request images.
export const getUploadUrl = api<UploadImageRequest, UploadImageResponse>(
  { auth: true, expose: true, method: "POST", path: "/maintenance/images/upload-url" },
  async (req) => {
    const auth = getAuthData()!;
    
    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(req.contentType)) {
      throw APIError.invalidArgument("Only image files (JPEG, PNG, GIF, WebP) are allowed");
    }
    
    // Generate unique image key
    const timestamp = Date.now();
    const randomId = Math.random().toString(36).substring(2, 15);
    const fileExtension = req.fileName.split('.').pop() || 'jpg';
    const imageKey = `${auth.userID}/${timestamp}-${randomId}.${fileExtension}`;
    
    try {
      // Generate signed upload URL (valid for 1 hour)
      const { url } = await maintenanceImages.signedUploadUrl(imageKey, {
        ttl: 3600, // 1 hour
      });
      
      return {
        uploadUrl: url,
        imageKey,
      };
    } catch (error) {
      console.error('Error generating upload URL:', error);
      throw APIError.internal("Failed to generate upload URL");
    }
  }
);

// Generates a signed download URL for maintenance request images.
export const getDownloadUrl = api<GetImageUrlRequest, GetImageUrlResponse>(
  { auth: true, expose: true, method: "GET", path: "/maintenance/images/:imageKey/download-url" },
  async (req) => {
    try {
      // Check if image exists
      const exists = await maintenanceImages.exists(req.imageKey);
      if (!exists) {
        throw APIError.notFound("Image not found");
      }
      
      // Generate signed download URL (valid for 1 hour)
      const { url } = await maintenanceImages.signedDownloadUrl(req.imageKey, {
        ttl: 3600, // 1 hour
      });
      
      return {
        downloadUrl: url,
      };
    } catch (error) {
      if (error instanceof APIError) {
        throw error;
      }
      console.error('Error generating download URL:', error);
      throw APIError.internal("Failed to generate download URL");
    }
  }
);

// Deletes an image from storage.
export const deleteImage = api<GetImageUrlRequest, void>(
  { auth: true, expose: true, method: "DELETE", path: "/maintenance/images/:imageKey" },
  async (req) => {
    const auth = getAuthData()!;
    
    // Check if the image belongs to the user (extract user ID from image key)
    const imageUserId = req.imageKey.split('/')[0];
    if (auth.role !== "admin" && imageUserId !== auth.userID) {
      throw APIError.permissionDenied("You can only delete your own images");
    }
    
    try {
      // Check if image exists
      const exists = await maintenanceImages.exists(req.imageKey);
      if (!exists) {
        throw APIError.notFound("Image not found");
      }
      
      // Delete the image
      await maintenanceImages.remove(req.imageKey);
    } catch (error) {
      if (error instanceof APIError) {
        throw error;
      }
      console.error('Error deleting image:', error);
      throw APIError.internal("Failed to delete image");
    }
  }
);
