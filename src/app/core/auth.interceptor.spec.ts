import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../environments/environment';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const API = environment.apiUrl;

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'jwt-1');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    vi.spyOn(auth, 'logout').mockImplementation(() => {});
  });

  afterEach(() => backend.verify());

  const unauthorized = { status: 401, statusText: 'Unauthorized' };

  it('adds the bearer token to API requests', () => {
    http.get(`${API}/polls`).subscribe();
    expect(backend.expectOne(`${API}/polls`).request.headers.get('Authorization')).toBe('Bearer jwt-1');
  });

  it('does not send the token to other servers', () => {
    http.get('https://example.com/data').subscribe();
    expect(backend.expectOne('https://example.com/data').request.headers.has('Authorization')).toBe(false);
  });

  it('logs out when the API rejects the token', () => {
    http.get(`${API}/polls`).subscribe({ error: () => {} });
    backend.expectOne(`${API}/polls`).flush(null, unauthorized);
    expect(auth.logout).toHaveBeenCalledTimes(1);
  });

  it('does not log out on a failed login attempt', () => {
    http.post(`${API}/auth/login`, {}).subscribe({ error: () => {} });
    backend.expectOne(`${API}/auth/login`).flush(null, unauthorized);
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('does not log out on other errors', () => {
    http.get(`${API}/polls`).subscribe({ error: () => {} });
    backend.expectOne(`${API}/polls`).flush(null, { status: 500, statusText: 'Server Error' });
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('ignores a 401 for an old token after a newer login', () => {
    http.get(`${API}/polls`).subscribe({ error: () => {} });
    const slow = backend.expectOne(`${API}/polls`);

    // A new login happens while the old request is still on its way.
    auth.login({ name: 'alice', password: 'secret123' }).subscribe();
    backend.expectOne(`${API}/auth/login`).flush({ token: 'jwt-2', user: { id: 'u1' } });

    slow.flush(null, unauthorized);
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('passes the error on to the caller', () => {
    let status = 0;
    http.get(`${API}/polls`).subscribe({ error: (e) => (status = e.status) });
    backend.expectOne(`${API}/polls`).flush(null, unauthorized);
    expect(status).toBe(401);
  });
});
