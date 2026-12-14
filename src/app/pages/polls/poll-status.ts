import { DestroyRef, inject, signal } from '@angular/core';
import { Poll, PollStatus } from '../../core/poll.models';

/** A signal holding Date.now(), refreshed every second while the component lives. */
export function nowSignal() {
  const now = signal(Date.now());
  const timer = setInterval(() => now.set(Date.now()), 1000);
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return now.asReadonly();
}

/** The server's status, but flips to "ended" locally once endsAt passes. */
export function liveStatus(poll: Poll, now: number): PollStatus {
  if (poll.status === 'open' && new Date(poll.endsAt).getTime() <= now) return 'ended';
  return poll.status;
}

/** "4:05 left" for open polls, otherwise empty. */
export function timeLeft(poll: Poll, now: number): string {
  const ms = new Date(poll.endsAt).getTime() - now;
  if (poll.status !== 'open' || ms <= 0) return '';
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s} left`;
}
