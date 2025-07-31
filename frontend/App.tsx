import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ClerkProvider, SignedIn, SignedOut, RedirectToSignIn } from '@clerk/clerk-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { clerkPublishableKey } from './config';
import Layout from './components/Layout';
import SubscriptionGuard from './components/SubscriptionGuard';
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

const queryClient = new QueryClient();

function AppInner() {
  return (
    <Router>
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
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </SubscriptionGuard>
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
  );
}
