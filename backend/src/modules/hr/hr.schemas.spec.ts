import { CreateHrShiftSchema, EmployeeListQuerySchema } from './hr.schemas.js';

describe('HR shift and employee query schemas', () => {
  it('accepts a recurring overnight shift with configured weekdays', () => {
    expect(
      CreateHrShiftSchema.parse({
        name: 'Night shift',
        startTime: '22:00',
        endTime: '06:00',
        breakDurationMinutes: 30,
        workingDays: [1, 2, 3, 4, 5],
        gracePeriodMinutes: 10,
      }),
    ).toMatchObject({
      name: 'Night shift',
      isActive: true,
      workingDays: [1, 2, 3, 4, 5],
    });
  });

  it('rejects duplicate weekdays and a break longer than the shift', () => {
    expect(() =>
      CreateHrShiftSchema.parse({
        name: 'Invalid',
        startTime: '09:00',
        endTime: '17:00',
        breakDurationMinutes: 20,
        workingDays: [1, 1],
        gracePeriodMinutes: 0,
      }),
    ).toThrow();
    expect(() =>
      CreateHrShiftSchema.parse({
        name: 'Invalid break',
        startTime: '09:00',
        endTime: '10:00',
        breakDurationMinutes: 60,
        workingDays: [1],
        gracePeriodMinutes: 0,
      }),
    ).toThrow();
  });

  it('parses filters as a constrained request object', () => {
    const query = EmployeeListQuerySchema.parse({
      page: '2',
      limit: '20',
      filters: JSON.stringify({ status: 'inactive', department: 'Engineering' }),
    });
    expect(query).toMatchObject({
      page: 2,
      limit: 20,
      filters: { status: 'inactive', department: 'Engineering' },
    });
  });

  it('accepts multiple values for faceted employee filters', () => {
    const query = EmployeeListQuerySchema.parse({
      filters: JSON.stringify({
        status: ['active', 'inactive'],
        employmentType: ['PERMANENT', 'PROBATION'],
      }),
    });
    expect(query.filters).toEqual({
      status: ['active', 'inactive'],
      employmentType: ['PERMANENT', 'PROBATION'],
    });
  });
});
