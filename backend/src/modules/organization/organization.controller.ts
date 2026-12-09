import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/access-token.guard.js';
import { AccessTokenGuard } from '../../auth/access-token.guard.js';
import { SuperAdminGuard } from '../../auth/super-admin.guard.js';
import { GroupsService } from '../../groups/groups.service.js';
import { CreateGroupDto } from '../../groups/dto/create-group.dto.js';
import { ListGroupsQueryDto } from '../../groups/dto/list-groups-query.dto.js';

@Controller('groups')
@UseGuards(AccessTokenGuard)
export class OrganizationController {
  constructor(private readonly groupsService: GroupsService) {}

  @Post()
  @UseGuards(SuperAdminGuard)
  create(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateGroupDto,
  ) {
    return this.groupsService.create(request.user.sub, body);
  }

  @Get()
  list(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListGroupsQueryDto,
  ) {
    return this.groupsService.list(request.user.sub, query);
  }
}
