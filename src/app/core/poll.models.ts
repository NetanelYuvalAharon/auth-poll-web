export type PollStatus = 'open' | 'ended' | 'terminated';

export interface PollOption {
  id: string;
  text: string;
  votes: number;
  /** Share of all votes on the poll, 0-100, one decimal place. */
  percentage: number;
}

export interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  totalVotes: number;
  durationMinutes: number;
  endsAt: string;
  status: PollStatus;
  createdBy: { id: string; nickname?: string } | null;
  terminatedAt?: string;
  version: number;
  /** What the logged-in user can do with this poll. */
  viewer: { isCreator: boolean; votedOptionId: string | null };
  createdAt: string;
  updatedAt: string;
}

/** GET /polls/:id/results – the shared, cacheable part of a poll. */
export interface PollResults {
  id: string;
  version: number;
  status: PollStatus;
  endsAt: string;
  totalVotes: number;
  options: PollOption[];
}

export interface CreatePollRequest {
  question: string;
  durationMinutes: number;
  options: string[];
}

/** Must match the server's POLL_LIMITS. */
export const POLL_LIMITS = {
  questionMax: 255,
  optionMax: 100,
  minOptions: 2,
  maxOptions: 4,
  minDurationMinutes: 1,
  maxDurationMinutes: 60,
} as const;
