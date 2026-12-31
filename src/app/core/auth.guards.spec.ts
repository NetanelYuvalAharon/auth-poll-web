import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard, guestGuard } from './auth.guards';

describe('auth guards', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  function run(guard: typeof authGuard, loggedIn: boolean) {
    localStorage.clear();
    if (loggedIn) localStorage.setItem('auth_token', 'jwt-1');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideRouter([])] });
    return TestBed.runInInjectionContext(() => guard(route, state));
  }

  const path = (result: unknown) => (result instanceof UrlTree ? result.toString() : result);

  it('authGuard lets logged-in users through', () => {
    expect(run(authGuard, true)).toBe(true);
  });

  it('authGuard sends logged-out users to /login', () => {
    expect(path(run(authGuard, false))).toBe('/login');
  });

  it('guestGuard lets logged-out users through', () => {
    expect(run(guestGuard, false)).toBe(true);
  });

  it('guestGuard sends logged-in users to /profile', () => {
    expect(path(run(guestGuard, true))).toBe('/profile');
  });
});
