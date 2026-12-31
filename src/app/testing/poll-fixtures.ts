import { Poll, PollOption } from '../core/poll.models';

/** A poll as the API returns it; override any field per test. */
export function makePoll(overrides: Partial<Poll> = {}): Poll {
  const now = Date.now();
  return {
    id: 'p1',
    question: 'Tea or coffee?',
    options: [
      makeOption({ id: 'o1', text: 'Tea' }),
      makeOption({ id: 'o2', text: 'Coffee' }),
    ],
    totalVotes: 0,
    durationMinutes: 5,
    endsAt: new Date(now + 5 * 60_000).toISOString(),
    status: 'open',
    createdBy: { id: 'u1', nickname: 'Alice' },
    version: 1,
    viewer: { isCreator: false, votedOptionId: null },
    createdAt: new Date(now).toISOString(),
    updatedAt: new Date(now).toISOString(),
    ...overrides,
  };
}

export function makeOption(overrides: Partial<PollOption> = {}): PollOption {
  return { id: 'o1', text: 'Option', votes: 0, percentage: 0, ...overrides };
}
