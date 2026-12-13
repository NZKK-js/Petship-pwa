import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (_rota, estado) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.carregar().pipe(
    map((usuario) => usuario !== null || router.createUrlTree(['/entrar'], { queryParams: { voltar: estado.url } })),
  );
};

export const sessaoInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((erro: unknown) => {
      const privada = req.url.startsWith('/api/pets') || req.url.startsWith('/api/alertas');
      if (erro instanceof HttpErrorResponse && erro.status === 401 && privada && auth.logado()) {
        auth.sessaoExpirou();
        router.navigate(['/entrar'], { queryParams: { voltar: router.url } });
      }
      return throwError(() => erro);
    }),
  );
};
