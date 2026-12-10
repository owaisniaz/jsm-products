import { Types } from 'mongoose';
import { EmployeeRepository } from './employee.repository.js';
import { EmployeeListQuerySchema } from './hr.schemas.js';

describe('EmployeeRepository pagination', () => {
  it('scopes aggregation to one company and applies database filtering and pagination', async () => {
    const companyId = new Types.ObjectId().toString();
    const execute = vi.fn().mockResolvedValue([
      { data: [], meta: [{ totalRecords: 12 }] },
    ]);
    const aggregate = vi.fn().mockReturnValue({ exec: execute });
    const repository = new EmployeeRepository({ aggregate } as never);
    const query = EmployeeListQuerySchema.parse({
      page: '3',
      limit: '5',
      search: 'sam',
      sortBy: 'fullName',
      sortOrder: 'desc',
      filters: JSON.stringify({
        status: 'active',
        employmentType: 'PERMANENT',
      }),
    });

    await expect(
      repository.listByCompanyPage(companyId, query),
    ).resolves.toEqual({ data: [], totalRecords: 12 });

    const pipeline = aggregate.mock.calls[0][0];
    expect(pipeline[0].$match).toMatchObject({
      companyId: new Types.ObjectId(companyId),
      isActive: true,
      employmentType: 'PERMANENT',
    });
    expect(pipeline).toContainEqual({
      $match: {
        $or: expect.arrayContaining([
          { fullName: expect.any(RegExp) },
          { 'user.email': expect.any(RegExp) },
        ]),
      },
    });
    const facet = pipeline.find((stage: { $facet?: unknown }) => stage.$facet)
      .$facet;
    expect(facet.data).toEqual(
      expect.arrayContaining([
        { $skip: 10 },
        { $limit: 5 },
      ]),
    );
    expect(facet.meta).toEqual([{ $count: 'totalRecords' }]);
  });

  it('rejects unsupported filters and invalid page sizes', () => {
    expect(() =>
      EmployeeListQuerySchema.parse({
        filters: JSON.stringify({ role: 'owner' }),
      }),
    ).toThrow();
    expect(() =>
      EmployeeListQuerySchema.parse({ page: '1', limit: '1000' }),
    ).toThrow();
  });

  it('uses inclusion filters for multiple selected employment types', async () => {
    const companyId = new Types.ObjectId().toString();
    const aggregate = vi.fn().mockReturnValue({
      exec: vi.fn().mockResolvedValue([{ data: [], meta: [] }]),
    });
    const repository = new EmployeeRepository({ aggregate } as never);
    const query = EmployeeListQuerySchema.parse({
      filters: JSON.stringify({
        employmentType: ['PERMANENT', 'PROBATION'],
        status: ['active', 'inactive'],
      }),
    });

    await repository.listByCompanyPage(companyId, query);

    expect(aggregate.mock.calls[0][0][0].$match).toMatchObject({
      employmentType: { $in: ['PERMANENT', 'PROBATION'] },
    });
    expect(aggregate.mock.calls[0][0][0].$match).not.toHaveProperty('isActive');
  });
});
