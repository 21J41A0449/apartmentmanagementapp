---
description: Repository Information Overview
alwaysApply: true
---

# Apartment Management Application Information

## Summary
This is an apartment management application built with Leap.new AI, using Encore, React, and TypeScript. The application provides comprehensive features for managing apartment-related services including amenities booking, announcements, billing, complaints, emergency contacts, maintenance requests, notifications, payments, and visitor management.

## Structure
The repository is organized as a monorepo with two main components:
- **backend**: Encore-based TypeScript backend with multiple microservices
- **frontend**: React-based TypeScript frontend using Vite

## Language & Runtime
**Language**: TypeScript
**Version**: ES2022 target
**Package Manager**: Bun (v1.0.0)
**Build System**: Vite (frontend), Encore (backend)

## Dependencies

### Backend Dependencies
**Main Dependencies**:
- @clerk/backend: ^1.34.0 (Authentication)
- encore.dev: ^1.48.11 (Backend framework)

### Frontend Dependencies
**Main Dependencies**:
- React: ^19.1.0
- React Router: ^7.6.3
- @clerk/clerk-react: ^5.32.3 (Authentication)
- @tanstack/react-query: ^5.81.5 (Data fetching)
- Tailwind CSS: ^4.1.11 (Styling)
- Radix UI components (Dialog, Label, Select, etc.)

**Development Dependencies**:
- TypeScript: ^5.8.3
- Vite: ^6.3.5
- @vitejs/plugin-react: ^4.6.0

## Build & Installation

### Backend Setup
```bash
cd backend
encore run
```

### Frontend Setup
```bash
cd frontend
bun install
npx vite dev
```

### Generate Frontend Client
```bash
cd backend
encore gen client --target leap
```

## Deployment

### Docker Deployment
The application can be containerized using Encore's Docker build:
```bash
encore build docker
```

### Encore Cloud Deployment
```bash
git remote add encore encore://apartment-management-app-ntf2
git push encore
```

## Project Components

### Backend Services
The backend is organized into multiple microservices:
- **amenities**: Facility booking management
- **announcements**: Community announcements
- **auth**: User authentication (using Clerk)
- **billing**: Billing management
- **complaints**: Resident complaints handling
- **emergency**: Emergency contact management
- **maintenance**: Maintenance request handling
- **notifications**: Push notifications system
- **payments**: Payment processing and dues
- **users**: User profile management
- **visitors**: Visitor management and approvals

### Frontend Pages
The frontend includes multiple pages for different apartment management features:
- Dashboard
- Amenities Booking
- Announcements
- Billing
- Complaints
- Emergency Contacts
- Maintenance Requests
- Notifications
- Payments & Dues
- Profile
- Visitor Management

## Development Notes
This project was built and updated using Leap.new AI, which helped generate and structure the application code. The application uses the same authentication keys across updates, maintaining consistency in the authentication system powered by Clerk.