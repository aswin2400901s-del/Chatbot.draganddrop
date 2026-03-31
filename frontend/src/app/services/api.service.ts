import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { AuthService } from './auth.service';
import { Observable } from 'rxjs';

/* ─── Auth Interceptor ─── */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
    const token = localStorage.getItem('vsnap-token');
    if (token) {
        req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
    }
    return next(req);
};

/* ─── API Service ─── */
@Injectable({ providedIn: 'root' })
export class ApiService {
    private http = inject(HttpClient);

    /* Auth */
    login(email: string, password: string): Observable<any> {
        return this.http.post('/api/auth/login', { email, password });
    }

    me(token?: string): Observable<any> {
        const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
        return this.http.get('/api/auth/me', { headers });
    }

    register(email: string, password: string, full_name?: string): Observable<any> {
        return this.http.post('/api/auth/register', { email, password, full_name });
    }

    /* Flows */
    listFlows(): Observable<any> {
        return this.http.get('/api/flows');
    }

    getFlow(id: string): Observable<any> {
        return this.http.get(`/api/flows/${id}`);
    }

    createFlow(data: object): Observable<any> {
        return this.http.post('/api/flows', data);
    }

    updateFlow(id: string, data: object): Observable<any> {
        return this.http.put(`/api/flows/${id}`, data);
    }

    deleteFlow(id: string): Observable<any> {
        return this.http.delete(`/api/flows/${id}`);
    }

    publishFlow(id: string): Observable<any> {
        return this.http.post(`/api/flows/${id}/publish`, {});
    }

    duplicateFlow(id: string): Observable<any> {
        return this.http.post(`/api/flows/${id}/duplicate`, {});
    }

    listTemplates(): Observable<any> {
        return this.http.get('/api/flows/templates');
    }

    listConversations(): Observable<any> {
        return this.http.get('/api/analytics/conversations');
    }

    /* Execute */
    executeFlow(flowId: string, sessionId: string, userMessage: string, variables = {}): Observable<any> {
        return this.http.post(`/api/execute/${flowId}`, {
            session_id: sessionId,
            user_message: userMessage,
            variables,
        });
    }

    executePublicFlow(publishToken: string, sessionId: string, userMessage: string, variables = {}): Observable<any> {
        return this.http.post(`/api/execute/public/${publishToken}`, {
            session_id: sessionId,
            user_message: userMessage,
            variables,
        });
    }

    /* Analytics */
    getAnalyticsSummary(): Observable<any> {
        return this.http.get('/api/analytics/summary');
    }
}
