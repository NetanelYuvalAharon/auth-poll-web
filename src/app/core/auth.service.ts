import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthResponse, LoginRequest, RegisterRequest, User } from './auth.models';

const TOKEN_KEY = 'auth_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  private readonly tokenSignal = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  readonly currentUser = signal<User | null>(null);
  readonly isLoggedIn = computed(() => this.tokenSignal() !== null);

  get token(): string | null {
    return this.tokenSignal();
  }

  register(body: RegisterRequest): Observable<User> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/register`, body)
      .pipe(tap((res) => this.storeSession(res)), map((res) => res.user));
  }

  login(body: LoginRequest): Observable<User> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/login`, body)
      .pipe(tap((res) => this.storeSession(res)), map((res) => res.user));
  }

  /** Loads the logged-in user from the server using the stored token. */
  loadMe(): Observable<User> {
    return this.http
      .get<{ user: User }>(`${this.baseUrl}/me`)
      .pipe(map((res) => res.user), tap((user) => this.currentUser.set(user)));
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    this.tokenSignal.set(null);
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }

  private storeSession({ token, user }: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, token);
    this.tokenSignal.set(token);
    this.currentUser.set(user);
  }
}

/** Turns an HTTP error into a message suitable for the UI. */
export function errorMessage(err: unknown): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return `Cannot reach the server at ${environment.apiUrl}. Is it running? ` +
        `With a self-signed certificate, open ${environment.apiUrl}/health once in this browser and accept it.`;
    }
    const details = err.error?.errors ? Object.values(err.error.errors).join('. ') : '';
    return details || err.error?.message || `Request failed (${err.status})`;
  }
  return 'Unexpected error';
}
