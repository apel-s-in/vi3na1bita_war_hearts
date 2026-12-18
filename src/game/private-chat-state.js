// Canonical, fail-closed normalization for optional embedded private chat.
// A failed chat RPC must never poison the game renderer or ranked state.
export const normalizePrivateChatMessages = value => {
  if (Array.isArray(value)) return value.filter(item => item && typeof item === 'object');
  if (value && typeof value === 'object' && Array.isArray(value.items)) {
    return value.items.filter(item => item && typeof item === 'object');
  }
  return null;
};

export const composeBattlePrivateChat = (privateMessages, chatCore, gameMessages) => {
  if (!chatCore) return null;
  const privateRows = normalizePrivateChatMessages(privateMessages) || [];
  const systemRows = (Array.isArray(gameMessages) ? gameMessages : [])
    .filter(message => message?.from === 'Система')
    .map(message => ({ ...message, from: 'Система', isSystem: true }));
  return [...privateRows, ...systemRows].sort((a, b) => {
    const at = Number(a.createdAt || a.at || a.updatedAt || 0);
    const bt = Number(b.createdAt || b.at || b.updatedAt || 0);
    return at - bt || String(a.msgId || '').localeCompare(String(b.msgId || ''));
  });
};
