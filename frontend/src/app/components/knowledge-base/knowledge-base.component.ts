import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { KnowledgeService, KnowledgeItem } from '../../services/knowledge.service';
import { finalize } from 'rxjs';

@Component({
    selector: 'app-knowledge-base',
    standalone: true,
    imports: [CommonModule],
    template: `
    <div class="kb-container">
      <div class="kb-header">
        <div class="header-content">
          <h1>Knowledge Base (RAG)</h1>
          <p>Upload documents to guide your AI agents with specific information.</p>
        </div>
        <div class="header-actions">
          <input type="file" id="fileUpload" (change)="onFileSelected($event)" accept=".txt,.pdf,text/plain,application/pdf" hidden #fileInput>
          <button class="upload-btn" (click)="fileInput.click()" [disabled]="uploading()">
            {{ uploading() ? 'Uploading...' : '↑ Upload Document' }}
          </button>
        </div>
      </div>

      <div class="kb-stats" *ngIf="items().length > 0">
        <div class="stat-card">
          <span class="stat-value">{{ items().length }}</span>
          <span class="stat-label">Documents</span>
        </div>
      </div>

      <div class="kb-content">
        @if (loading()) {
          <div class="loading-state">
            <div class="spinner"></div>
            <p>Loading documents...</p>
          </div>
        } @else if (items().length === 0) {
          <div class="empty-state">
            <div class="empty-icon">📂</div>
            <h3>No documents yet</h3>
            <p>Upload your first document to get started with RAG.</p>
            <button class="primary-btn" (click)="fileInput.click()">Upload Now</button>
          </div>
        } @else {
          <div class="items-grid">
            <div class="item-card" *ngFor="let item of items()">
              <div class="item-icon">{{ getFileIcon(item.file_type) }}</div>
              <div class="item-info">
                <div class="item-name">{{ item.filename }}</div>
                <div class="item-meta">
                  {{ item.file_type }} • {{ item.created_at | date:'mediumDate' }}
                </div>
              </div>
              <div class="item-actions">
                <button class="delete-btn" (click)="deleteItem(item.id)" title="Delete">
                  🗑
                </button>
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
    styles: [`
    .kb-container {
      padding: 32px;
      max-width: 1200px;
      margin: 0 auto;
      animation: fadeIn 0.4s ease-out;
    }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }

    .kb-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 32px;
    }
    h1 { font-family: 'Outfit', sans-serif; font-size: 28px; font-weight: 700; color: var(--foreground); margin-bottom: 4px; }
    p { color: var(--muted); font-size: 14px; }

    .upload-btn {
      background: var(--accent);
      color: white;
      border: none;
      padding: 12px 24px;
      border-radius: 12px;
      font-weight: 600;
      font-family: 'Outfit', sans-serif;
      cursor: pointer;
      transition: all 0.2s;
      box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
    }
    .upload-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(99, 102, 241, 0.4); }
    .upload-btn:disabled { opacity: 0.6; cursor: not-allowed; }

    .kb-stats {
      display: flex;
      gap: 16px;
      margin-bottom: 32px;
    }
    .stat-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      padding: 16px 24px;
      border-radius: 16px;
      display: flex;
      flex-direction: column;
    }
    .stat-value { font-size: 24px; font-weight: 700; color: var(--accent); }
    .stat-label { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.5px; }

    .items-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 16px;
    }
    .item-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      padding: 16px;
      border-radius: 16px;
      display: flex;
      align-items: center;
      gap: 16px;
      transition: all 0.2s;
    }
    .item-card:hover { border-color: var(--accent); transform: scale(1.02); }
    .item-icon { font-size: 24px; width: 48px; height: 48px; background: rgba(255,255,255,0.05); border-radius: 12px; display: flex; align-items: center; justify-content: center; }
    .item-info { flex: 1; overflow: hidden; }
    .item-name { font-weight: 600; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--foreground); }
    .item-meta { font-size: 11px; color: var(--muted); margin-top: 2px; }

    .delete-btn {
      background: none;
      border: none;
      color: var(--muted);
      cursor: pointer;
      font-size: 18px;
      padding: 8px;
      border-radius: 8px;
      transition: all 0.2s;
    }
    .delete-btn:hover { background: rgba(239, 68, 68, 0.1); color: #ef4444; }

    .empty-state {
      text-align: center;
      padding: 64px;
      background: var(--card-bg);
      border: 1px dashed var(--card-border);
      border-radius: 24px;
    }
    .empty-icon { font-size: 48px; margin-bottom: 16px; }
    .empty-state h3 { margin-bottom: 8px; color: var(--foreground); }
    .primary-btn {
      margin-top: 16px;
      background: var(--accent);
      color: white;
      border: none;
      padding: 10px 20px;
      border-radius: 10px;
      cursor: pointer;
    }

    .loading-state { text-align: center; padding: 48px; }
    .spinner { border: 3px solid rgba(255,255,255,0.1); border-top: 3px solid var(--accent); border-radius: 50%; width: 32px; height: 32px; animation: spin 1s linear infinite; margin: 0 auto 16px; }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
  `]
})
export class KnowledgeBaseComponent implements OnInit {
    private kbService = inject(KnowledgeService);

    items = signal<KnowledgeItem[]>([]);
    loading = signal(true);
    uploading = signal(false);

    ngOnInit() {
        this.loadItems();
    }

    loadItems() {
        this.loading.set(true);
        this.kbService.getKnowledgeItems().pipe(
            finalize(() => this.loading.set(false))
        ).subscribe(items => this.items.set(items));
    }

    onFileSelected(event: any) {
        const file = event.target.files[0];
        if (!file) return;

        this.uploading.set(true);
        this.kbService.uploadFile(file).pipe(
            finalize(() => this.uploading.set(false))
        ).subscribe({
            next: () => {
                this.loadItems();
                event.target.value = '';
            },
            error: (err) => alert('Upload failed: ' + (err.error?.detail || 'Unknown error'))
        });
    }

    deleteItem(id: string) {
        if (!confirm('Are you sure you want to delete this document?')) return;

        this.kbService.deleteItem(id).subscribe(() => {
            this.items.set(this.items().filter(i => i.id !== id));
        });
    }

    getFileIcon(type: string): string {
        if (type.includes('pdf')) return '📕';
        if (type.includes('text') || type.includes('plain')) return '📄';
        return '📁';
    }
}
