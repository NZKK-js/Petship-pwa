import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../services/auth.service';
import { mensagemDeErro } from '../../services/mensagem-erro';

@Component({
  selector: 'app-entrar',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './entrar.component.html',
})
export class EntrarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly voltar = input<string>();

  readonly enviando = signal(false);
  readonly erro = signal('');

  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    senha: ['', [Validators.required, Validators.maxLength(128)]],
  });

  entrar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set('');
    const { email, senha } = this.form.getRawValue();
    this.auth.entrar(email, senha).subscribe({
      next: () => this.router.navigateByUrl(destinoSeguro(this.voltar())),
      error: (e) => {
        this.erro.set(mensagemDeErro(e));
        this.enviando.set(false);
      },
    });
  }
}

export function destinoSeguro(voltar: string | undefined): string {
  return voltar && /^\/(?![/\\])/u.test(voltar) ? voltar : '/meus-pets';
}
