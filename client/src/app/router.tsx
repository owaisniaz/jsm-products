import { createBrowserRouter } from 'react-router-dom'
import { AuthLayout } from '@/shared/layouts/AuthLayout'
import { AuthOnboardingGuard } from '@/shared/guards/AuthOnboardingGuard'
import { DashboardLayout } from '@/shared/layouts/DashboardLayout'
import {
  AcceptInvitePage,
  ForgotPasswordPage,
  SignInPage,
  SignUpPage,
} from '@/modules/auth'
import {
  CompanyOnboardingPage,
  GroupOnboardingPage,
  ManagementOnboardingPage,
} from '@/modules/organization'
import { OrganizationOnboardingLayout } from '@/modules/organization/layouts/OrganizationOnboardingLayout'
import { DashboardPage } from '@/modules/dashboard'
import {
  AttendancePage,
  EmployeesPage,
  HrPolicyPage,
  HrRouteGuard,
  LeavePage,
  PayrollPage,
} from '@/modules/hr'

export const router = createBrowserRouter([
  {
    path: '/auth',
    element: <AuthLayout />,
    children: [
      { path: 'signin', element: <SignInPage /> },
      { path: 'signup', element: <SignUpPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'accept-invite', element: <AcceptInvitePage /> },
    ],
  },
  {
    element: <AuthOnboardingGuard />,
    children: [
      {
        element: <OrganizationOnboardingLayout />,
        children: [
          { path: '/onboarding/group', element: <GroupOnboardingPage /> },
          { path: '/onboarding/company', element: <CompanyOnboardingPage /> },
          { path: '/onboarding/management', element: <ManagementOnboardingPage /> },
        ],
      },
      {
        element: <DashboardLayout />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          {
            path: '/hr/employees',
            element: (
              <HrRouteGuard>
                <EmployeesPage />
              </HrRouteGuard>
            ),
          },
          {
            path: '/hr/attendance',
            element: (
              <HrRouteGuard>
                <AttendancePage />
              </HrRouteGuard>
            ),
          },
          {
            path: '/hr/leave',
            element: (
              <HrRouteGuard>
                <LeavePage />
              </HrRouteGuard>
            ),
          },
          {
            path: '/hr/payroll',
            element: (
              <HrRouteGuard>
                <PayrollPage />
              </HrRouteGuard>
            ),
          },
          {
            path: '/hr/settings',
            element: (
              <HrRouteGuard>
                <HrPolicyPage />
              </HrRouteGuard>
            ),
          },
        ],
      },
    ],
  },
  { path: '*', element: <AuthOnboardingGuard /> },
])
