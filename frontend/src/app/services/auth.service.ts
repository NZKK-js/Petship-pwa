import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';

import { TipoUsuario, Usuario } from '../models/tipos';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly api = '/api/auth';

  readonly usuario = signal<Usuario | null>(null);
  readonly carregado = signal(false);
  readonly logado = computed(() => this.usuario() !== null);

  carregar(): Observable<Usuario | null> {
    if (this.carregado()) return of(this.usuario());
    return this.http.get<Usuario>(`${this.api}/me`).pipe(
      catchError((erro: HttpErrorResponse) => (erro.status === 401 ? of(null) : of(null))),
      tap((usuario) => {
        this.usuario.set(usuario);
        this.carregado.set(true);
      }),
    );
  }

  entrar(email: string, senha: string): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.api}/login`, { email, senha }).pipe(tap((u) => this.definir(u)));
  }

  registrar(dados: { nome: string; email: string; senha: string; tipo: TipoUsuario }): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.api}/registro`, dados).pipe(tap((u) => this.definir(u)));
  }

  sair(): Observable<void> {
    return this.http.post<void>(`${this.api}/logout`, null).pipe(
      catchError(() => of(undefined)),
      map(() => undefined),
      tap(() => this.definir(null)),
    );
  }

  sessaoExpirou(): void {
    this.definir(null);
  }

  private definir(usuario: Usuario | null): void {
    this.usuario.set(usuario);
    this.carregado.set(true);
  }
}
