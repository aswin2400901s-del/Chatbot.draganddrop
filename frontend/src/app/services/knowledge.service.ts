import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface KnowledgeItem {
    id: string;
    filename: string;
    file_type: string;
    created_at: string;
}

@Injectable({
    providedIn: 'root'
})
export class KnowledgeService {
    private http = inject(HttpClient);
    private baseUrl = '/api/knowledge';

    getKnowledgeItems(): Observable<KnowledgeItem[]> {
        return this.http.get<KnowledgeItem[]>(this.baseUrl);
    }

    uploadFile(file: File): Observable<any> {
        const formData = new FormData();
        formData.append('file', file);
        return this.http.post(`${this.baseUrl}/upload`, formData);
    }

    deleteItem(id: string): Observable<any> {
        return this.http.delete(`${this.baseUrl}/${id}`);
    }
}
