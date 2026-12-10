import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthSecurityModule } from '../../auth/auth-security.module.js';
import { IamModule } from '../iam/iam.module.js';
import { OrganizationModule } from '../organization/organization.module.js';
import { Employee, EmployeeSchema } from './schemas/employee.schema.js';
import { AttendanceLog, AttendanceLogSchema } from './schemas/attendance-log.schema.js';
import { CompanyHrPolicy, CompanyHrPolicySchema } from './schemas/company-hr-policy.schema.js';
import { LeaveRequest, LeaveRequestSchema } from './schemas/leave-request.schema.js';
import { Payslip, PayslipSchema } from './schemas/payslip.schema.js';
import { HrShift, HrShiftSchema } from './schemas/hr-shift.schema.js';
import { EmployeeRepository } from './employee.repository.js';
import { HrShiftRepository } from './hr-shift.repository.js';
import { AttendanceRepository } from './attendance.repository.js';
import { CompanyHrPolicyRepository } from './company-hr-policy.repository.js';
import { LeaveRequestRepository } from './leave-request.repository.js';
import { PayslipRepository } from './payslip.repository.js';
import { HrService } from './hr.service.js';
import { HrOperationsService } from './hr-operations.service.js';
import { HrController } from './hr.controller.js';
import { EmployeeInviteListener } from './employee-invite.listener.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Employee.name, schema: EmployeeSchema },
      { name: AttendanceLog.name, schema: AttendanceLogSchema },
      { name: CompanyHrPolicy.name, schema: CompanyHrPolicySchema },
      { name: LeaveRequest.name, schema: LeaveRequestSchema },
      { name: Payslip.name, schema: PayslipSchema },
      { name: HrShift.name, schema: HrShiftSchema },
    ]),
    AuthSecurityModule,
    IamModule,
    OrganizationModule,
  ],
  controllers: [HrController],
  providers: [
    EmployeeRepository,
    HrShiftRepository,
    AttendanceRepository,
    CompanyHrPolicyRepository,
    LeaveRequestRepository,
    PayslipRepository,
    HrService,
    HrOperationsService,
    EmployeeInviteListener,
  ],
  exports: [HrService],
})
export class HrModule {}
