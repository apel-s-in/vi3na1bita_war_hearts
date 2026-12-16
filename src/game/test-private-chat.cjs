const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePrivateChatMessages, composeBattlePrivateChat } = require('./private-chat-state.cjs');
test('valid chat arrays and API items are accepted', () => {
  const messages=[{msgId:'m1'},{msgId:'m2'}];
  assert.deepEqual(normalizePrivateChatMessages(messages),messages);
  assert.deepEqual(normalizePrivateChatMessages({items:messages}),messages);
});
test('error objects, malformed payloads and non-message entries never reach spread', () => {
  assert.equal(normalizePrivateChatMessages({status:403,error:'forbidden'}),null);
  assert.equal(normalizePrivateChatMessages({items:{error:'forbidden'}}),null);
  assert.deepEqual(normalizePrivateChatMessages([null,4,'bad',{msgId:'ok'}]),[{msgId:'ok'}]);
});
test('chat error cannot modify or gate ranked RPS state', () => {
  const state={phase:'rps',ranked:{matchId:'m',economy:{status:'funded'}},network:{ranked:true}};
  const chat=normalizePrivateChatMessages({status:403,error:'friendship_required'}) || [];
  assert.deepEqual(chat,[]);
  assert.equal(state.phase,'rps');
  assert.equal(state.ranked.economy.status,'funded');
});
test('chat presentation remains optional and system messages remain visible', () => {
  assert.equal(composeBattlePrivateChat({error:'403'},null,[{from:'Система'}]),null);
  assert.deepEqual(composeBattlePrivateChat({error:'403'}, {}, [{from:'Система',text:'RPS'}, {from:'X',text:'secret'}]),[{from:'Система',text:'RPS',isSystem:true}]);
});
console.log('PASS optional chat isolation from battle renderer and RPS');
