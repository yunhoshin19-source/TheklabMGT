/* Party document previews: local browser IndexedDB only, no server uploads.
   NEVER place real documents, personal identifiers or sensitive files into this public demo. */
(function(){
 'use strict';
 const DB_NAME='theklab_party_preview_files_v1', STORE='files', LIMIT=5*1024*1024;
 let dbPromise=null;
 const types={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};
 function validate(file){
  if(!(file instanceof Blob))throw Error('미리보기 가능한 파일을 선택해주세요.');
  const name=String(file.name||''),ext=name.split('.').pop().toLowerCase();
  if(!types[ext])throw Error('PDF, PNG, JPG, WEBP 형식만 지원합니다.');
  if(file.size===0||file.size>LIMIT)throw Error('0바이트 또는 5MB 초과 파일은 사용할 수 없습니다.');
  if(file.type&&file.type!==types[ext])throw Error('파일 형식과 확장자가 일치하지 않습니다.');
  return {name,kind:types[ext]};
 }
 function database(){
  if(!('indexedDB' in window))return Promise.reject(Error('이 브라우저는 로컬 파일 미리보기를 지원하지 않습니다.'));
  if(dbPromise)return dbPromise;
  dbPromise=new Promise((resolve,reject)=>{
   const request=indexedDB.open(DB_NAME,1);
   request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(Error('브라우저 로컬 파일 저장소를 열지 못했습니다.'));
   request.onblocked=()=>reject(Error('다른 탭의 파일 미리보기를 닫은 뒤 다시 시도해주세요.'));
  }).catch(err=>{dbPromise=null;throw err});
  return dbPromise;
 }
 async function transaction(mode,operation){
  const db=await database();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,mode),result=operation(tx.objectStore(STORE));
   result.onsuccess=()=>resolve(result.result);
   result.onerror=()=>reject(Error('브라우저 파일 저장에 실패했습니다.'));
   tx.onabort=()=>reject(Error('브라우저 파일 저장이 중단되었습니다.'));
  });
 }
 async function put(partyId,file){
  const {kind}=validate(file);
  // Do not read the file as text/base64 or send it to any endpoint.
  await transaction('readwrite',store=>store.put({file,name:file.name,kind,updatedAt:Date.now()},partyId));
 }
 const get=partyId=>transaction('readonly',store=>store.get(partyId));
 const remove=partyId=>transaction('readwrite',store=>store.delete(partyId));
 function clear(){
  if(!('indexedDB' in window))return Promise.resolve();
  if(dbPromise)dbPromise.then(db=>db.close()).catch(()=>{});
  dbPromise=null;
  return new Promise((resolve,reject)=>{
   const req=indexedDB.deleteDatabase(DB_NAME);
   req.onsuccess=()=>resolve();req.onerror=()=>reject(Error('로컬 첨부파일 초기화 실패'));
   req.onblocked=()=>reject(Error('다른 프리뷰 탭을 닫은 뒤 초기화해주세요.'));
  });
 }
 window.PartyAttachments={validate,put,get,remove,clear};
})();
