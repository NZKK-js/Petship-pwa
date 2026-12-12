import * as webpush from 'web-push';

export function notificadorWebPush({ inscricoes, chavePublica, chavePrivada, assunto }) {
  if (!chavePublica || !chavePrivada) {
    return { notificar: async () => {} };
  }
  webpush.setVapidDetails(assunto, chavePublica, chavePrivada);

  return {
    async notificar(usuarioId, { titulo, corpo, url }) {
      const payload = JSON.stringify({
        notification: {
          title: titulo,
          body: corpo,
          icon: '/icons/icon-192x192.png',
          badge: '/icons/icon-96x96.png',
          data: { onActionClick: { default: { operation: 'navigateLastFocusedOrOpen', url } } },
        },
      });
      const destinos = await inscricoes.listarDoUsuario(usuarioId);
      await Promise.all(
        destinos.map(async ({ endpoint, p256dh, auth }) => {
          try {
            await webpush.sendNotification({ endpoint, keys: { p256dh, auth } }, payload, { TTL: 3600, timeout: 5000 });
          } catch (erro) {
            if (erro.statusCode === 404 || erro.statusCode === 410) await inscricoes.removerPorEndpoint(endpoint);
            else throw erro;
          }
        }),
      );
    },
  };
}

export function gerarChavesVapid() {
  return webpush.generateVAPIDKeys();
}
