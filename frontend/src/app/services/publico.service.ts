import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { AlertaProximo, AnimalAdocao, Especie, PetPublico } from '../models/tipos';

@Injectable({ providedIn: 'root' })
export class PublicoService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/public';

  petDaColeira(token: string): Observable<PetPublico> {
    return this.http.get<PetPublico>(`${this.api}/coleiras/${encodeURIComponent(token)}`);
  }

  avisarEncontrado(
    token: string,
    dados: { lat?: number; lng?: number; mensagem?: string; contato?: string },
  ): Observable<{ id: string }> {
    return this.http.post<{ id: string }>(`${this.api}/coleiras/${encodeURIComponent(token)}/leituras`, dados);
  }

  alertasProximos(lat: number, lng: number, raioKm: number): Observable<AlertaProximo[]> {
    const params = new HttpParams().set('lat', lat.toFixed(3)).set('lng', lng.toFixed(3)).set('raioKm', String(raioKm));
    return this.http.get<AlertaProximo[]>(`${this.api}/alertas`, { params });
  }

  vitrine(especie: Especie | ''): Observable<AnimalAdocao[]> {
    const params = especie ? new HttpParams().set('especie', especie) : undefined;
    return this.http.get<AnimalAdocao[]>(`${this.api}/adocoes`, { params });
  }

  solicitarAdocao(petId: string, mensagem: string): Observable<unknown> {
    return this.http.post(`/api/adocoes/${encodeURIComponent(petId)}/solicitacoes`, { mensagem: mensagem || null });
  }
}
