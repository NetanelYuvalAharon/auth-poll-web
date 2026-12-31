import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { AuthService, errorMessage } from '../../core/auth.service';

@Component({
  selector: 'app-profile',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      @if (auth.currentUser(); as user) {
        <h1>Hello, {{ user.nickname }}</h1>
        <dl>
          <dt>ID</dt><dd>{{ user.id }}</dd>
          <dt>Name</dt><dd>{{ user.name }}</dd>
          <dt>Nickname</dt><dd>{{ user.nickname }}</dd>
          <dt>Joined</dt><dd>{{ user.createdAt | date: 'medium' }}</dd>
        </dl>
      } @else if (error()) {
        <div class="error">{{ error() }}</div>
      } @else {
        <p>Loading…</p>
      }
      <button type="button" (click)="auth.logout()">Log out</button>
    </div>
  `,
})
export class Profile implements OnInit {
  readonly auth = inject(AuthService);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    // Always verify the token with the server (protected endpoint).
    this.auth.loadMe().subscribe({ error: (err) => this.error.set(errorMessage(err)) });
  }
}
