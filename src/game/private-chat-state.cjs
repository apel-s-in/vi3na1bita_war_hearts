'use strict';
const normalizePrivateChatMessages=value=>{if(Array.isArray(value))return value.filter(x=>x&&typeof x==='object');if(value&&typeof value==='object'&&Array.isArray(value.items))return value.items.filter(x=>x&&typeof x==='object');return null};
const composeBattlePrivateChat=(p,c,g)=>{if(!c)return null;return [...(normalizePrivateChatMessages(p)||[]),...(Array.isArray(g)?g:[]).filter(x=>x?.from==='Система').map(x=>({...x,from:'Система',isSystem:true}))]};module.exports={normalizePrivateChatMessages,composeBattlePrivateChat};
