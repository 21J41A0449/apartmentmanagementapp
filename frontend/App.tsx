import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ClerkProvider, SignedIn, SignedOut, RedirectToSignIn } from '@clerk/clerk-react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { clerkPublishableKey } from './config';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import MaintenanceRequests from './pages/MaintenanceRequests';
import VisitorManagement from './pages/VisitorManagement';
import PaymentsDues from './pages/PaymentsDues';
import Announcements from './pages/Announcements';
import Complaints from './pages/Complaints';
import AmenitiesBooking from './pages/AmenitiesBooking';
import EmergencyContacts from './pages/EmergencyContacts';
import Profile from './pages/Profile';

const queryClient = new QueryClient();

function AppInner() {
  return (
    <Router>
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default function App() {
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
