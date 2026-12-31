import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { User } from './auth.models';
import { AuthService, errorMessage } from './auth.service';

const API = environment.apiUrl;
const user: User = { id: 'u1', name: 'alice', nickname: 'Alice', createdAt: '', updatedAt: '' };

describe('AuthService', () => {
  let http: HttpTestingController;

  function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify());

  it('starts logged out without a stored token', () => {
    const auth = setup();
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.token).toBeNull();
  });

  it('starts logged in when a token is stored', () => {
    localStorage.setItem('auth_token', 'stored');
    const auth = setup();
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.token).toBe('stored');
  });

  it('login stores the token and the user', () => {
    const auth = setup();
    let result: User | undefined;
    auth.login({ name: 'alice', password: 'secret123' }).subscribe((u) => (result = u));

    const req = http.expectOne(`${API}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'alice', password: 'secret123' });
    req.flush({ user, token: 'jwt-1' });

    expect(result).toEqual(user);
    expect(auth.token).toBe('jwt-1');
    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.currentUser()).toEqual(user);
    expect(localStorage.getItem('auth_token')).toBe('jwt-1');
  });

  it('register stores the session the same way', () => {
    const auth = setup();
    auth.register({ name: 'alice', nickname: 'Alice', password: 'secret123' }).subscribe();
    http.expectOne(`${API}/auth/register`).flush({ user, token: 'jwt-2' });
    expect(auth.token).toBe('jwt-2');
    expect(auth.currentUser()).toEqual(user);
  });

  it('a failed login stores nothing', () => {
    const auth = setup();
    auth.login({ name: 'alice', password: 'wrong' }).subscribe({ error: () => {} });
    http.expectOne(`${API}/auth/login`).flush({ message: 'Invalid name or password' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('auth_token')).toBeNull();
  });

  it('loadMe sets the current user', () => {
    const auth = setup();
    auth.loadMe().subscribe();
    http.expectOne(`${API}/auth/me`).flush({ user });
    expect(auth.currentUser()).toEqual(user);
  });

  it('logout clears the session and goes to the login page', () => {
    localStorage.setItem('auth_token', 'stored');
    const auth = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    auth.logout();

    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.currentUser()).toBeNull();
    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});

describe('errorMessage', () => {
  const httpError = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

  it('explains when the server cannot be reached', () => {
    expect(errorMessage(httpError(0, null))).toContain(`Cannot reach the server at ${API}`);
  });

  it('joins field validation errors', () => {
    const err = httpError(400, { errors: { name: 'Name is required', password: 'Password must be 8-128 characters' } });
    expect(errorMessage(err)).toBe('Name is required. Password must be 8-128 characters');
  });

  it('uses the server message, then the status code', () => {
    expect(errorMessage(httpError(409, { message: 'Name already taken' }))).toBe('Name already taken');
    expect(errorMessage(httpError(500, null))).toBe('Request failed (500)');
  });

  it('has a fallback for anything that is not an HTTP error', () => {
    expect(errorMessage(new Error('boom'))).toBe('Unexpected error');
  });
});
