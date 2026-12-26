const CACHE='gold-signal-v3';
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim())});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('push',event=>{
 let data={title:'Gold Signal',body:'به‌روزرسانی بازار طلا'};
 try{if(event.data)data={...data,...event.data.json()}}catch(e){if(event.data)data.body=event.data.text()}
 event.waitUntil(self.registration.showNotification(data.title,{body:data.body,icon:'./icon.svg',badge:'./icon.svg',data:{url:data.url||'./'},tag:data.tag||'gold-signal-push'}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();const target=event.notification.data&&event.notification.data.url||'./';
 event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
  for(const client of list){if('focus'in client)return client.focus()}
  if(clients.openWindow)return clients.openWindow(target);
 }));
});
