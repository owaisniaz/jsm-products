import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import type { PayrollRow } from '@/modules/hr/api/hr.api'
import {
  useGeneratePayrollMutation,
  usePayrollPreviewQuery,
} from '@/modules/hr/hooks/useHr'
import { HrLoading, HrPage, HrQueryError } from '@/modules/hr/components/hr-ui'
import { RHFInput } from '@/shared/components/form/rhf-input'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'

const payrollMonthSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Select a valid payroll month.'),
})

function money(value: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function PayrollPage() {
  const [initialMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const form = useForm<z.infer<typeof payrollMonthSchema>>({
    resolver: zodResolver(payrollMonthSchema),
    defaultValues: { month: initialMonth },
  })
  const month = useWatch({ control: form.control, name: 'month' })
  const preview = usePayrollPreviewQuery(month)
  const generate = useGeneratePayrollMutation()
  const totals = (preview.data ?? []).reduce(
    (result, row) => ({
      base: result.base + row.basePay,
      overtime: result.overtime + row.overtimePay,
      deductions: result.deductions + row.deductions,
      net: result.net + row.netPay,
    }),
    { base: 0, overtime: 0, deductions: 0, net: 0 },
  )

  return (
    <HrPage
      title="Payroll"
      description="Review a monthly payroll preview before generating immutable payslip snapshots for the active company."
    >
      <form
        className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        onSubmit={form.handleSubmit(({ month: selectedMonth }) =>
          generate.mutate(selectedMonth),
        )}
      >
        <Card className="flex w-full flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-xs">
            <RHFInput
              control={form.control}
              name="month"
              label="Payroll month"
              type="month"
            />
          </div>
          <Button
            type="submit"
            disabled={generate.isPending || preview.isLoading || !preview.data?.length}
          >
            {generate.isPending ? 'Generating payslips...' : 'Generate payslips'}
          </Button>
        </Card>
      </form>
      {generate.error && (
        <p className="text-sm text-destructive" role="alert">
          {generate.error.message}
        </p>
      )}
      {preview.isLoading ? (
        <HrLoading label="Calculating payroll preview..." />
      ) : preview.error ? (
        <HrQueryError
          message={preview.error.message}
          onRetry={() => void preview.refetch()}
        />
      ) : preview.data?.length ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Base pay', totals.base],
              ['Overtime', totals.overtime],
              ['Deductions', totals.deductions],
              ['Net payroll', totals.net],
            ].map(([label, amount]) => (
              <Card key={label} className="p-4">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-2 text-xl font-semibold tabular-nums">
                  {money(Number(amount))}
                </p>
              </Card>
            ))}
          </div>
          <PayrollTable rows={preview.data} />
        </>
      ) : (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          No eligible employees were found for this month.
        </Card>
      )}
    </HrPage>
  )
}

function PayrollTable({ rows }: { rows: PayrollRow[] }) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">Employee</th>
              <th className="px-4 py-3 text-right font-medium">Base pay</th>
              <th className="px-4 py-3 text-right font-medium">OT hours</th>
              <th className="px-4 py-3 text-right font-medium">Overtime</th>
              <th className="px-4 py-3 text-right font-medium">Absences</th>
              <th className="px-4 py-3 text-right font-medium">Deductions</th>
              <th className="px-4 py-3 text-right font-medium">Net pay</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.employeeId}>
                <td className="px-4 py-3">
                  <p className="font-medium">{row.employeeName}</p>
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                    {row.employeeCode}
                  </p>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{money(row.basePay)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{row.overtimeHours}</td>
                <td className="px-4 py-3 text-right tabular-nums">{money(row.overtimePay)}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {row.unpaidAbsenceDays + row.unpaidLeaveDays}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{money(row.deductions)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{money(row.netPay)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
