import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth.service';
import { submit, typeInto } from '../../testing/dom';
import { Login } from './login';

const API = environment.apiUrl;

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(Login);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const field = (name: string) => el.querySelector<HTMLInputElement>(`input[formcontrolname=${name}]`)!;
  const submitButton = () => el.querySelector<HTMLButtonElement>('button[type=submit]')!;

  function fillIn(name: string, password: string) {
    typeInto(field('name'), name);
    typeInto(field('password'), password);
    fixture.detectChanges();
  }

  it('keeps the button disabled until both fields are filled', () => {
    expect(submitButton().disabled).toBe(true);
    typeInto(field('name'), 'alice');
    fixture.detectChanges();
    expect(submitButton().disabled).toBe(true);
    typeInto(field('password'), 'secret123');
    fixture.detectChanges();
    expect(submitButton().disabled).toBe(false);
  });

  it('logs in and goes to the profile page', () => {
    fillIn('alice', 'secret123');
    submit(el.querySelector('form')!);
    fixture.detectChanges();
    expect(submitButton().textContent?.trim()).toBe('Logging in…');

    const req = http.expectOne(`${API}/auth/login`);
    expect(req.request.body).toEqual({ name: 'alice', password: 'secret123' });
    req.flush({ token: 'jwt-1', user: { id: 'u1', name: 'alice', nickname: 'Alice', createdAt: '', updatedAt: '' } });

    expect(TestBed.inject(AuthService).isLoggedIn()).toBe(true);
    expect(navigate).toHaveBeenCalledWith(['/profile']);
  });

  it('shows the server message on wrong credentials', () => {
    fillIn('alice', 'wrong-password');
    submit(el.querySelector('form')!);
    http.expectOne(`${API}/auth/login`).flush(
      { message: 'Invalid name or password' },
      { status: 401, statusText: 'Unauthorized' },
    );
    fixture.detectChanges();

    expect(el.querySelector('.error')?.textContent?.trim()).toBe('Invalid name or password');
    expect(submitButton().textContent?.trim()).toBe('Log in');
    expect(navigate).not.toHaveBeenCalled();
  });
});
