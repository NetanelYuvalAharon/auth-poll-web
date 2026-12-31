import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, errorMessage } from '../../core/auth.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <h1>Create account</h1>

      @if (error()) {
        <div class="error">{{ error() }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <label>
          Name
          <input formControlName="name" autocomplete="username" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <span class="field-error">Name must be 3-50 characters</span>
          }
        </label>

        <label>
          Nickname
          <input formControlName="nickname" autocomplete="nickname" />
          @if (form.controls.nickname.touched && form.controls.nickname.invalid) {
            <span class="field-error">Nickname must be 2-30 characters</span>
          }
        </label>

        <label>
          Password
          <input type="password" formControlName="password" autocomplete="new-password" />
          @if (form.controls.password.touched && form.controls.password.invalid) {
            <span class="field-error">Password must be at least 8 characters</span>
          }
        </label>

        <button type="submit" [disabled]="loading()">
          {{ loading() ? 'Creating…' : 'Create account' }}
        </button>
      </form>

      <p class="muted">Already have an account? <a routerLink="/login">Log in</a></p>
    </div>
  `,
})
export class Register {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
    nickname: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(30)]],
    password: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(128)]],
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);

    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => this.router.navigate(['/profile']),
      error: (err) => {
        this.error.set(errorMessage(err));
        this.loading.set(false);
      },
    });
  }
}
