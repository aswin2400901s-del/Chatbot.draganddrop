import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="login-page">
      <div class="login-card animate-fade-in">
        <!-- Logo -->
        <div class="login-logo">
          <span class="logo-mark">◈</span>
          <div>
            <div class="logo-name">VSNAP.AI</div>
            <div class="logo-sub">Visual AI Chatbot Builder</div>
          </div>
        </div>

        <!-- Tab Toggle -->
        <div class="login-tabs">
          <button class="tab-btn" [class.active]="mode() === 'login'" (click)="mode.set('login')">Sign In</button>
          <button class="tab-btn" [class.active]="mode() === 'register'" (click)="mode.set('register')">Register</button>
        </div>

        <!-- Form -->
        <form (ngSubmit)="handleSubmit()" class="login-form">
          @if (mode() === 'register') {
            <div class="field">
              <label>Full Name</label>
              <input type="text" [(ngModel)]="fullName" name="fullName" placeholder="Dr. Jane Smith" />
            </div>
          }
          <div class="field">
            <label>Email</label>
            <input type="email" [(ngModel)]="email" name="email" placeholder="you&#64;example.com" required />
          </div>
          <div class="field">
            <label>Password</label>
            <div class="password-wrap">
              <input [type]="showPassword() ? 'text' : 'password'" [(ngModel)]="password" name="password" placeholder="••••••••" required />
              <button type="button" class="eye-btn" (click)="showPassword.set(!showPassword())">
                {{ showPassword() ? '◡' : '⊙' }}
              </button>
            </div>
          </div>

          @if (error()) {
            <div class="error-msg">{{ error() }}</div>
          }

          <button type="submit" class="submit-btn" [disabled]="loading()">
            @if (loading()) {
              <span class="spinner"></span>
            }
            {{ mode() === 'login' ? 'Sign In' : 'Create Account' }}
          </button>
        </form>

        <!-- Google OAuth -->
        <div class="divider"><span>or</span></div>
        <button class="google-btn" (click)="handleGoogleLogin()">
          <span>G</span> Continue with Google
        </button>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background: var(--background);
      padding: 20px;
    }
    .login-card {
      width: 100%;
      max-width: 420px;
      background: var(--card);
      border: 1px solid var(--card-border);
      border-radius: 24px;
      padding: 40px 36px;
    }
    .login-logo {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 32px;
    }
    .logo-mark { font-size: 36px; color: var(--accent); }
    .logo-name { font-weight: 800; font-size: 22px; color: var(--foreground); letter-spacing: -0.5px; }
    .logo-sub { font-size: 11px; color: var(--muted); font-family: 'JetBrains Mono', monospace; }

    .login-tabs {
      display: flex;
      gap: 4px;
      background: var(--card-hover);
      border-radius: 12px;
      padding: 4px;
      margin-bottom: 28px;
    }
    .tab-btn {
      flex: 1;
      padding: 10px;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: var(--muted);
      font-family: 'Outfit', sans-serif;
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
      transition: all 0.2s;
    }
    .tab-btn.active {
      background: var(--accent);
      color: white;
    }

    .login-form { display: flex; flex-direction: column; gap: 18px; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field label { font-size: 12px; font-weight: 600; color: var(--subtle); }
    .field input {
      padding: 12px 14px;
      background: var(--card-hover);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      color: var(--foreground);
      font-family: 'Outfit', sans-serif;
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s;
      width: 100%;
    }
    .field input:focus { border-color: var(--accent); }
    .field input::placeholder { color: var(--subtle); }

    .password-wrap { position: relative; }
    .password-wrap input { padding-right: 40px; }
    .eye-btn {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      color: var(--muted);
      cursor: pointer;
      font-size: 16px;
    }

    .error-msg {
      padding: 10px 14px;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 10px;
      color: #fca5a5;
      font-size: 13px;
    }

    .submit-btn {
      padding: 13px;
      background: var(--accent);
      border: none;
      border-radius: 12px;
      color: white;
      font-family: 'Outfit', sans-serif;
      font-weight: 700;
      font-size: 14px;
      cursor: pointer;
      transition: all 0.2s;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .submit-btn:hover { background: var(--accent-hover); }
    .submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }

    .spinner {
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .divider {
      display: flex;
      align-items: center;
      gap: 16px;
      margin: 24px 0;
      color: var(--subtle);
      font-size: 12px;
    }
    .divider::before, .divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--card-border);
    }

    .google-btn {
      width: 100%;
      padding: 12px;
      background: var(--card-hover);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      color: var(--muted);
      font-family: 'Outfit', sans-serif;
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
      transition: all 0.2s;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }
    .google-btn:hover { border-color: rgba(var(--accent-rgb, 99, 102, 241), 0.3); color: var(--foreground); }
    .google-btn span { font-size: 18px; font-weight: 700; color: var(--accent); }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private api = inject(ApiService);

  mode = signal<'login' | 'register'>('login');
  email = '';
  password = '';
  fullName = '';
  showPassword = signal(false);
  loading = signal(false);
  error = signal('');

  handleSubmit(): void {
    this.error.set('');
    this.loading.set(true);

    const obs = this.mode() === 'login'
      ? this.api.login(this.email, this.password)
      : this.api.register(this.email, this.password, this.fullName || undefined);

    obs.subscribe({
      next: (data: any) => {
        this.auth.setAuth(data.user, data.access_token);
        this.loading.set(false);
      },
      error: (err: any) => {
        this.error.set(err.error?.detail || 'Something went wrong');
        this.loading.set(false);
      },
    });
  }

  handleGoogleLogin(): void {
    window.location.href = '/api/oauth/login';
  }
}
