import { getNavigationForPermissions } from './navigation.js';

describe('getNavigationForPermissions', () => {
  it('returns only unprotected navigation when no permissions are granted', () => {
    expect(getNavigationForPermissions([])).toEqual([
      {
        id: 'dashboard',
        label: 'Dashboard',
        path: '/dashboard',
        icon: 'dashboard',
        children: [],
      },
    ]);
  });

  it('filters nested module items by permissions and omits empty modules', () => {
    expect(getNavigationForPermissions(['attendance:read'])).toEqual([
      {
        id: 'dashboard',
        label: 'Dashboard',
        path: '/dashboard',
        icon: 'dashboard',
        children: [],
      },
      {
        id: 'employee',
        label: 'Employee',
        icon: 'users',
        children: [
          {
            id: 'attendance',
            label: 'Attendance',
            path: '/hr/attendance',
            icon: 'clock',
            children: [],
          },
        ],
      },
    ]);
  });

  it('includes every configured item for wildcard permission', () => {
    const navigation = getNavigationForPermissions(['*']);

    expect(navigation[1]?.children.map(({ id }) => id)).toEqual([
      'employees',
      'attendance',
      'leave',
      'payroll',
      'hr-policy',
    ]);
  });
});
