import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'polls' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/register/register').then((m) => m.Register),
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/profile/profile').then((m) => m.Profile),
  },
  {
    path: 'polls',
    canActivate: [authGuard],
    children: [
      { path: '', loadComponent: () => import('./pages/polls/poll-list').then((m) => m.PollList) },
      { path: 'new', loadComponent: () => import('./pages/polls/poll-create').then((m) => m.PollCreate) },
      { path: ':id', loadComponent: () => import('./pages/polls/poll-detail').then((m) => m.PollDetail) },
    ],
  },
  { path: '**', redirectTo: '' },
];
