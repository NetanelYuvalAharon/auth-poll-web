import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../core/auth.service';
import { Poll } from '../../core/poll.models';
import { PollService } from '../../core/poll.service';
import { liveStatus, nowSignal, timeLeft } from './poll-status';

@Component({
  selector: 'app-poll-list',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card wide">
      <div class="row-between">
        <h1>Polls</h1>
        <a class="button-link" routerLink="/polls/new">+ New poll</a>
      </div>

      @if (error()) {
        <div class="error">{{ error() }}</div>
      } @else if (polls() === null) {
        <p>Loading…</p>
      } @else {
        @for (poll of polls(); track poll.id) {
          <a class="poll-item" [routerLink]="['/polls', poll.id]">
            <span class="creator">
              <span class="avatar" aria-hidden="true">{{ initial(poll) }}</span>
              {{ poll.createdBy?.nickname ?? 'Deleted user' }}
              @if (poll.viewer.isCreator) { <span class="you">(you)</span> }
            </span>
            <span class="poll-question">{{ poll.question }}</span>
            <span class="poll-meta">
              <span class="badge" [attr.data-status]="status(poll)">{{ status(poll) }}</span>
              {{ poll.options.length }} options · {{ poll.totalVotes }} {{ poll.totalVotes === 1 ? 'vote' : 'votes' }}
              @if (left(poll)) { · {{ left(poll) }} }
              @if (poll.viewer.votedOptionId) { · <span class="your-vote">✓ voted</span> }
            </span>
          </a>
        } @empty {
          <p class="muted">No polls yet. <a routerLink="/polls/new">Create the first one</a>.</p>
        }
      }
    </div>
  `,
})
export class PollList implements OnInit {
  private readonly pollService = inject(PollService);
  private readonly now = nowSignal();

  readonly polls = signal<Poll[] | null>(null);
  readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.pollService.list().subscribe({
      next: (polls) => this.polls.set(polls),
      error: (err) => this.error.set(errorMessage(err)),
    });
  }

  status(poll: Poll) {
    return liveStatus(poll, this.now());
  }

  left(poll: Poll) {
    return timeLeft(poll, this.now());
  }

  initial(poll: Poll) {
    return (poll.createdBy?.nickname?.trim()[0] ?? '?').toUpperCase();
  }
}
