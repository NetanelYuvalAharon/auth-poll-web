import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Poll } from '../../core/poll.models';
import { makeOption, makePoll } from '../../testing/poll-fixtures';
import { PollDetail } from './poll-detail';

const API = `${environment.apiUrl}/polls`;
const NOW = Date.parse('2026-12-31T12:00:00Z');

describe('PollDetail', () => {
  let fixture: ComponentFixture<PollDetail>;
  let http: HttpTestingController;
  let el: HTMLElement;

  /** Opens the page and answers its first GET with `poll`. */
  function open(poll: Poll) {
    TestBed.configureTestingModule({
      imports: [PollDetail],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PollDetail);
    fixture.componentRef.setInput('id', poll.id);
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API}/${poll.id}`).flush({ poll });
    fixture.detectChanges();
  }

  const text = (selector: string) => el.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  const all = <T extends HTMLElement = HTMLButtonElement>(selector: string) => [...el.querySelectorAll<T>(selector)];
  const endsIn = (ms: number) => new Date(NOW + ms).toISOString();

  /** Moves the clock forward, answering any results refreshes on the way with `results`. */
  function advance(ms: number, results?: Partial<Poll>) {
    for (let left = ms; left > 0; left -= 500) {
      vi.advanceTimersByTime(Math.min(500, left));
      for (const req of http.match(`${API}/p1/results`)) req.flush({ results: results ?? {} });
    }
    fixture.detectChanges();
  }

  beforeEach(() => vi.useFakeTimers({ now: NOW }));
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('open poll, not voted yet', () => {
    const poll = () => makePoll({ id: 'p1', endsAt: endsIn(45_000), durationMinutes: 1 });

    it('shows the options as vote buttons and hides the results', () => {
      open(poll());
      expect(text('.badge')).toBe('open');
      expect(all('button.vote-option').map((b) => b.textContent?.trim())).toEqual(['Tea', 'Coffee']);
      expect(all('.fill')).toHaveLength(0);
      expect(el.querySelector('app-poll-pie')).toBeNull();
    });

    it('votes on the first click and ignores a second click while sending', () => {
      open(poll());
      const [tea] = all('button.vote-option');
      tea.click();
      tea.click(); // a double click must not send two votes

      const req = http.expectOne(`${API}/p1/vote`);
      expect(req.request.body).toEqual({ optionId: 'o1' });

      fixture.detectChanges();
      expect(text('button.vote-option.selected')).toContain('Voting…');
      expect(all('button.vote-option').every((b) => b.disabled)).toBe(true);

      req.flush({
        poll: makePoll({
          id: 'p1', endsAt: endsIn(45_000), totalVotes: 1,
          options: [makeOption({ id: 'o1', text: 'Tea', votes: 1, percentage: 100 }), makeOption({ id: 'o2', text: 'Coffee' })],
          viewer: { isCreator: false, votedOptionId: 'o1' },
        }),
      });
      fixture.detectChanges();

      expect(all('button.vote-option')).toHaveLength(0);
      // Each row: option text (with "✓ your vote" on the voted one) and its count.
      const rows = all('.results li .row-between').map((row) =>
        [...row.children].map((part) => part.textContent?.replace(/\s+/g, ' ').trim()),
      );
      expect(rows).toEqual([
        ['Tea ✓ your vote', '1 vote · 100%'],
        ['Coffee', '0 votes · 0%'],
      ]);
      expect(all('.fill').map((f) => f.style.width)).toEqual(['100%', '0%']);
    });

    it('shows the error and lets the user try again when a vote fails', () => {
      open(poll());
      all('button.vote-option')[1].click();
      http.expectOne(`${API}/p1/vote`).flush({ message: 'Poll is not open' }, { status: 409, statusText: 'Conflict' });
      http.expectOne(`${API}/p1`).flush({ poll: poll() }); // reloads the poll after an error
      fixture.detectChanges();

      expect(text('.error')).toBe('Poll is not open');
      expect(el.querySelector('button.vote-option.selected')).toBeNull();
      expect(all('button.vote-option').some((b) => b.disabled)).toBe(false);
    });
  });

  describe('countdown', () => {
    it('counts down every second', () => {
      open(makePoll({ id: 'p1', endsAt: endsIn(45_000), durationMinutes: 1 }));
      expect(text('.countdown-time')).toBe('0:45');
      expect(el.querySelector<HTMLElement>('.countdown-fill')?.style.width).toBe('75%');
      advance(3000);
      expect(text('.countdown-time')).toBe('0:42');
    });

    it('turns red in the last 30 seconds', () => {
      open(makePoll({ id: 'p1', endsAt: endsIn(31_000), durationMinutes: 1 }));
      expect(el.querySelector('.countdown')?.classList).not.toContain('urgent');
      advance(1000);
      expect(text('.countdown-time')).toBe('0:30');
      expect(el.querySelector('.countdown')?.classList).toContain('urgent');
    });

    it('switches to "ended" and fetches the final results when time runs out', () => {
      open(makePoll({ id: 'p1', endsAt: endsIn(2_000), durationMinutes: 1 }));
      advance(2000, {
        id: 'p1', version: 2, status: 'ended', endsAt: endsIn(2_000), totalVotes: 1,
        options: [makeOption({ id: 'o1', text: 'Tea', votes: 1, percentage: 100 }), makeOption({ id: 'o2', text: 'Coffee' })],
      });

      expect(text('.badge')).toBe('ended');
      expect(fixture.componentInstance.countdown()).toBeNull();
      expect(el.querySelector('app-poll-pie')).not.toBeNull();
      expect(text('.row-between .muted-inline')).toMatch(/^Ended /);
    });

    it('is not shown for a closed poll', () => {
      open(makePoll({ id: 'p1', status: 'terminated', endsAt: endsIn(60_000), terminatedAt: endsIn(-1000) }));
      expect(el.querySelector('.countdown')).toBeNull();
      expect(text('.badge')).toBe('terminated');
      expect(text('.row-between .muted-inline')).toMatch(/^Ended early /);
    });
  });

  describe('live results', () => {
    const voted = () => makePoll({
      id: 'p1', version: 2, endsAt: endsIn(60_000), totalVotes: 1,
      options: [makeOption({ id: 'o1', text: 'Tea', votes: 1, percentage: 100 }), makeOption({ id: 'o2', text: 'Coffee' })],
      viewer: { isCreator: false, votedOptionId: 'o1' },
    });

    it('picks up other people\'s votes from the timed refresh', () => {
      open(voted());
      advance(7000, {
        id: 'p1', version: 3, status: 'open', endsAt: endsIn(60_000), totalVotes: 2,
        options: [makeOption({ id: 'o1', text: 'Tea', votes: 1, percentage: 50 }), makeOption({ id: 'o2', text: 'Coffee', votes: 1, percentage: 50 })],
      });
      expect(all('.muted-inline').map((s) => s.textContent?.trim())).toContain('1 vote · 50%');
      expect(text('.results li:first-child')).toContain('✓ your vote'); // per-user data is kept
    });

    it('ignores a refresh that is older than what is shown', () => {
      open(voted());
      advance(7000, { id: 'p1', version: 1, status: 'open', endsAt: endsIn(60_000), totalVotes: 0, options: [] });
      expect(all('.results li')).toHaveLength(2);
      expect(text('.results li:first-child')).toContain('1 vote · 100%');
    });
  });

  describe('ending a poll early', () => {
    it('lets only the creator end an open poll, after confirming', () => {
      open(makePoll({ id: 'p1', endsAt: endsIn(60_000), viewer: { isCreator: true, votedOptionId: null } }));
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);

      el.querySelector<HTMLButtonElement>('button.danger')!.click();
      expect(confirm).toHaveBeenCalled();
      http.expectOne(`${API}/p1/terminate`).flush({
        poll: makePoll({ id: 'p1', status: 'terminated', terminatedAt: endsIn(0), endsAt: endsIn(60_000), viewer: { isCreator: true, votedOptionId: null } }),
      });
      fixture.detectChanges();

      expect(text('.badge')).toBe('terminated');
      expect(el.querySelector('button.danger')).toBeNull();
      expect(el.querySelector('app-poll-pie')).not.toBeNull();
    });

    it('does nothing when the creator cancels', () => {
      open(makePoll({ id: 'p1', endsAt: endsIn(60_000), viewer: { isCreator: true, votedOptionId: null } }));
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      el.querySelector<HTMLButtonElement>('button.danger')!.click();
      http.expectNone(`${API}/p1/terminate`);
    });

    it('is not offered to other users', () => {
      open(makePoll({ id: 'p1', endsAt: endsIn(60_000) }));
      expect(el.querySelector('button.danger')).toBeNull();
    });
  });

  it('shows the error when the poll cannot be loaded', () => {
    TestBed.configureTestingModule({
      imports: [PollDetail],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PollDetail);
    fixture.componentRef.setInput('id', 'missing');
    el = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne(`${API}/missing`).flush({ message: 'Poll not found' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(text('.error')).toBe('Poll not found');
  });
});
