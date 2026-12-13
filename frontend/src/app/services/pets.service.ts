import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { AlertaAtivo, Leitura, Pet, PetPayload, Solicitacao } from '../models/tipos';

@Injectable({ providedIn: 'root' })
export class PetsService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/pets';

  listar(): Observable<Pet[]> {
    return this.http.get<Pet[]>(this.api);
  }

  detalhar(id: string): Observable<Pet> {
    return this.http.get<Pet>(`${this.api}/${encodeURIComponent(id)}`);
  }

  cadastrar(dados: PetPayload, foto: File | null): Observable<Pet> {
    const form = new FormData();
    form.append('nome', dados.nome);
    form.append('especie', dados.especie);
    if (dados.porte) form.append('porte', dados.porte);
    if (dados.descricao) form.append('descricao', dados.descricao);
    form.append('disponivelAdocao', String(dados.disponivelAdocao));
    if (foto) form.append('foto', foto);
    return this.http.post<Pet>(this.api, form);
  }

  atualizar(id: string, dados: PetPayload): Observable<Pet> {
    return this.http.put<Pet>(`${this.api}/${encodeURIComponent(id)}`, {
      nome: dados.nome,
      especie: dados.especie,
      porte: dados.porte || null,
      descricao: dados.descricao || null,
      disponivelAdocao: dados.disponivelAdocao,
    });
  }

  remover(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/${encodeURIComponent(id)}`);
  }

  gerarColeira(id: string): Observable<{ token: string; url: string }> {
    return this.http.post<{ token: string; url: string }>(`${this.api}/${encodeURIComponent(id)}/coleiras`, null);
  }

  qrPng(id: string): Observable<Blob> {
    return this.http.get(`${this.api}/${encodeURIComponent(id)}/coleira/qr.png`, { responseType: 'blob' });
  }

  leituras(id: string): Observable<Leitura[]> {
    return this.http.get<Leitura[]>(`${this.api}/${encodeURIComponent(id)}/leituras`);
  }

  solicitacoes(id: string): Observable<Solicitacao[]> {
    return this.http.get<Solicitacao[]>(`${this.api}/${encodeURIComponent(id)}/solicitacoes`);
  }

  marcarPerdido(id: string, dados: { descricao: string | null; lat: number; lng: number }): Observable<AlertaAtivo> {
    return this.http.post<AlertaAtivo>(`${this.api}/${encodeURIComponent(id)}/alertas`, dados);
  }

  encerrarAlerta(alertaId: string): Observable<unknown> {
    return this.http.patch(`/api/alertas/${encodeURIComponent(alertaId)}`, { status: 'encontrado' });
  }
}
