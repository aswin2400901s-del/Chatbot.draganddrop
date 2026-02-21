import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import type { RAGDocument } from '../../models/types';

@Component({
    selector: 'app-rag-manager',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
    <div class="rag-page">
      <div class="page-header">
        <h1 class="page-title">Knowledge Base</h1>
        <p class="page-sub">Upload documents for AI-powered semantic search</p>
      </div>

      <div class="rag-grid">
        <!-- Upload Section -->
        <div class="rag-panel premium-card">
          <h3 class="panel-title">📤 Upload Document</h3>
          <div
            class="dropzone"
            [class.active]="dragOver()"
            (dragover)="onDragOver($event)"
            (dragleave)="dragOver.set(false)"
            (drop)="onDrop($event)"
            (click)="fileInput.click()">
            <div class="drop-icon">📄</div>
            <p class="drop-text">Drop PDF or TXT files here</p>
            <p class="drop-sub">or click to browse</p>
          </div>
          <input #fileInput type="file" accept=".pdf,.txt" (change)="onFileSelect($event)" hidden />

          @if (uploading()) {
            <div class="upload-progress">
              <div class="spinner-sm"></div>
              <span>Uploading & processing...</span>
            </div>
          }

          @if (uploadResult()) {
            <div class="upload-result">
              ✓ {{ uploadResult() }}
            </div>
          }
        </div>

        <!-- Query Section -->
        <div class="rag-panel premium-card">
          <h3 class="panel-title">🔍 Query Knowledge Base</h3>
          <div class="query-form">
            <input
              type="text"
              [(ngModel)]="queryText"
              placeholder="Ask a question..."
              class="query-input"
              (keydown.enter)="runQuery()" />
            <button class="query-btn" (click)="runQuery()" [disabled]="querying()">
              {{ querying() ? '...' : 'Search' }}
            </button>
          </div>
          @if (queryResult()) {
            <div class="query-result">
              <div class="result-label">Results</div>
              <p class="result-text">{{ queryResult() }}</p>
            </div>
          }
        </div>
      </div>

      <!-- Documents List -->
      <div class="docs-section">
        <h3 class="section-title">Uploaded Documents</h3>
        @if (loadingDocs()) {
          <div class="loading-text animate-pulse-soft">Loading documents...</div>
        }
        @if (!loadingDocs() && documents().length === 0) {
          <div class="empty-docs">No documents uploaded yet</div>
        }
        <div class="docs-list">
          @for (doc of documents(); track doc.id) {
            <div class="doc-row premium-card">
              <span class="doc-icon">📄</span>
              <div class="doc-info">
                <div class="doc-name">{{ doc.filename }}</div>
                <div class="doc-meta">{{ doc.chunk_count }} chunks · {{ doc.collection_name }} · {{ formatDate(doc.created_at) }}</div>
              </div>
              <button class="delete-btn" (click)="deleteDoc(doc)">✕</button>
            </div>
          }
        </div>
      </div>
    </div>
  `,
    styles: [`
    .rag-page { height: 100%; overflow-y: auto; padding: 32px; background: #080810; }
    .page-header { margin-bottom: 32px; }
    .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.5px; color: #f1f5f9; margin-bottom: 4px; }
    .page-sub { font-size: 14px; color: #64748b; }

    .rag-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 32px; }
    .rag-panel { padding: 24px; border-radius: 16px; }
    .panel-title { font-size: 15px; font-weight: 700; color: #f1f5f9; margin-bottom: 16px; }

    .dropzone {
      border: 2px dashed #1e1e35;
      border-radius: 14px;
      padding: 28px;
      text-align: center;
      cursor: pointer;
      transition: all 0.2s;
    }
    .dropzone:hover, .dropzone.active { border-color: #6366f155; background: rgba(99,102,241,0.05); }
    .drop-icon { font-size: 32px; margin-bottom: 8px; }
    .drop-text { font-size: 13px; color: #94a3b8; font-weight: 500; }
    .drop-sub { font-size: 11px; color: #475569; margin-top: 4px; }

    .upload-progress {
      display: flex; align-items: center; gap: 10px;
      margin-top: 12px; padding: 10px 14px;
      background: rgba(99,102,241,0.1); border-radius: 10px;
      color: #818cf8; font-size: 13px;
    }
    .spinner-sm {
      width: 14px; height: 14px;
      border: 2px solid rgba(99,102,241,0.3);
      border-top-color: #6366f1;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .upload-result {
      margin-top: 12px; padding: 10px 14px;
      background: rgba(16,185,129,0.1); border-radius: 10px;
      color: #10b981; font-size: 13px;
    }

    .query-form { display: flex; gap: 8px; margin-bottom: 16px; }
    .query-input {
      flex: 1;
      padding: 12px 14px;
      background: #0e0e1a;
      border: 1px solid #1e1e35;
      border-radius: 12px;
      color: #e2e8f0;
      font-family: 'Outfit', sans-serif;
      font-size: 13px; outline: none;
    }
    .query-input:focus { border-color: #6366f1; }
    .query-input::placeholder { color: #475569; }
    .query-btn {
      padding: 12px 20px;
      background: #6366f1; border: none; border-radius: 12px;
      color: white; font-family: 'Outfit', sans-serif;
      font-weight: 700; font-size: 13px; cursor: pointer;
      transition: background 0.2s;
    }
    .query-btn:hover { background: #4f46e5; }
    .query-btn:disabled { opacity: 0.6; cursor: not-allowed; }

    .query-result {
      background: #0e0e1a; border: 1px solid #1e1e35;
      border-radius: 12px; padding: 14px;
    }
    .result-label { font-size: 11px; font-weight: 700; color: #6366f1; margin-bottom: 8px; font-family: 'JetBrains Mono', monospace; }
    .result-text { font-size: 13px; color: #94a3b8; line-height: 1.6; white-space: pre-wrap; }

    .docs-section { margin-bottom: 32px; }
    .section-title { font-size: 16px; font-weight: 700; color: #f1f5f9; margin-bottom: 16px; }
    .loading-text { color: #64748b; font-size: 14px; padding: 20px 0; }
    .empty-docs { color: #475569; font-size: 14px; padding: 20px 0; text-align: center; }

    .docs-list { display: flex; flex-direction: column; gap: 8px; }
    .doc-row {
      display: flex; align-items: center; gap: 14px;
      padding: 14px 18px; border-radius: 12px;
    }
    .doc-icon { font-size: 20px; }
    .doc-info { flex: 1; }
    .doc-name { font-size: 14px; font-weight: 600; color: #e2e8f0; }
    .doc-meta { font-size: 11px; color: #64748b; font-family: 'JetBrains Mono', monospace; margin-top: 2px; }
    .delete-btn {
      padding: 6px 10px;
      background: none; border: 1px solid #1e1e35; border-radius: 8px;
      color: #64748b; cursor: pointer; font-size: 12px; transition: all 0.2s;
    }
    .delete-btn:hover { border-color: #ef444455; color: #ef4444; }

    @media (max-width: 768px) {
      .rag-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class RagManagerComponent implements OnInit {
    private api = inject(ApiService);

    documents = signal<RAGDocument[]>([]);
    loadingDocs = signal(true);
    uploading = signal(false);
    uploadResult = signal('');
    querying = signal(false);
    queryResult = signal('');
    queryText = '';
    dragOver = signal(false);

    ngOnInit(): void { this.loadDocs(); }

    loadDocs(): void {
        this.loadingDocs.set(true);
        this.api.listRagDocuments().subscribe({
            next: (d: RAGDocument[]) => { this.documents.set(d); this.loadingDocs.set(false); },
            error: () => this.loadingDocs.set(false),
        });
    }

    onDragOver(e: DragEvent): void {
        e.preventDefault();
        e.stopPropagation();
        this.dragOver.set(true);
    }

    onDrop(e: DragEvent): void {
        e.preventDefault();
        this.dragOver.set(false);
        const file = e.dataTransfer?.files?.[0];
        if (file) this.uploadFile(file);
    }

    onFileSelect(e: Event): void {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) this.uploadFile(file);
    }

    uploadFile(file: File): void {
        this.uploading.set(true);
        this.uploadResult.set('');
        this.api.uploadRagDocument(file).subscribe({
            next: (r: any) => {
                this.uploadResult.set(`${r.filename} — ${r.chunks} chunks indexed`);
                this.uploading.set(false);
                this.loadDocs();
            },
            error: () => {
                this.uploadResult.set('Upload failed');
                this.uploading.set(false);
            },
        });
    }

    runQuery(): void {
        if (!this.queryText.trim()) return;
        this.querying.set(true);
        this.api.queryRag(this.queryText.trim()).subscribe({
            next: (r: any) => {
                this.queryResult.set(r.result || 'No results found');
                this.querying.set(false);
            },
            error: () => { this.queryResult.set('Query failed'); this.querying.set(false); },
        });
    }

    deleteDoc(doc: RAGDocument): void {
        if (confirm(`Delete "${doc.filename}"?`)) {
            this.api.deleteRagDocument(doc.id).subscribe({ next: () => this.loadDocs() });
        }
    }

    formatDate(date: string): string {
        return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
}
