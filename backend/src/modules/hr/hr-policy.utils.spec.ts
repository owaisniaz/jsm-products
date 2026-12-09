import { listLeaveDates } from './hr-policy.utils.js';

const startDate = new Date('2025-04-18T00:00:00.000Z');
const endDate = new Date('2025-04-21T00:00:00.000Z');
const policy = {
  weeklyOffDays: [0, 6],
  publicHolidays: [],
  applySandwichRule: false,
};

describe('listLeaveDates', () => {
  it('counts configured working days and excludes weekly off-days', () => {
    expect(listLeaveDates(startDate, endDate, policy).map((date) =>
      date.toISOString().slice(0, 10),
    )).toEqual(['2025-04-18', '2025-04-21']);
  });

  it('includes intermediate weekly off-days only when sandwich policy is enabled', () => {
    expect(
      listLeaveDates(startDate, endDate, {
        ...policy,
        applySandwichRule: true,
      }).map((date) => date.toISOString().slice(0, 10)),
    ).toEqual([
      '2025-04-18',
      '2025-04-19',
      '2025-04-20',
      '2025-04-21',
    ]);
  });

  it('never counts a public holiday as leave under the sandwich policy', () => {
    const dates = listLeaveDates(startDate, endDate, {
      ...policy,
      applySandwichRule: true,
      publicHolidays: [
        { date: new Date('2025-04-19T00:00:00.000Z'), name: 'Holiday' },
      ],
    });

    expect(dates.map((date) => date.toISOString().slice(0, 10))).toEqual([
      '2025-04-18',
      '2025-04-21',
    ]);
  });
});
