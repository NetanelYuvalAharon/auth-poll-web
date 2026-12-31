import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.isLoggedIn()) {
      <nav class="topnav">
        <a routerLink="/polls" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Polls</a>
        <a routerLink="/polls/new" routerLinkActive="active">New poll</a>
        <a routerLink="/profile" routerLinkActive="active">Profile</a>
        <button type="button" class="link" (click)="auth.logout()">Log out</button>
      </nav>
    }
    <router-outlet />
  `,
})
export class App {
  readonly auth = inject(AuthService);
}
