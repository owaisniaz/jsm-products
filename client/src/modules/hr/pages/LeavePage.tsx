import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import type { z } from 'zod'
import { useAuthStore } from '@/modules/auth/store/useAuthStore'
import type { LeaveRequest } from '@/modules/hr/api/hr.api'
import {
  useCreateLeaveRequestMutation,
  useLeaveRequestsQuery,
  useMyLeaveRequestsQuery,
  useReviewLeaveRequestMutation,
} from '@/modules/hr/hooks/useHr'
import {
  leaveRequestFormSchema,
  type LeaveRequestFormValues,
} from '@/modules/hr/schemas/hr.schemas'
import { HrLoading, HrPage, HrQueryError } from '@/modules/hr/components/hr-ui'
import { RHFInput } from '@/shared/components/form/rhf-input'
import {
  HrSelectField,
  HrTextareaField,
} from '@/modules/hr/components/hr-form-fields'
import { Button } from '@/shared/components/ui/button'
import { Card } from '@/shared/components/ui/card'

function requestId(request: LeaveRequest): string {
  return request.id ?? request._id ?? ''
}

export function LeavePage() {
  const identityRole = useAuthStore((state) => state.identityRole)
  const permissions = useAuthStore((state) => state.permissions)
  const canReview =
    identityRole === 'SUPER_ADMIN' || permissions.includes('employee:create')
  const canSubmitRequest = identityRole === 'EMPLOYEE'
  const myRequests = useMyLeaveRequestsQuery(!canReview)
  const companyRequests = useLeaveRequestsQuery(undefined, canReview)
  const requests = canReview ? companyRequests : myRequests

  return (
    <HrPage
      title="Leave"
      description="Submit leave requests and track working-day balances. Weekly off-days and public holidays follow company policy."
    >
      {canSubmitRequest && <LeaveRequestForm />}
      {requests.isLoading ? (
        <HrLoading label="Loading leave requests..." />
      ) : requests.error ? (
        <HrQueryError
          message={requests.error.message}
          onRetry={() => void requests.refetch()}
        />
      ) : canReview ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Company requests</h2>
          <LeaveRequestList requests={companyRequests.data ?? []} canReview />
        </section>
      ) : (
        <LeaveRequestList requests={myRequests.data ?? []} canReview={false} />
      )}
    </HrPage>
  )
}

function LeaveRequestForm() {
  const mutation = useCreateLeaveRequestMutation()
  const form = useForm<
    z.input<typeof leaveRequestFormSchema>,
    unknown,
    LeaveRequestFormValues
  >({
    resolver: zodResolver(leaveRequestFormSchema),
    defaultValues: {
      leaveType: 'ANNUAL',
      startDate: '',
      endDate: '',
      reason: '',
    },
  })

  function submit(values: LeaveRequestFormValues) {
    mutation.mutate(values, {
      onSuccess: () => form.reset(),
    })
  }

  return (
    <Card className="p-5">
      <h2 className="font-semibold">New leave request</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        The requested duration is calculated from your company’s working-day calendar.
      </p>
      <form
        className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={form.handleSubmit(submit)}
        aria-busy={mutation.isPending}
      >
        <HrSelectField
          control={form.control}
          name="leaveType"
          label="Leave type"
          placeholder="Select leave type"
          disabled={mutation.isPending}
          options={[
            { value: 'ANNUAL', label: 'Annual' },
            { value: 'CASUAL', label: 'Casual' },
            { value: 'SICK', label: 'Sick' },
            { value: 'UNPAID', label: 'Unpaid' },
          ]}
        />
        <RHFInput
          control={form.control}
          name="startDate"
          label="Start date"
          type="date"
          disabled={mutation.isPending}
        />
        <RHFInput
          control={form.control}
          name="endDate"
          label="End date"
          type="date"
          disabled={mutation.isPending}
        />
        <div className="sm:col-span-2 lg:col-span-4">
          <HrTextareaField
            control={form.control}
            name="reason"
            label="Reason"
            maxLength={1000}
            disabled={mutation.isPending}
          />
        </div>
        {mutation.error && (
          <p className="text-sm text-destructive sm:col-span-2 lg:col-span-4" role="alert">
            {mutation.error.message}
          </p>
        )}
        <div className="flex justify-end sm:col-span-2 lg:col-span-4">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Submitting...' : 'Submit request'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

function LeaveRequestList({
  requests,
  canReview,
}: {
  requests: LeaveRequest[]
  canReview: boolean
}) {
  const review = useReviewLeaveRequestMutation()
  if (!requests.length) {
    return (
      <Card className="p-5 text-sm text-muted-foreground">
        No leave requests to show.
      </Card>
    )
  }
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              {canReview && <th className="px-4 py-3 font-medium">Employee</th>}
              <th className="px-4 py-3 font-medium">Type / dates</th>
              <th className="px-4 py-3 font-medium">Days</th>
              <th className="px-4 py-3 font-medium">Reason</th>
              <th className="px-4 py-3 font-medium">Status</th>
              {canReview && <th className="px-4 py-3 text-right font-medium">Review</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {requests.map((request) => (
              <tr key={requestId(request)}>
                {canReview && (
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {request.employeeId}
                  </td>
                )}
                <td className="px-4 py-3">
                  <p className="font-medium">{request.leaveType}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {new Date(request.startDate).toLocaleDateString()} –{' '}
                    {new Date(request.endDate).toLocaleDateString()}
                  </p>
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {request.totalDays}
                  {request.status === 'APPROVED' && (
                    <span className="block text-xs text-muted-foreground">
                      {request.paidDays} paid · {request.unpaidDays} unpaid
                    </span>
                  )}
                </td>
                <td className="max-w-64 truncate px-4 py-3 text-muted-foreground">
                  {request.reason}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                    {request.status.toLowerCase()}
                  </span>
                </td>
                {canReview && (
                  <td className="px-4 py-3 text-right">
                    {request.status === 'PENDING' ? (
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          className="h-8 px-3"
                          disabled={review.isPending}
                          onClick={() =>
                            review.mutate({
                              id: requestId(request),
                              decision: 'APPROVED',
                            })
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          className="h-8 px-3"
                          disabled={review.isPending}
                          onClick={() =>
                            review.mutate({
                              id: requestId(request),
                              decision: 'REJECTED',
                            })
                          }
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Reviewed</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {review.error && (
        <p className="border-t border-border px-4 py-3 text-sm text-destructive" role="alert">
          {review.error.message}
        </p>
      )}
    </Card>
  )
}
