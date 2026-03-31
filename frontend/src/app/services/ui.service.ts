import { Injectable, signal, effect } from '@angular/core';
import type { ViewType } from '../models/types';

@Injectable({ providedIn: 'root' })
export class UiService {
    activeView = signal<ViewType>('dashboard');
    sidebarOpen = signal(true);
    theme = signal<'light' | 'dark'>('light');
    fullscreen = signal(false);

    toggleFullscreen(): void {
        const doc = document as any;
        const el = document.documentElement as any;

        if (!this.fullscreen()) {
            if (el.requestFullscreen) el.requestFullscreen();
            else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
            else if (el.msRequestFullscreen) el.msRequestFullscreen();
            this.fullscreen.set(true);
        } else {
            if (doc.exitFullscreen) doc.exitFullscreen();
            else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
            else if (doc.msExitFullscreen) doc.msExitFullscreen();
            this.fullscreen.set(false);
        }
    }

    constructor() {
        this.loadFromStorage();
        this.setupFullscreenListener();
    }

    private setupFullscreenListener(): void {
        document.addEventListener('fullscreenchange', () => {
            this.fullscreen.set(!!document.fullscreenElement);
        });
        document.addEventListener('webkitfullscreenchange', () => {
            this.fullscreen.set(!!(document as any).webkitFullscreenElement);
        });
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

    private autoCollapseEffect = effect(() => {
        const view = this.activeView();
        // Auto-collapse sidebar when in the editor
        if (view === 'editor') {
            this.sidebarOpen.set(false);
        } else {
            this.sidebarOpen.set(true);
        }
    });

    setActiveView(view: ViewType): void {
        this.activeView.set(view);
        this.save();
    }

    setSidebarOpen(open: boolean): void {
        this.sidebarOpen.set(open);
        this.save();
    }

    private themeEffect = effect(() => {
        const t = this.theme();
        document.documentElement.classList.toggle('dark', t === 'dark');
    });

    toggleTheme(): void {
        const next = this.theme() === 'light' ? 'dark' : 'light';
        this.theme.set(next);
        this.save();
    }
}
