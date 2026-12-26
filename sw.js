// VetFlowCare — Service Worker v10.02
// Estratégia: Network-First (busca atualização na rede; cache só responde offline)
// B&G Systems | Todos os direitos reservados | marca de autoria vfc-sig-7Qx9mK2-bg26

const CACHE = 'vetflowcare-v10.38';

// 9.74: cadastro em tela única, sem fotos de animais — register-data-art.png e
// register-security-art.png não são mais usados nessa tela e saíram do pré-cache.
// ui-updates.css / ui-updates.js / access-reference.css saíram do pré-cache também:
// desde a 9.74 eles só existem embutidos (inline) dentro do próprio index.html
// (marcadores data-bundled) e nunca são buscados como arquivos separados pelo app.
// Mantê-los aqui faria o cache.addAll() abaixo falhar inteiro (404) em qualquer
// pacote que não inclua esses 3 arquivos soltos — o que quebraria a instalação
// do Service Worker (e o modo offline) silenciosamente para todo usuário.
const CORE_FILES = [
  './index.html',
  './manifest.json',
  './logo.jpg',
  './access-art.jpg',
  './vfc-mark.webp',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

// ── Instalação: pré-cacheia os arquivos essenciais ──
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(CORE_FILES))
  );
  self.skipWaiting();
});

// ── Ativação: apaga caches de versões antigas ──
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE && k !== 'vfc-cofre')   // v10.37: 'vfc-cofre' é a terceira cópia dos dados do usuário
          .map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: Network-First ──
self.addEventListener('fetch', e => {
  // Ignora requisições não-GET e externas (GoatCounter, ViaCEP, etc.)
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  // Avisos sempre vêm da rede: nunca exibir campanha antiga do cache.
  if (url.pathname.endsWith('/avisos.json')) return;

  e.respondWith(
    fetch(e.request, {cache: 'no-cache'})
      .then(async resp => {
        // v10.37: site fora do ar ou no meio de uma publicação (404/503): abre a versão guardada
        if (resp && resp.status >= 400 && e.request.mode === 'navigate') { const g = (await caches.match(e.request)) || (await caches.match('./index.html')); if (g) return g; }
        // Atualiza o cache com a resposta mais nova
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return resp;
      })
      .catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' ? await caches.match('./index.html') : new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>VetFlowCare</title><body style="font-family:sans-serif;text-align:center;padding:48px 24px;background:#1e3a5f;color:#fff"><h2>VetFlowCare</h2><p>Sem conexão e o app ainda não foi salvo neste aparelho.</p><p>Conecte-se à internet uma vez para liberar o uso offline.</p>', {headers:{'Content-Type':'text/html; charset=utf-8'}}))) // offline: serve do cache ou tela própria
  );
});
