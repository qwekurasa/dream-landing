(() => {
  const $ = (selector) => document.querySelector(selector);
  const dream = $('#dream');
  const status = $('#status');
  const gallery = $('#gallery');
  const detail = $('#detail');
  const connection = $('#connection');
  const connect = $('#connect');
  const generate = $('#generate');
  const detailGenerate = $('#detail-generate');
  const callback = new URL(location.href);
  callback.search = '';
  callback.hash = '';
  const namespace = 'dream-depth:' + new URL('.', location.href).pathname;
  const authStorage = namespace + ':auth';
  const tokenStorage = namespace + ':token';
  const authOrigin = 'https://enter.pollinations.ai';
  const imageModel = 'black-forest-labs/flux.1-schnell';
  const appKey = document.querySelector('meta[name="pollinations-app-key"]')?.content.trim();
  const formatDate = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric' });
  let token = sessionStorage.getItem(tokenStorage);
  let database, selected, detailUrl, galleryUrls = [], busy = false, composerRecord;

  function getDatabase() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const request = indexedDB.open(namespace, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('dreams', { keyPath: 'id' });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    return database;
  }

  async function storeRequest(mode, operation) {
    const db = await getDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('dreams', mode);
      const request = operation(transaction.objectStore('dreams'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }
  const put = (record) => storeRequest('readwrite', (store) => store.put(record));

  function validDream() {
    const text = dream.value.trim();
    if (!text) {
      status.textContent = 'Сначала напиши, что тебе приснилось.';
      dream.focus();
    }
    return text;
  }

  function makeRecord(text) {
    if (composerRecord?.text === text) return composerRecord;
    return { id: hex(16), date: Date.now(), text };
  }

  function clearComposer(text) {
    if (dream.value.trim() !== text) return;
    dream.value = '';
    composerRecord = undefined;
    updateCount();
  }

  function updateCount() {
    $('#count').textContent = dream.value.length + ' / ' + dream.maxLength;
  }

  function appendCard(record, rise) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'diary-card';
    card.style.setProperty('--rise', rise + 'px');
    if (record.image) {
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = URL.createObjectURL(record.image);
      galleryUrls.push(img.src);
      card.append(img);
    }
    const text = document.createElement('span');
    text.className = 'card-text';
    text.textContent = record.text;
    const date = document.createElement('span');
    date.className = 'card-date';
    date.textContent = formatDate.format(record.date);
    card.append(text, date);
    card.addEventListener('click', () => openDetail(record));
    gallery.append(card);
  }

  async function showDiary() {
    let records;
    try {
      records = await storeRequest('readonly', (store) => store.getAll());
    } catch {
      $('#empty').hidden = false;
      $('#empty').textContent = 'Не удалось открыть дневник в этом браузере.';
      return;
    }
    records.sort((a, b) => b.date - a.date);
    galleryUrls.forEach((url) => URL.revokeObjectURL(url));
    galleryUrls = [];
    gallery.replaceChildren();
    gallery.scrollLeft = 0;
    $('#empty').hidden = records.length > 0;
    $('#empty').textContent = 'Здесь появятся твои записи и изображения.';
    $('#gallery-count').textContent = records.length ? 'Записей: ' + records.length : '';
    if (!records.length) {
      for (let i = 0; i < 5; i++) {
        const blank = document.createElement('span');
        blank.className = 'diary-card gallery-blank';
        blank.style.setProperty('--rise', (2 - i) * 21 + 'px');
        blank.setAttribute('aria-hidden', 'true');
        gallery.append(blank);
      }
      return;
    }
    const step = records.length > 1 ? Math.min(21, 100 / (records.length - 1)) : 0;
    records.forEach((record, index) => appendCard(record, ((records.length - 1) / 2 - index) * step));
  }

  function updateRoute(focus = false) {
    const diaryOpen = location.hash === '#dreams';
    $('#writer').hidden = diaryOpen;
    $('#diary').hidden = !diaryOpen;
    $('#nav-label').textContent = diaryOpen ? 'Записать сон' : 'Мои сны';
    $('#nav').setAttribute('aria-controls', diaryOpen ? 'writer' : 'diary');
    if (diaryOpen) {
      showDiary();
      if (focus) $('#diary-title').focus();
    }
  }

  function openDetail(record, persisted = true) {
    if (detailUrl) URL.revokeObjectURL(detailUrl);
    selected = record;
    $('#detail-date').textContent = formatDate.format(record.date);
    $('#detail-title').textContent = record.image ? 'Образ сна' : 'Запись сна';
    $('#detail-text').textContent = record.text;
    const image = $('#detail-image');
    const download = $('#download');
    detailUrl = record.image ? URL.createObjectURL(record.image) : undefined;
    image.hidden = download.hidden = !detailUrl;
    if (detailUrl) {
      image.src = download.href = detailUrl;
      download.download = 'dream-' + record.id.slice(0, 8) + (record.image.type === 'image/png' ? '.png' : record.image.type === 'image/webp' ? '.webp' : '.jpg');
    } else {
      image.removeAttribute('src');
      download.removeAttribute('href');
    }
    detailGenerate.hidden = Boolean(detailUrl);
    $('#detail-status').textContent = persisted ? '' : 'Не удалось записать изображение в дневник. Его можно скачать.';
    if (!detail.open) detail.showModal();
  }

  function hex(bytes) {
    return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (n) => n.toString(16).padStart(2, '0')).join('');
  }

  function openConnection() {
    connect.hidden = Boolean(token);
    $('#disconnect').hidden = !token;
    $('#connection-title').textContent = token ? 'Pollinations подключён' : 'Подключить Pollinations';
    $('#connection-status').textContent = '';
    connection.showModal();
  }

  async function authorize() {
    if (!crypto.subtle || location.protocol === 'file:') {
      $('#connection-status').textContent = 'Для подключения открой сайт на GitHub Pages или через localhost.';
      return;
    }
    connect.disabled = true;
    try {
      const verifier = hex(32);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      const challenge = btoa(String.fromCharCode(...hash)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
      const state = hex(24);
      sessionStorage.setItem(authStorage, JSON.stringify({
        state, verifier, draft: dream.value, route: location.hash, recordId: detail.open ? selected?.id : null
      }));
      const query = new URLSearchParams({
        response_type: 'code', redirect_uri: callback, state, code_challenge: challenge,
        code_challenge_method: 'S256', models: imageModel, budget: '1', expiry: '7'
      });
      if (appKey) query.set('client_id', appKey);
      location.assign(authOrigin + '/authorize?' + query);
    } catch {
      $('#connection-status').textContent = 'Не удалось начать подключение. Попробуй ещё раз.';
    } finally {
      connect.disabled = false;
    }
  }

  async function receiveAuthorization() {
    const url = new URL(location.href);
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) return;
    const pending = JSON.parse(sessionStorage.getItem(authStorage) || 'null');
    if (!pending) return;
    sessionStorage.removeItem(authStorage);
    const stateMatches = url.searchParams.get('state') === pending.state;
    history.replaceState(null, '', location.pathname + pending.route);
    dream.value = pending.draft;
    updateCount();
    updateRoute();
    try {
      const code = url.searchParams.get('code');
      if (!stateMatches || !code) throw new Error('Authorization cancelled');
      const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: callback, code_verifier: pending.verifier });
      if (appKey) body.set('client_id', appKey);
      const response = await fetch(authOrigin + '/api/oauth/token', { method: 'POST', body, signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error('Authorization failed');
      const result = await response.json();
      if (typeof result.access_token !== 'string' || !result.access_token.startsWith('sk_')) throw new Error('Token missing');
      sessionStorage.setItem(tokenStorage, result.access_token);
      token = result.access_token;
      status.textContent = 'Pollinations подключён. Можно создать изображение.';
      if (pending.recordId && location.hash === '#dreams') {
        const record = await storeRequest('readonly', (store) => store.get(pending.recordId));
        if (record) openDetail(record);
      }
    } catch {
      openConnection();
      $('#connection-status').textContent = 'Подключение не завершилось. Можно повторить попытку.';
    }
  }

  async function requestImage(text) {
    const response = await fetch('https://gen.pollinations.ai/v1/images/generations', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: imageModel, size: '1024x1024', n: 1, response_format: 'b64_json',
        prompt: 'Create a dreamlike illustration of the specific scene in the following dream. Preserve its setting and subjects. Atmospheric light, cinematic composition, no lettering. Dream description:\n' + text
      }),
      signal: AbortSignal.timeout(120000)
    });
    if (response.status === 401) {
      token = null;
      sessionStorage.removeItem(tokenStorage);
      throw new Error('Подключение истекло. Подключи Pollinations заново.');
    }
    if (response.status === 402) throw new Error('Баланс Pollinations или лимит расходов исчерпан.');
    if (response.status === 403) throw new Error('Нет доступа к модели. Проверь разрешения в Pollinations.');
    if (response.status === 429) throw new Error('Сервис просит подождать. Повтори попытку чуть позже.');
    if (!response.ok) throw new Error('Pollinations не смог создать изображение. Попробуй ещё раз.');
    const result = await response.json();
    const encoded = result.data?.[0]?.b64_json;
    if (!encoded) throw new Error('Pollinations не вернул изображение. Попробуй ещё раз.');
    const bytes = typeof Uint8Array.fromBase64 === 'function'
      ? Uint8Array.fromBase64(encoded)
      : Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    let type = 'image/jpeg';
    if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78) type = 'image/png';
    if (bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66) type = 'image/webp';
    return new Blob([bytes], { type });
  }

  async function generateImage(record, fromDetail = false) {
    if (busy) return;
    if (!token) {
      openConnection();
      return;
    }
    busy = true;
    generate.disabled = detailGenerate.disabled = $('#save').disabled = true;
    const feedback = fromDetail ? $('#detail-status') : status;
    feedback.textContent = 'Создаём изображение…';
    try {
      await put(record);
      if (!fromDetail) composerRecord = record;
      const image = await requestImage(record.text);
      const completed = { ...record, image };
      let saved = true;
      try { await put(completed); } catch { saved = false; }
      if (saved && !fromDetail) clearComposer(record.text);
      status.textContent = saved ? 'Изображение сохранено в «Моих снах».' : 'Сон сохранён. Изображение можно скачать.';
      if (location.hash === '#dreams') showDiary();
      openDetail(completed, saved);
    } catch (error) {
      const networkError = ['TimeoutError', 'TypeError'].includes(error.name);
      feedback.textContent = networkError
        ? 'Сервис не ответил. Попробуй ещё раз.'
        : error.name === 'Error' ? error.message : 'Не удалось сохранить сон. Проверь доступ к хранилищу браузера.';
    } finally {
      busy = false;
      generate.disabled = detailGenerate.disabled = $('#save').disabled = false;
    }
  }

  dream.addEventListener('input', () => {
    updateCount();
    if (!busy) status.textContent = '';
  });
  $('#nav').addEventListener('click', () => {
    location.hash = location.hash === '#dreams' ? 'write' : 'dreams';
  });
  addEventListener('hashchange', () => updateRoute(true));
  $('#save').addEventListener('click', async () => {
    const text = validDream();
    if (!text || busy) return;
    const button = $('#save');
    button.disabled = generate.disabled = true;
    try {
      await put(makeRecord(text));
      clearComposer(text);
      status.textContent = 'Сон сохранён в «Моих снах».';
    } catch {
      status.textContent = 'Не удалось сохранить сон. Проверь доступ к хранилищу браузера.';
    } finally {
      button.disabled = generate.disabled = false;
    }
  });
  $('#composer').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = validDream();
    if (text) generateImage(makeRecord(text));
  });
  detailGenerate.addEventListener('click', () => generateImage(selected, true));
  connect.addEventListener('click', authorize);
  $('#service').addEventListener('click', openConnection);
  $('#disconnect').addEventListener('click', () => {
    token = null;
    sessionStorage.removeItem(tokenStorage);
    connection.close();
  });
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => button.closest('dialog').close());
  });
  detail.addEventListener('close', () => {
    if (detailUrl) URL.revokeObjectURL(detailUrl);
    detailUrl = undefined;
  });
  updateRoute();
  receiveAuthorization();
})();
