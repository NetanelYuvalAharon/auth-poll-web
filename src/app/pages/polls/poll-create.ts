import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../core/auth.service';
import { POLL_LIMITS } from '../../core/poll.models';
import { PollService } from '../../core/poll.service';

/** Options must not repeat (case-insensitive, ignoring surrounding spaces). */
function distinctOptions(control: AbstractControl): ValidationErrors | null {
  const values = (control.value as string[]).map((v) => v.trim().toLowerCase()).filter(Boolean);
  return new Set(values).size === values.length ? null : { duplicate: true };
}

const optionControl = () =>
  new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(POLL_LIMITS.optionMax), Validators.pattern(/\S/)],
  });

@Component({
  selector: 'app-poll-create',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card wide">
      <h1>New poll</h1>

      @if (error()) {
        <div class="error">{{ error() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <label>
          Question
          <textarea formControlName="question" rows="3" [attr.maxlength]="limits.questionMax"></textarea>
          <span class="hint" [class.over]="questionLength() > limits.questionMax">
            {{ questionLength() }} / {{ limits.questionMax }}
          </span>
          @if (form.controls.question.touched && form.controls.question.invalid) {
            <span class="field-error">Question is required (max {{ limits.questionMax }} characters)</span>
          }
        </label>

        <fieldset>
          <legend>Options ({{ limits.minOptions }}-{{ limits.maxOptions }})</legend>
          @for (ctrl of options.controls; track ctrl; let i = $index) {
            <div class="option-row">
              <input [formControl]="ctrl" [placeholder]="'Option ' + (i + 1)" [attr.maxlength]="limits.optionMax" />
              @if (options.length > limits.minOptions) {
                <button type="button" class="icon" (click)="removeOption(i)" [attr.aria-label]="'Remove option ' + (i + 1)">✕</button>
              }
            </div>
          }
          @if (options.touched && options.invalid) {
            <span class="field-error">
              {{ options.hasError('duplicate') ? 'Options must be different' : 'Fill in every option' }}
            </span>
          }
          @if (options.length < limits.maxOptions) {
            <button type="button" class="secondary" (click)="addOption()">+ Add option</button>
          }
        </fieldset>

        <label>
          Duration (minutes)
          <input type="number" formControlName="durationMinutes"
                 [min]="limits.minDurationMinutes" [max]="limits.maxDurationMinutes" step="1" />
          @if (form.controls.durationMinutes.touched && form.controls.durationMinutes.invalid) {
            <span class="field-error">
              Whole minutes between {{ limits.minDurationMinutes }} and {{ limits.maxDurationMinutes }}
            </span>
          }
        </label>

        <button type="submit" [disabled]="loading()">{{ loading() ? 'Creating…' : 'Create poll' }}</button>
      </form>

      <p class="muted"><a routerLink="/polls">Back to polls</a></p>
    </div>
  `,
})
export class PollCreate {
  private readonly polls = inject(PollService);
  private readonly router = inject(Router);
  readonly limits = POLL_LIMITS;

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = inject(NonNullableFormBuilder).group({
    question: ['', [Validators.required, Validators.maxLength(POLL_LIMITS.questionMax), Validators.pattern(/\S/)]],
    options: new FormArray([optionControl(), optionControl()], { validators: distinctOptions }),
    durationMinutes: [
      5,
      [
        Validators.required,
        Validators.min(POLL_LIMITS.minDurationMinutes),
        Validators.max(POLL_LIMITS.maxDurationMinutes),
        Validators.pattern(/^\d+$/),
      ],
    ],
  });

  readonly options = this.form.controls.options;
  private readonly question = toSignal(this.form.controls.question.valueChanges, { initialValue: '' });
  readonly questionLength = () => this.question().trim().length;

  addOption(): void {
    if (this.options.length < POLL_LIMITS.maxOptions) this.options.push(optionControl());
  }

  removeOption(index: number): void {
    if (this.options.length > POLL_LIMITS.minOptions) this.options.removeAt(index);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { question, options, durationMinutes } = this.form.getRawValue();
    this.loading.set(true);
    this.error.set(null);

    this.polls
      .create({ question: question.trim(), options: options.map((o) => o.trim()), durationMinutes: Number(durationMinutes) })
      .subscribe({
        next: (poll) => this.router.navigate(['/polls', poll.id]),
        error: (err) => {
          this.error.set(errorMessage(err));
          this.loading.set(false);
        },
      });
  }
}
