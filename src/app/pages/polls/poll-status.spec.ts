import { TestBed } from '@angular/core/testing';
import { makePoll } from '../../testing/poll-fixtures';
import { liveStatus, nowSignal, timeLeft } from './poll-status';

describe('poll-status', () => {
  const NOW = Date.parse('2026-12-31T12:00:00Z');
  const endsIn = (ms: number) => new Date(NOW + ms).toISOString();

  describe('liveStatus', () => {
    it('keeps an open poll open before endsAt', () => {
      expect(liveStatus(makePoll({ endsAt: endsIn(1000) }), NOW)).toBe('open');
    });

    it('treats an open poll as ended once endsAt has passed', () => {
      expect(liveStatus(makePoll({ endsAt: endsIn(0) }), NOW)).toBe('ended');
      expect(liveStatus(makePoll({ endsAt: endsIn(-1) }), NOW)).toBe('ended');
    });

    it('keeps a terminated poll terminated', () => {
      expect(liveStatus(makePoll({ status: 'terminated', endsAt: endsIn(60_000) }), NOW)).toBe('terminated');
    });
  });

  describe('timeLeft', () => {
    it('formats minutes and zero-padded seconds, rounding up', () => {
      expect(timeLeft(makePoll({ endsAt: endsIn(245_000) }), NOW)).toBe('4:05 left');
      expect(timeLeft(makePoll({ endsAt: endsIn(59_001) }), NOW)).toBe('1:00 left');
      expect(timeLeft(makePoll({ endsAt: endsIn(1) }), NOW)).toBe('0:01 left');
    });

    it('is empty when the time is up or the poll is closed', () => {
      expect(timeLeft(makePoll({ endsAt: endsIn(0) }), NOW)).toBe('');
      expect(timeLeft(makePoll({ status: 'terminated', endsAt: endsIn(60_000) }), NOW)).toBe('');
    });
  });

  describe('nowSignal', () => {
    beforeEach(() => vi.useFakeTimers({ now: NOW }));
    afterEach(() => vi.useRealTimers());

    it('updates every second', () => {
      const now = TestBed.runInInjectionContext(() => nowSignal());
      expect(now()).toBe(NOW);
      vi.advanceTimersByTime(1000);
      expect(now()).toBe(NOW + 1000);
    });

    it('stops its timer when its owner is destroyed', () => {
      const now = TestBed.runInInjectionContext(() => nowSignal());
      TestBed.resetTestingModule(); // destroys the injector that owns the timer
      vi.advanceTimersByTime(5000);
      expect(now()).toBe(NOW);
    });
  });
});
