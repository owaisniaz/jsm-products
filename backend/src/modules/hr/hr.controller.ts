import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/access-token.guard.js';
import { AccessTokenGuard } from '../../auth/access-token.guard.js';
import { SuperAdminGuard } from '../../auth/super-admin.guard.js';
import { TenantGuard } from '../iam/guards/tenant.guard.js';
import {
  PermissionsGuard,
  RequirePermissions,
} from '../iam/guards/permissions.guard.js';
import { HrOperationsService } from './hr-operations.service.js';
import { HrService } from './hr.service.js';
import {
  CreateEmployeeDto,
  CreateHrShiftDto,
  CreateLeaveRequestDto,
  EmployeeListQueryDto,
  PayrollMonthSchema,
  PromoteEmployeeDto,
  ReviewLegacyLeaveBalancesDto,
  ReviewLeaveRequestDto,
  UpdateEmployeeDto,
  UpdateHrPolicyDto,
  UpsertAttendanceDto,
} from './hr.schemas.js';

function getActiveCompanyId(request: AuthenticatedRequest): string {
  if (!request.user.activeCompanyId) {
    throw new BadRequestException('Active company is required');
  }
  return request.user.activeCompanyId;
}

function getMonth(month: string | undefined): string {
  const parsed = PayrollMonthSchema.safeParse(month);
  if (!parsed.success) {
    throw new BadRequestException('Month must use YYYY-MM format');
  }
  return parsed.data;
}

function getLeaveStatus(
  status: string | undefined,
): 'PENDING' | 'APPROVED' | 'REJECTED' | undefined {
  if (status === undefined) return undefined;
  if (
    status === 'PENDING' ||
    status === 'APPROVED' ||
    status === 'REJECTED'
  ) {
    return status;
  }
  throw new BadRequestException('Invalid leave request status');
}

@Controller('hr')
@UseGuards(AccessTokenGuard)
export class HrController {
  constructor(
    private readonly hrService: HrService,
    private readonly hrOperationsService: HrOperationsService,
  ) {}

  @Get('employees')
  @RequirePermissions('employee:read')
  @UseGuards(TenantGuard, PermissionsGuard)
  listEmployees(
    @Req() request: AuthenticatedRequest,
    @Query() query: EmployeeListQueryDto,
  ) {
    return this.hrOperationsService.listEmployeesPage(
      getActiveCompanyId(request),
      query,
    );
  }

  @Get('employees/options')
  @RequirePermissions('employee:read')
  @UseGuards(TenantGuard, PermissionsGuard)
  listEmployeeOptions(@Req() request: AuthenticatedRequest) {
    return this.hrOperationsService.listEmployeeOptions(
      getActiveCompanyId(request),
    );
  }

  @Get('shifts')
  @RequirePermissions('employee:read')
  @UseGuards(TenantGuard, PermissionsGuard)
  listShifts(
    @Req() request: AuthenticatedRequest,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.hrOperationsService.listShifts(
      getActiveCompanyId(request),
      activeOnly === 'true',
    );
  }

  @Post('shifts')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  createShift(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateHrShiftDto,
  ) {
    return this.hrOperationsService.createShift(
      getActiveCompanyId(request),
      body,
    );
  }

  @Put('shifts/:id')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  updateShift(
    @Req() request: AuthenticatedRequest,
    @Param('id') shiftId: string,
    @Body() body: CreateHrShiftDto,
  ) {
    return this.hrOperationsService.updateShift(
      getActiveCompanyId(request),
      shiftId,
      body,
    );
  }

  @Post('employees')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  create(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateEmployeeDto,
  ) {
    return this.hrService.createEmployee(
      request.user.sub,
      getActiveCompanyId(request),
      body,
    );
  }

  @Get('employees/me')
  @UseGuards(TenantGuard)
  getMe(@Req() request: AuthenticatedRequest) {
    return this.hrOperationsService.getMyEmployeeProfile(
      request.user.sub,
      getActiveCompanyId(request),
    );
  }

  @Patch('employees/:id')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  updateEmployee(
    @Req() request: AuthenticatedRequest,
    @Param('id') employeeId: string,
    @Body() body: UpdateEmployeeDto,
  ) {
    return this.hrService.updateEmployee(
      request.user.sub,
      getActiveCompanyId(request),
      employeeId,
      body,
    );
  }

  @Delete('employees/:id')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  deactivateEmployee(
    @Req() request: AuthenticatedRequest,
    @Param('id') employeeId: string,
  ) {
    return this.hrService.deactivateEmployee(
      getActiveCompanyId(request),
      employeeId,
    );
  }

  @Patch('employees/:id/leave-balances/review')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  reviewLegacyLeaveBalances(
    @Req() request: AuthenticatedRequest,
    @Param('id') employeeId: string,
    @Body() body: ReviewLegacyLeaveBalancesDto,
  ) {
    return this.hrService.reviewLegacyLeaveBalances(
      request.user.sub,
      getActiveCompanyId(request),
      employeeId,
      body,
    );
  }

  @Patch('employees/:id/promote')
  @UseGuards(SuperAdminGuard)
  promote(
    @Req() request: AuthenticatedRequest,
    @Param('id') employeeId: string,
    @Body() body: PromoteEmployeeDto,
  ) {
    return this.hrService.promote(request.user.sub, employeeId, body);
  }

  @Get('policy')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  getPolicy(@Req() request: AuthenticatedRequest) {
    return this.hrOperationsService.getPolicy(getActiveCompanyId(request));
  }

  @Put('policy')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  updatePolicy(
    @Req() request: AuthenticatedRequest,
    @Body() body: UpdateHrPolicyDto,
  ) {
    return this.hrOperationsService.updatePolicy(
      getActiveCompanyId(request),
      body,
    );
  }

  @Get('attendance')
  @RequirePermissions('attendance:read')
  @UseGuards(TenantGuard, PermissionsGuard)
  listAttendance(
    @Req() request: AuthenticatedRequest,
    @Query('start') start: string,
    @Query('end') end: string,
  ) {
    return this.hrOperationsService.listAttendance(
      getActiveCompanyId(request),
      start,
      end,
    );
  }

  @Get('attendance/me')
  @UseGuards(TenantGuard)
  listMyAttendance(
    @Req() request: AuthenticatedRequest,
    @Query('start') start: string,
    @Query('end') end: string,
  ) {
    return this.hrOperationsService.listMyAttendance(
      request.user.sub,
      getActiveCompanyId(request),
      start,
      end,
    );
  }

  @Put('attendance')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  upsertAttendance(
    @Req() request: AuthenticatedRequest,
    @Body() body: UpsertAttendanceDto,
  ) {
    return this.hrOperationsService.upsertAttendance(
      request.user.sub,
      getActiveCompanyId(request),
      body,
    );
  }

  @Get('leave-requests/me')
  @UseGuards(TenantGuard)
  listMyLeaveRequests(@Req() request: AuthenticatedRequest) {
    return this.hrOperationsService.listMyLeaveRequests(
      request.user.sub,
      getActiveCompanyId(request),
    );
  }

  @Post('leave-requests')
  @UseGuards(TenantGuard)
  createLeaveRequest(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateLeaveRequestDto,
  ) {
    return this.hrOperationsService.createLeaveRequest(
      request.user.sub,
      getActiveCompanyId(request),
      body,
    );
  }

  @Get('leave-requests')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  listCompanyLeaveRequests(
    @Req() request: AuthenticatedRequest,
    @Query('status') status?: string,
  ) {
    return this.hrOperationsService.listCompanyLeaveRequests(
      getActiveCompanyId(request),
      getLeaveStatus(status),
    );
  }

  @Patch('leave-requests/:id/review')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  reviewLeaveRequest(
    @Req() request: AuthenticatedRequest,
    @Param('id') requestId: string,
    @Body() body: ReviewLeaveRequestDto,
  ) {
    return this.hrOperationsService.reviewLeaveRequest(
      request.user.sub,
      getActiveCompanyId(request),
      requestId,
      body.decision,
    );
  }

  @Get('payroll/preview')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  previewPayroll(
    @Req() request: AuthenticatedRequest,
    @Query('month') month?: string,
  ) {
    return this.hrOperationsService.previewPayroll(
      getActiveCompanyId(request),
      getMonth(month),
    );
  }

  @Post('payroll/generate')
  @RequirePermissions('employee:create')
  @UseGuards(TenantGuard, PermissionsGuard)
  generatePayroll(
    @Req() request: AuthenticatedRequest,
    @Query('month') month?: string,
  ) {
    return this.hrOperationsService.generatePayroll(
      request.user.sub,
      getActiveCompanyId(request),
      getMonth(month),
    );
  }

  @Get('payroll/me')
  @UseGuards(TenantGuard)
  listMyPayslips(@Req() request: AuthenticatedRequest) {
    return this.hrOperationsService.listMyPayslips(
      request.user.sub,
      getActiveCompanyId(request),
    );
  }
}
