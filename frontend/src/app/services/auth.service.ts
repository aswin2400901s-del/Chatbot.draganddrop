import { Injectable, signal, computed } from '@angular/core';
import type { User } from '../models/types';

@Injectable({ providedIn: 'root' })
export class AuthService {
    user = signal<User | null>(null);
    token = signal<string | null>(null);
    isAuthenticated = computed(() => !!this.token());

    constructor() {
        this.loadFromStorage();
    }

    private loadFromStorage(): void {
        try {
            const savedToken = localStorage.getItem('vsnap-token');
            const savedUser = localStorage.getItem('vsnap-user');
            if (savedToken) {
                this.token.set(savedToken);
                if (savedUser) this.user.set(JSON.parse(savedUser));
            }
        } catch {
            /* ignore corrupt storage */
        }
    }

    private saveToStorage(): void {
        const t = this.token();
        const u = this.user();
        if (t) {
            localStorage.setItem('vsnap-token', t);
            if (u) localStorage.setItem('vsnap-user', JSON.stringify(u));
        } else {
            localStorage.removeItem('vsnap-token');
            localStorage.removeItem('vsnap-user');
        }
    }

    setAuth(user: User, token: string): void {
        this.user.set(user);
        this.token.set(token);
        this.saveToStorage();
    }

    setToken(token: string): void {
        this.token.set(token);
        localStorage.setItem('vsnap-token', token);
    }

    logout(): void {
        this.user.set(null);
        this.token.set(null);
        localStorage.removeItem('vsnap-token');
        localStorage.removeItem('vsnap-user');
    }
}
