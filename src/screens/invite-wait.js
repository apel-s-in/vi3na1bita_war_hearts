import { renderNetworkIndicator } from '../ui/network-indicator.js';
export const renderInviteWait = (root, state, actions) => {
  const invite=state.invite||{}, left=Math.max(0,Math.ceil(((invite.expiresAt||Date.now())-Date.now())/1000));
  const url=String(invite.url||'').trim(), nearbyCode=String(invite.nearbyCode||''), lanCode=String(invite.code||state.lanCode||'');
  const direct=!!invite.isDirectPush, connecting=['connecting','joining'].includes(state.network?.status), ready=!!state.network?.connected;
  const title=ready?'Соперник подключён':connecting?'Подключаем соперника':direct?'Приглашение отправлено':'Приглашение создано';
  const description=ready?'Связь установлена. Ожидаем подготовку рейтингового матча.':direct?`Приглашение доставлено игроку ${escapeHtml(state.network?.peerName||'сопернику')}. Ждём подключения.`:'Комната создана. Ожидаем подключения соперника.';
  const el=document.createElement('section');el.className='wh-card wh-invite-card';
  el.innerHTML=`<h2>${title}</h2><p class="wh-invite-description">${description}</p><div class="wh-card wh-invite-details"><p><b>Статус:</b> ${ready?'соперник подключён':connecting?'устанавливаем соединение':'ожидаем соперника'}</p>${invite.expiresAt?`<p><b>Приглашение действует:</b> ${left} сек.</p>`:''}${nearbyCode?`<p class="wh-invite-code"><b>Код для друга рядом</b><br><strong>${escapeHtml(nearbyCode)}</strong></p>`:''}${lanCode?`<p class="wh-invite-code"><b>Код комнаты Wi-Fi</b><br><strong>${escapeHtml(lanCode)}</strong></p>`:''}${url&&!direct?`<p class="wh-invite-url"><b>Ссылка:</b><br><span>${escapeHtml(url)}</span></p>`:''}${direct?'<p>Ссылка не нужна: приглашение доставлено через раздел «Друзья».</p>':''}</div>${state.network?.active?'<div data-network-status></div>':''}<div class="wh-actions">${url&&!direct?'<button class="wh-btn" type="button" data-act="share">Поделиться ссылкой</button><button class="wh-btn secondary" type="button" data-act="copy">Скопировать ссылку</button>':''}<button class="wh-btn secondary" type="button" data-act="menu">Отменить</button></div>`;
  const host=el.querySelector('[data-network-status]');if(host)host.replaceWith(renderNetworkIndicator(state,{fallbackText:description}));
  el.querySelector('[data-act="menu"]')?.addEventListener('click',actions.cancelInvite||actions.openMenu);
  el.querySelector('[data-act="copy"]')?.addEventListener('click',()=>navigator.clipboard?.writeText?.(url));
  el.querySelector('[data-act="share"]')?.addEventListener('click',()=>{if(navigator.share)navigator.share({title:'Война Сердец',text:'Присоединяйся к игре',url}).catch(()=>{});else navigator.clipboard?.writeText?.(url);});
  root.append(el);
};
const escapeHtml=value=>String(value||'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[ch]));
