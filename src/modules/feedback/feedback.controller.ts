import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AdminGuard } from '../../common/guards/admin.guard';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { FeedbackService } from './feedback.service';

class CreateFeedbackDto {
  @IsString() @IsNotEmpty() @MaxLength(100) name: string;
  @IsEmail() email: string;
  @IsString() @IsNotEmpty() @MaxLength(1000) message: string;
  @IsString() @IsOptional() @MaxLength(50) topic?: string;
}

class ReplyFeedbackDto {
  @IsString() @IsNotEmpty() @MaxLength(5000) message: string;
}

type JwtReq = { user: { userId: number; email?: string } };

@ApiTags('Feedback')
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Gửi góp ý / liên hệ' })
  async submit(@Body() dto: CreateFeedbackDto) {
    await this.feedbackService.create(dto);
    return {
      success: true,
      message: 'Cảm ơn bạn đã liên hệ! Chúng tôi sẽ phản hồi sớm nhất có thể.',
    };
  }

  @Get()
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  findAll(@Query('page') page?: string, @Query('limit') limit?: string) {
    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(100, Math.max(1, Number(limit) || 20));
    return this.feedbackService.findAll(p, l);
  }

  @Patch(':id/read')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  markRead(@Param('id', ParseIntPipe) id: number) {
    return this.feedbackService.markRead(id);
  }

  @Delete(':id')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  delete(@Param('id', ParseIntPipe) id: number) {
    return this.feedbackService.delete(id);
  }

  @Post(':id/reply')
  @UseGuards(AuthGuard('jwt'), AdminGuard)
  @ApiOperation({ summary: 'Admin trả lời góp ý qua email' })
  reply(
    @Req() req: JwtReq,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplyFeedbackDto,
  ) {
    return this.feedbackService.reply(id, dto.message.trim(), req.user.email);
  }
}
