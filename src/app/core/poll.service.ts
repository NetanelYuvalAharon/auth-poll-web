import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { CreatePollRequest, Poll, PollResults } from './poll.models';

@Injectable({ providedIn: 'root' })
export class PollService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/polls`;

  create(body: CreatePollRequest): Observable<Poll> {
    return this.http.post<{ poll: Poll }>(this.baseUrl, body).pipe(map((r) => r.poll));
  }

  list(): Observable<Poll[]> {
    return this.http.get<{ polls: Poll[] }>(this.baseUrl).pipe(map((r) => r.polls));
  }

  get(id: string): Observable<Poll> {
    return this.http.get<{ poll: Poll }>(this.url(id)).pipe(map((r) => r.poll));
  }

  /**
   * Shared results only (no per-user data). The server sends Cache-Control and
   * an ETag, so the browser itself revalidates with If-None-Match and an
   * unchanged poll costs an empty 304.
   */
  results(id: string): Observable<PollResults> {
    return this.http.get<{ results: PollResults }>(`${this.url(id)}/results`).pipe(map((r) => r.results));
  }

  vote(pollId: string, optionId: string): Observable<Poll> {
    return this.http.post<{ poll: Poll }>(`${this.url(pollId)}/vote`, { optionId }).pipe(map((r) => r.poll));
  }

  terminate(pollId: string): Observable<Poll> {
    return this.http.post<{ poll: Poll }>(`${this.url(pollId)}/terminate`, {}).pipe(map((r) => r.poll));
  }

  private url(id: string): string {
    return `${this.baseUrl}/${encodeURIComponent(id)}`;
  }
}
