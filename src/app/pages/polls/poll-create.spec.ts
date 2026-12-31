import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { makePoll } from '../../testing/poll-fixtures';
import { submit, typeInto } from '../../testing/dom';
import { PollCreate } from './poll-create';

const API = `${environment.apiUrl}/polls`;

describe('PollCreate', () => {
  let fixture: ComponentFixture<PollCreate>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PollCreate],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(PollCreate);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const q = <T extends Element>(selector: string) => el.querySelector<T>(selector)!;
  const optionInputs = () => [...el.querySelectorAll<HTMLInputElement>('.option-row input')];
  const errors = () => [...el.querySelectorAll('.field-error')].map((e) => e.textContent?.trim());
  const button = (label: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(label));

  function fill(question: string, options: string[], minutes = '5') {
    typeInto(q<HTMLTextAreaElement>('textarea'), question);
    while (optionInputs().length < options.length) {
      button('+ Add option')!.click();
      fixture.detectChanges();
    }
    options.forEach((text, i) => typeInto(optionInputs()[i], text));
    typeInto(q<HTMLInputElement>('input[type=number]'), minutes);
    fixture.detectChanges();
  }

  it('shows errors and sends nothing when submitted empty', () => {
    submit(q('form'));
    fixture.detectChanges();
    expect(errors()).toEqual(['Question is required (max 255 characters)', 'Fill in every option']);
    http.expectNone(API);
  });

  it('counts the question length', () => {
    typeInto(q<HTMLTextAreaElement>('textarea'), '  Tea or coffee?  ');
    fixture.detectChanges();
    expect(q('.hint').textContent?.replace(/\s+/g, ' ').trim()).toBe('14 / 255');
  });

  it('allows 2 to 4 options', () => {
    expect(optionInputs()).toHaveLength(2);
    expect(el.querySelector('button.icon')).toBeNull(); // cannot go below 2

    button('+ Add option')!.click();
    fixture.detectChanges();
    button('+ Add option')!.click();
    fixture.detectChanges();
    expect(optionInputs()).toHaveLength(4);
    expect(button('+ Add option')).toBeUndefined(); // cannot go above 4

    q<HTMLButtonElement>('button[aria-label="Remove option 4"]').click();
    fixture.detectChanges();
    expect(optionInputs()).toHaveLength(3);
  });

  it('rejects options that only differ in case or spaces', () => {
    fill('Best drink?', ['Tea', ' tea ']);
    submit(q('form'));
    fixture.detectChanges();
    expect(errors()).toEqual(['Options must be different']);
    http.expectNone(API);
  });

  it('rejects a duration outside 1-60 minutes', () => {
    fill('Best drink?', ['Tea', 'Coffee'], '61');
    submit(q('form'));
    fixture.detectChanges();
    expect(errors()).toEqual(['Whole minutes between 1 and 60']);
    http.expectNone(API);
  });

  it('sends the trimmed poll and opens it', () => {
    fill('  Best drink?  ', [' Tea', 'Coffee ', 'Water'], '10');
    submit(q('form'));
    fixture.detectChanges();
    expect(button('Creating…')?.disabled).toBe(true);

    const req = http.expectOne(API);
    expect(req.request.body).toEqual({ question: 'Best drink?', options: ['Tea', 'Coffee', 'Water'], durationMinutes: 10 });
    req.flush({ poll: makePoll({ id: 'new-id' }) });
    expect(navigate).toHaveBeenCalledWith(['/polls', 'new-id']);
  });

  it('shows the server error and lets the user try again', () => {
    fill('Best drink?', ['Tea', 'Coffee']);
    submit(q('form'));
    http.expectOne(API).flush(
      { errors: { question: 'Question is too long' } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();
    expect(q('.error').textContent?.trim()).toBe('Question is too long');
    expect(button('Create poll')?.disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});
