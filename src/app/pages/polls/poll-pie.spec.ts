import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PollOption } from '../../core/poll.models';
import { makeOption } from '../../testing/poll-fixtures';
import { PollPie } from './poll-pie';

describe('PollPie', () => {
  let fixture: ComponentFixture<PollPie>;
  let el: HTMLElement;

  function render(options: PollOption[]) {
    fixture = TestBed.createComponent(PollPie);
    fixture.componentRef.setInput('options', options);
    fixture.detectChanges();
    el = fixture.nativeElement;
  }

  const labels = () => [...el.querySelectorAll('.slice-label')].map((t) => t.textContent?.trim());

  it('draws one slice per option with votes, in fixed colors', () => {
    render([
      makeOption({ id: 'a', text: 'Tea', votes: 3, percentage: 60 }),
      makeOption({ id: 'b', text: 'Coffee', votes: 2, percentage: 40 }),
      makeOption({ id: 'c', text: 'Water', votes: 0, percentage: 0 }),
    ]);
    const slices = [...el.querySelectorAll('path.slice')];
    expect(slices).toHaveLength(2); // no slice for 0 votes
    expect(slices.map((s) => s.getAttribute('fill'))).toEqual(['#257de0', '#f47230']);
    expect(labels()).toEqual(['60%', '40%']);
  });

  it('lists every option in the legend, including ones without votes', () => {
    render([
      makeOption({ id: 'a', text: 'Tea', votes: 1, percentage: 100 }),
      makeOption({ id: 'b', text: 'Coffee', votes: 0, percentage: 0 }),
    ]);
    const rows = [...el.querySelectorAll('.legend li')].map((li) => [
      li.querySelector('.name')?.textContent?.trim(),
      li.querySelector('.value')?.textContent?.trim(),
    ]);
    expect(rows).toEqual([['Tea', '100%'], ['Coffee', '0%']]);
  });

  it('draws a full circle when one option has every vote', () => {
    render([
      makeOption({ id: 'a', text: 'Tea', votes: 4, percentage: 100 }),
      makeOption({ id: 'b', text: 'Coffee', votes: 0, percentage: 0 }),
    ]);
    expect(el.querySelectorAll('circle.slice')).toHaveLength(1);
    expect(el.querySelectorAll('path.slice')).toHaveLength(0);
    expect(labels()).toEqual(['100%']);
  });

  it('leaves the in-slice label off slices under 8%', () => {
    render([
      makeOption({ id: 'a', text: 'A', votes: 95, percentage: 95 }),
      makeOption({ id: 'b', text: 'B', votes: 5, percentage: 5 }),
    ]);
    expect(el.querySelectorAll('path.slice')).toHaveLength(2);
    expect(labels()).toEqual(['95%']);
  });

  it('uses dark label ink on the yellow fourth slice', () => {
    const fixtureComponent = () => fixture.componentInstance;
    render([1, 2, 3, 4].map((n) => makeOption({ id: `o${n}`, text: `O${n}`, votes: 1, percentage: 25 })));
    expect(fixtureComponent().slices().map((s) => s.ink)).toEqual(['#ffffff', '#ffffff', '#ffffff', '#0b0b0b']);
  });

  it('draws nothing when there are no votes', () => {
    render([makeOption({ id: 'a', text: 'Tea' }), makeOption({ id: 'b', text: 'Coffee' })]);
    expect(el.querySelector('figure')).toBeNull();
  });

  it('describes the results for screen readers', () => {
    render([
      makeOption({ id: 'a', text: 'Tea', votes: 2, percentage: 66.7 }),
      makeOption({ id: 'b', text: 'Coffee', votes: 1, percentage: 33.3 }),
    ]);
    expect(el.querySelector('svg')?.getAttribute('aria-label')).toBe('Final results: Tea 66.7%, Coffee 33.3%');
  });

  it('highlights the focused legend row and dims the others', () => {
    render([
      makeOption({ id: 'a', text: 'Tea', votes: 1, percentage: 50 }),
      makeOption({ id: 'b', text: 'Coffee', votes: 1, percentage: 50 }),
    ]);
    const [tea, coffee] = el.querySelectorAll<HTMLElement>('.legend li');
    tea.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(tea.classList).not.toContain('dim');
    expect(coffee.classList).toContain('dim');
    expect([...el.querySelectorAll('path.slice')].map((s) => s.classList.contains('dim'))).toEqual([false, true]);

    tea.dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.dim')).toHaveLength(0);
  });
});
