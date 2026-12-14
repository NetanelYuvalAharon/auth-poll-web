import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

/** Adds the Bearer token to API calls and logs out when the server rejects it. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token;
  const isApiCall = req.url.startsWith(environment.apiUrl);

  const request = token && isApiCall
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(request).pipe(
    catchError((err: unknown) => {
      const isAuthAttempt = req.url.endsWith('/auth/login') || req.url.endsWith('/auth/register');
      // Only log out if the rejected token is still the current one. A slow
      // request sent with an old token must not end a newer login session.
      const tokenStillCurrent = token !== null && auth.token === token;
      if (err instanceof HttpErrorResponse && err.status === 401 && isApiCall && !isAuthAttempt && tokenStillCurrent) {
        auth.logout();
      }
      return throwError(() => err);
    }),
  );
};
