import { Component, DestroyRef, OnInit, computed, effect, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/auth.service';
import { Poll } from '../../core/poll.models';
import { PollService } from '../../core/poll.service';
import { liveStatus, nowSignal } from './poll-status';
import { PollPie } from './poll-pie';

/** How often an open poll's results are refreshed, to show other people's votes. */
const REFRESH_MS = 5000;
/** Longest wait between retries after errors. */
const MAX_BACKOFF_MS = 60_000;

/** ±20% random spread so many clients don't hit the server at the same moment. */
const jitter = (ms: number) => Math.round(ms * (0.8 + Math.random() * 0.4));

@Component({
  selector: 'app-poll-detail',
  imports: [DatePipe, RouterLink, PollPie],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card wide">
      @if (poll(); as p) {
        <div class="row-between">
          <span class="badge" [attr.data-status]="status()">{{ status() }}</span>
          <span class="muted-inline">{{ timeLabel() }}</span>
        </div>
        <h1 class="question">{{ p.question }}</h1>
        <p class="creator">
          <span class="avatar" aria-hidden="true">{{ (p.createdBy?.nickname?.trim()?.[0] ?? '?').toUpperCase() }}</span>
          Created by {{ p.createdBy?.nickname ?? 'Deleted user' }}
          @if (p.viewer.isCreator) { <span class="you">(you)</span> }
        </p>

        <!-- Live countdown, only while the poll is open. Fades out and collapses when the poll ends. -->
        @if (countdown(); as c) {
          <div class="countdown" [class.urgent]="c.urgent" role="timer" animate.leave="countdown-leave"
               [attr.aria-label]="'Time left: ' + c.text + ', ends at ' + (p.endsAt | date: 'shortTime')">
            <div class="row-between">
              <span class="countdown-label">Time left</span>
              <span class="countdown-time">{{ c.text }}</span>
            </div>
            <div class="countdown-track"><div class="countdown-fill" [style.width.%]="c.percent"></div></div>
            <span class="muted-inline">Ends at {{ p.endsAt | date: 'shortTime' }}</span>
          </div>
        }

        @if (actionError()) {
          <div class="error">{{ actionError() }}</div>
        }

        <ul class="results">
          @for (o of p.options; track o.id) {
            <li>
              @if (canVote()) {
                <!-- One click votes (no separate Vote button). -->
                <button type="button" class="vote-option" [class.selected]="selected() === o.id"
                        [disabled]="busy()" (click)="vote(o.id)">
                  <span class="dot" aria-hidden="true"></span>
                  <span class="text">{{ o.text }}</span>
                  @if (busy() && selected() === o.id) { <span class="muted-inline">Voting…</span> }
                </button>
              } @else {
                <div class="row-between">
                  <span>
                    {{ o.text }}
                    @if (p.viewer.votedOptionId === o.id) { <span class="your-vote">✓ your vote</span> }
                  </span>
                  <span class="muted-inline">{{ o.votes }} {{ o.votes === 1 ? 'vote' : 'votes' }} · {{ o.percentage }}%</span>
                </div>
                <div class="bar"><div class="fill" [class.mine]="p.viewer.votedOptionId === o.id" [style.width.%]="o.percentage" [style.--i]="$index"></div></div>
              }
            </li>
          }
        </ul>

        <!-- Final results also as a pie, once the poll is over (ended or terminated). -->
        @if (status() !== 'open') {
          <app-poll-pie [options]="p.options" />
        }

        @if (canVote()) {
          <p class="muted-inline center">Click an option to vote. Results are shown after you vote. Votes are final.</p>
        }

        <p class="muted-inline">
          {{ p.totalVotes }} total {{ p.totalVotes === 1 ? 'vote' : 'votes' }} · {{ p.durationMinutes }} min poll          · {{ p.createdAt | date: 'short' }}
        </p>

        @if (p.viewer.isCreator && status() === 'open') {
          <button type="button" class="danger" [disabled]="busy()" (click)="terminate()">End poll now</button>
        }
      } @else if (error()) {
        <div class="error">{{ error() }}</div>
      } @else {
        <p>Loading…</p>
      }
      <p class="muted"><a routerLink="/polls">Back to polls</a></p>
    </div>
  `,
})
export class PollDetail implements OnInit {
  /** Bound from the :id route parameter (withComponentInputBinding). */
  readonly id = input.required<string>();

  private readonly pollService = inject(PollService);
  private readonly now = nowSignal();

  readonly poll = signal<Poll | null>(null);
  readonly error = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly selected = signal<string | null>(null);
  readonly busy = signal(false);

  readonly status = computed(() => { const p = this.poll(); return p ? liveStatus(p, this.now()) : null; });
  readonly canVote = computed(() => this.status() === 'open' && !this.poll()?.viewer.votedOptionId);
  /** Remaining time while open: "m:ss", the share of the duration left, and urgent in the last 30 seconds. */
  readonly countdown = computed(() => {
    const p = this.poll();
    if (!p || this.status() !== 'open') return null;
    const ms = Math.max(0, new Date(p.endsAt).getTime() - this.now());
    const total = Math.ceil(ms / 1000);
    const text = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
    const percent = Math.min(100, (ms / (p.durationMinutes * 60_000)) * 100);
    return { text, percent, urgent: ms <= 30_000 };
  });
  readonly timeLabel = computed(() => {
    const p = this.poll();
    // Open polls show the countdown block instead.
    if (!p || this.status() === 'open') return '';
    if (p.status === 'terminated' && p.terminatedAt) return `Ended early ${new Date(p.terminatedAt).toLocaleString()}`;
    return `Ended ${new Date(p.endsAt).toLocaleString()}`;
  });

  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private lastFetchAt = 0;

  constructor() {
    const onVisibility = () => {
      // Hidden tabs stop asking. Coming back refreshes as soon as the normal
      // interval allows, so rapid tab switching can't cause a burst of requests.
      if (document.hidden) return;
      const sinceLast = Date.now() - this.lastFetchAt;
      this.scheduleRefresh(Math.max(0, REFRESH_MS - sinceLast));
    };
    document.addEventListener('visibilitychange', onVisibility);
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      document.removeEventListener('visibilitychange', onVisibility);
    });

    // When the countdown reaches zero, fetch once to get the final status.
    effect(() => {
      if (this.status() === 'ended' && this.poll()?.status === 'open') this.scheduleRefresh(0);
    });
  }

  ngOnInit(): void {
    this.load();
  }

  /**
   * Polls the shared /results endpoint while the poll is open:
   * every ~5 s with ±20% jitter (so clients don't sync up), paused while the
   * tab is hidden, stopped once the poll is closed, and backing off
   * exponentially (up to 60 s) after errors.
   */
  private scheduleRefresh(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refreshResults(), delayMs);
  }

  private refreshResults(): void {
    const poll = this.poll();
    if (!poll || poll.status !== 'open' || document.hidden) return;
    if (this.busy()) return this.scheduleRefresh(REFRESH_MS);

    this.lastFetchAt = Date.now();
    this.pollService.results(this.id()).subscribe({
      next: (results) => {
        this.failures = 0;
        this.poll.update((p) => {
          // Cached results can be up to ~1 s old: never go back to an older
          // version than we already show (e.g. right after our own vote).
          if (!p || results.version < p.version) return p;
          return { ...p, ...results, viewer: p.viewer };
        });
        this.scheduleRefresh(jitter(REFRESH_MS));
      },
      error: () => {
        this.failures++;
        this.scheduleRefresh(Math.min(MAX_BACKOFF_MS, REFRESH_MS * 2 ** this.failures));
      },
    });
  }

  /** Votes right away for the clicked option. Ignored while a request is in flight (no double votes). */
  vote(optionId: string): void {
    if (this.busy() || !this.canVote()) return;
    this.selected.set(optionId);
    this.run(this.pollService.vote(this.id(), optionId));
  }

  terminate(): void {
    // Only the creator gets the button; the server enforces the same rule (403).
    if (!this.poll()?.viewer.isCreator) return;
    if (!confirm('End this poll now? Nobody will be able to vote after this.')) return;
    this.run(this.pollService.terminate(this.id()));
  }

  /** Full poll incl. per-user `viewer` data; once on open and after actions. */
  private load(): void {
    this.pollService.get(this.id()).subscribe({
      next: (poll) => {
        this.poll.set(poll);
        this.lastFetchAt = Date.now();
        this.scheduleRefresh(jitter(REFRESH_MS));
      },
      error: (err) => { if (!this.poll()) this.error.set(errorMessage(err)); },
    });
  }

  private run(request: ReturnType<PollService['vote']>): void {
    this.busy.set(true);
    this.actionError.set(null);
    request.subscribe({
      next: (poll) => { this.poll.set(poll); this.busy.set(false); },
      error: (err) => {
        this.actionError.set(errorMessage(err));
        this.busy.set(false);
        this.selected.set(null);
        this.load(); // the poll may have closed or been voted on elsewhere
      },
    });
  }
}
