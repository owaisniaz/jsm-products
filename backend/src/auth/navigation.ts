import type { NavigationItem } from './types.js';

interface NavigationDefinition extends Omit<NavigationItem, 'children'> {
  requiredPermissions?: string[];
  children?: NavigationDefinition[];
}

const navigationDefinitions: NavigationDefinition[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: 'dashboard',
  },
  {
    id: 'employee',
    label: 'Employee',
    icon: 'users',
    children: [
      {
        id: 'employees',
        label: 'People',
        path: '/hr/employees',
        icon: 'users',
        requiredPermissions: ['employee:read'],
      },
      {
        id: 'attendance',
        label: 'Attendance',
        path: '/hr/attendance',
        icon: 'clock',
        requiredPermissions: ['attendance:read'],
      },
      {
        id: 'leave',
        label: 'Leave',
        path: '/hr/leave',
        icon: 'calendar',
        requiredPermissions: ['employee:create'],
      },
      {
        id: 'payroll',
        label: 'Payroll',
        path: '/hr/payroll',
        icon: 'banknote',
        requiredPermissions: ['employee:create'],
      },
      {
        id: 'hr-policy',
        label: 'HR policy',
        path: '/hr/settings',
        icon: 'settings',
        requiredPermissions: ['employee:create'],
      },
    ],
  },
];

export function getNavigationForPermissions(
  permissions: string[],
): NavigationItem[] {
  const hasAllPermissions = permissions.includes('*');
  const filterItems = (
    definitions: NavigationDefinition[],
  ): NavigationItem[] =>
    definitions.flatMap((definition) => {
      const children = filterItems(definition.children ?? []);
      if (definition.children?.length && children.length === 0) return [];
      if (
        definition.requiredPermissions?.length &&
        !hasAllPermissions &&
        !definition.requiredPermissions.every((permission) =>
          permissions.includes(permission),
        )
      ) {
        return [];
      }

      return [{
        id: definition.id,
        label: definition.label,
        ...(definition.path ? { path: definition.path } : {}),
        ...(definition.icon ? { icon: definition.icon } : {}),
        children,
      }];
    });

  return filterItems(navigationDefinitions);
}
