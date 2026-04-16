# FinBook AI Frontend

This is the frontend application for FinBook AI, a multi-tenant SaaS system for financial management.

## Features

### Admin Dashboard
- Company management
- Team management
- Employee management
- Permission management

### Employee Portal
- Employee login
- Profile management
- Permission-based access control
- Quick actions based on assigned permissions

### Teams Management
- Create and manage teams
- Assign employees to teams
- Set team permissions
- View team members

## File Structure

```
app/
├── dashboard/          # Admin dashboard
├── employee/           # Employee portal
│   ├── dashboard/      # Employee dashboard
│   └── login/          # Employee login page
├── login/              # Company admin login
├── signup/             # Company admin signup
├── teams/              # Teams management
└── page.tsx            # Home page

components/
├── ui/                 # Shadcn UI components
├── employee-login.tsx  # Employee login component
├── team-permissions.tsx # Team permissions management
└── sidebar.tsx         # Navigation sidebar

lib/
├── api-client.ts       # API client for backend services
└── api.ts              # Base API configuration

contexts/
└── auth-context.tsx    # Authentication context
```

## Key Components

### Team Permissions Management
The `TeamPermissions` component allows admins to manage access permissions for teams. It provides:
- Add/remove permissions
- Save permissions to backend
- Real-time UI updates

### Employee Login
The `EmployeeLogin` component provides a secure login interface for employees with:
- Employee ID and password authentication
- Token-based session management
- Error handling

## API Integration

The frontend integrates with multiple backend microservices through the API gateway:

- `/v1/auth` - Authentication service
- `/v1/companies` - Company management service
- `/v1/teams` - Team management service
- `/v1/invoices` - Invoice management service
- `/v1/transactions` - Transaction management service
- `/v1/reports` - Reporting service
- `/v1/reminder` - Reminder service

## Authentication

The application supports two types of users:

1. **Company Admins** - Full access to all features
2. **Employees** - Role-based access based on team permissions

## Development

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation
```bash
npm install
```

### Running the Application
```bash
npm run dev
```

### Building for Production
```bash
npm run build
```

## Environment Variables

Create a `.env.local` file with the following variables:

```
NEXT_PUBLIC_API_URL=http://localhost:3000
```

## UI Components

The application uses Shadcn UI components for a consistent and modern user interface. All components are located in the `components/ui/` directory.

## Routing

The application uses Next.js App Router with the following main routes:

- `/` - Home page
- `/login` - Company admin login
- `/signup` - Company admin signup
- `/dashboard` - Admin dashboard
- `/employee/login` - Employee login
- `/employee/dashboard` - Employee dashboard
- `/teams` - Teams management

## Permissions System

The permission system is based on resource-action pairs:
- **Resources**: invoice, customer, product, report, transaction
- **Actions**: view, create, edit, delete, send, download

Permissions are assigned at the team level and inherited by team members.