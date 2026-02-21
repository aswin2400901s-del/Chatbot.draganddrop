import { Injectable, signal } from '@angular/core';
import type { ViewType } from '../models/types';

@Injectable({ providedIn: 'root' })
export class UiService {
    activeView = signal<ViewType>('dashboard');
    sidebarOpen = signal(true);
    theme = signal<'light' | 'dark'>('dark');

    constructor() {
        this.loadFromStorage();
    }

    private loadFromStorage(): void {
        try {
            const saved = localStorage.getItem('vsnap-ui');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.activeView) this.activeView.set(parsed.activeView);
                if (parsed.sidebarOpen !== undefined) this.sidebarOpen.set(parsed.sidebarOpen);
                if (parsed.theme) this.theme.set(parsed.theme);
            }
        } catch { /* ignore */ }
    }

    private save(): void {
        localStorage.setItem('vsnap-ui', JSON.stringify({
            activeView: this.activeView(),
            sidebarOpen: this.sidebarOpen(),
            theme: this.theme(),
        }));
    }

    setActiveView(view: ViewType): void {
        this.activeView.set(view);
        this.save();
    }

    setSidebarOpen(open: boolean): void {
        this.sidebarOpen.set(open);
        this.save();
    }

    toggleTheme(): void {
        const next = this.theme() === 'light' ? 'dark' : 'light';
        this.theme.set(next);
        document.documentElement.classList.toggle('dark', next === 'dark');
        this.save();
    }
}
