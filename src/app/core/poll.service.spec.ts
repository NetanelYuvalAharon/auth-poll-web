import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { makePoll } from '../testing/poll-fixtures';
import { PollService } from './poll.service';

const API = `${environment.apiUrl}/polls`;

describe('PollService', () => {
  let service: PollService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PollService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('create posts the poll and returns it', () => {
    const poll = makePoll();
    let result;
    service.create({ question: 'Q?', options: ['A', 'B'], durationMinutes: 5 }).subscribe((p) => (result = p));
    const req = http.expectOne(API);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ question: 'Q?', options: ['A', 'B'], durationMinutes: 5 });
    req.flush({ poll });
    expect(result).toEqual(poll);
  });

  it('list unwraps the polls array', () => {
    const polls = [makePoll({ id: 'a' }), makePoll({ id: 'b' })];
    let result;
    service.list().subscribe((p) => (result = p));
    http.expectOne(API).flush({ polls });
    expect(result).toEqual(polls);
  });

  it('get, results, vote and terminate use the poll URL', () => {
    service.get('p1').subscribe();
    http.expectOne(`${API}/p1`).flush({ poll: makePoll() });

    service.results('p1').subscribe();
    http.expectOne(`${API}/p1/results`).flush({ results: {} });

    service.vote('p1', 'o2').subscribe();
    const vote = http.expectOne(`${API}/p1/vote`);
    expect(vote.request.method).toBe('POST');
    expect(vote.request.body).toEqual({ optionId: 'o2' });
    vote.flush({ poll: makePoll() });

    service.terminate('p1').subscribe();
    const terminate = http.expectOne(`${API}/p1/terminate`);
    expect(terminate.request.method).toBe('POST');
    terminate.flush({ poll: makePoll() });
  });

  it('encodes the poll id in the URL', () => {
    service.get('a/b?c').subscribe();
    http.expectOne(`${API}/a%2Fb%3Fc`).flush({ poll: makePoll() });
  });
});
