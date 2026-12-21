// Черновик и фокус поля ввода живут вне DOM: во время боя render() пересоздаёт
// экран (ход соперника, эффекты выстрела, watchdog), и без этого набранный текст сбрасывался.
let chatDraft = '';
let chatInputFocused = false;
if (typeof document !== 'undefined') {
  document.addEventListener('focusin', event => { if (event.target?.matches?.('.wh-chat-form input')) chatInputFocused = true; });
  document.addEventListener('focusout', event => { if (event.target?.matches?.('.wh-chat-form input')) chatInputFocused = false; });
}
export const renderChat = (messages, onSend) => {
  const wrap = document.createElement('div');
  wrap.className = 'wh-chat';

  const log = document.createElement('div');
  log.className = 'wh-chat-log';
  log.innerHTML = (messages || []).map(msg => {
    if (msg.isSystem) return `<div class="wh-chat-line is-system"><span class="wh-chat-time">${formatTime(msg.at || msg.createdAt || msg.updatedAt)}</span><span>${escapeHtml(msg.text)}</span></div>`;
    const isSystem = String(msg.from || '').toLowerCase() === 'система';
    return `
      <div class="wh-chat-line ${isSystem ? 'is-system' : ''}">
        <span class="wh-chat-time">${formatTime(msg.at)}</span>
        <b>${escapeHtml(msg.from)}:</b>
        <span>${escapeHtml(msg.text)}</span>
      </div>
    `;
  }).join('');

  const form = document.createElement('form');
  form.className = 'wh-chat-form';
  form.innerHTML = `
    <input type="text" maxlength="300" placeholder="Сообщение..." aria-label="Сообщение">
    <button class="wh-btn" type="submit">▶</button>
  `;
  const input = form.querySelector('input');
  if (input) {
    input.value = chatDraft;
    input.addEventListener('input', () => { chatDraft = input.value; });
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input?.value || '';
    chatDraft = '';
    onSend(text);
    if (input) input.value = '';
  });

  wrap.append(log, form);

  requestAnimationFrame(() => {
    log.scrollTop = log.scrollHeight;
    if (chatInputFocused && input?.isConnected) {
      try {
        input.focus({ preventScroll: true });
        input.setSelectionRange(input.value.length, input.value.length);
      } catch {}
    }
  });

  return wrap;
};

const formatTime = value => {
  const date = value ? new Date(value) : new Date();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

const escapeHtml = value => String(value || '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;'
})[ch]);
