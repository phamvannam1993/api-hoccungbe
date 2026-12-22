import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { HoatDongService } from './hoat-dong.service';

type Req = {
  method?: string;
  originalUrl?: string;
  url?: string;
  user?: { userId?: number };
  params?: Record<string, unknown>;
  body?: Record<string, unknown>;
};

/** Việc của phụ huynh trên trang gia đình, không phải bé đang học. */
const KHONG_PHAI_BE_HOC = /\/(bao-cao-toi|gui-co|cai-dat)(\/|$|\?)/;

/** Lấy id bé mà request này là hoạt động học của bé, hoặc null. */
export function beTrongRequest(req: Req): number | null {
  if (!['POST', 'PUT', 'PATCH'].includes(String(req.method).toUpperCase()))
    return null;
  if (KHONG_PHAI_BE_HOC.test(req.originalUrl ?? req.url ?? '')) return null;
  const v = req.params?.childId ?? req.body?.childId;
  const id = Number(v);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Sau mỗi request thành công: ghi tài khoản đã đăng nhập và bé đang học vào hoat_dong_ngay. */
@Injectable()
export class HoatDongInterceptor implements NestInterceptor {
  constructor(private readonly hd: HoatDongService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const req = ctx.switchToHttp().getRequest<Req>();
    return next.handle().pipe(
      tap(() => {
        const uid = Number(req.user?.userId);
        if (uid > 0) void this.hd.ghi('tk', uid);
        const be = beTrongRequest(req);
        if (be) void this.hd.ghi('be', be);
      }),
    );
  }
}
