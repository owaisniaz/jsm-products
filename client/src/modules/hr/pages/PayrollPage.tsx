import { useState } from 'react'
import type { PayrollRow } from '@/modules/hr/api/hr.api'
import {
  useGeneratePayrollMutation,
  usePayrollPreviewQuery,
} from '@/modules/hr/hooks/useHr'
import { HrLoading, HrPage, HrQueryError } from '@/modules/hr/components/hr-ui'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'
import { Input } from '@/shared/components/ui/input'

function money(value: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function PayrollPage() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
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
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
        <label className="w-full max-w-xs space-y-1.5 text-sm font-medium">
          Payroll month
          <Input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
        </label>
        <Button
          type="button"
          disabled={generate.isPending || preview.isLoading || !preview.data?.length}
          onClick={() => generate.mutate(month)}
        >
          {generate.isPending ? 'Generating payslips...' : 'Generate payslips'}
        </Button>
      </Card>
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
