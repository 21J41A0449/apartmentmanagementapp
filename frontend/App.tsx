import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ClerkProvider, SignedIn, SignedOut, RedirectToSignIn } from '@clerk/clerk-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { clerkPublishableKey } from './config';
import Layout from './components/Layout';
import SubscriptionGuard from './components/SubscriptionGuard';
import ErrorBoundary from './components/ErrorBoundary';
import { usePWA } from './hooks/usePWA';
import Dashboard from './pages/Dashboard';
import MaintenanceRequests from './pages/MaintenanceRequests';
import VisitorManagement from './pages/VisitorManagement';
import PaymentsDues from './pages/PaymentsDues';
import Announcements from './pages/Announcements';
import Complaints from './pages/Complaints';
import AmenitiesBooking from './pages/AmenitiesBooking';
import EmergencyContacts from './pages/EmergencyContacts';
import Profile from './pages/Profile';
import Billing from './pages/Billing';
import Notifications from './pages/Notifications';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: any) => {
        // Don't retry on authentication errors
        if (error?.message?.includes('unauthenticated') || error?.message?.includes('unauthorized')) {
          return false;
        }
        // Retry up to 2 times for other errors
        return failureCount < 2;
      },
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
    mutations: {
      retry: false, // Don't retry mutations by default
    },
  },
});

function AppInner() {
  // Initialize PWA functionality
  usePWA();

  return (
    <Router>
      <ErrorBoundary>
        <SubscriptionGuard>
          <Layout>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/maintenance" element={<MaintenanceRequests />} />
              <Route path="/visitors" element={<VisitorManagement />} />
              <Route path="/payments" element={<PaymentsDues />} />
              <Route path="/announcements" element={<Announcements />} />
              <Route path="/complaints" element={<Complaints />} />
              <Route path="/amenities" element={<AmenitiesBooking />} />
              <Route path="/emergency" element={<EmergencyContacts />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/billing" element={<Billing />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </SubscriptionGuard>
      </ErrorBoundary>
    </Router>
  );
}

export default function App() {
  // Check if we have a valid publishable key
  if (!clerkPublishableKey || clerkPublishableKey === "pk_test_placeholder") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md mx-auto text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Setup Required</h1>
          <p className="text-gray-600 mb-4">
            Please set your Clerk publishable key to continue. You can get your key from the{' '}
            <a 
              href="https://dashboard.clerk.com/last-active?path=api-keys" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-800 underline"
            >
              Clerk Dashboard
            </a>.
          </p>
          <p className="text-sm text-gray-500">
            Set the <code className="bg-gray-100 px-2 py-1 rounded">VITE_CLERK_PUBLISHABLE_KEY</code> environment variable 
            or update the <code className="bg-gray-100 px-2 py-1 rounded">clerkPublishableKey</code> in <code className="bg-gray-100 px-2 py-1 rounded">frontend/config.ts</code>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <ClerkProvider publishableKey={clerkPublishableKey}>
        <QueryClientProvider client={queryClient}>
          <SignedIn>
            <AppInner />
          </SignedIn>
          <SignedOut>
            <RedirectToSignIn />
          </SignedOut>
          <Toaster />
        </QueryClientProvider>
      </ClerkProvider>
    </ErrorBoundary>
  );
}
