import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-oauth-callback',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="callback-page">
      <div class="callback-card">
        <h1>Signing you in</h1>
        <p>{{ message() }}</p>
      </div>
    </div>
  `,
  styles: [`
    .callback-page {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: var(--background);
      color: var(--foreground);
    }
    .callback-card {
      width: min(420px, 100%);
      background: var(--card);
      border: 1px solid var(--card-border);
      border-radius: 20px;
      padding: 32px;
      text-align: center;
    }
    h1 {
      margin: 0 0 12px;
      font-size: 24px;
    }
    p {
      margin: 0;
      color: var(--muted);
    }
  `],
})
export class OauthCallbackComponent {
  private auth = inject(AuthService);
  private api = inject(ApiService);

  message = signal('Completing Google authentication...');

  ngOnInit(): void {
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      this.message.set('Missing login token. Please try again.');
      return;
    }

    this.api.me(token).subscribe({
      next: (user) => {
        this.auth.setAuth(user, token);
        this.message.set('Login complete. Redirecting...');
        window.history.replaceState({}, '', '/');
      },
      error: () => {
        this.message.set('Google login failed. Please try again.');
      },
    });
  }
}
