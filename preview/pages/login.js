const K=window.KLAB;
function enter(){K.login();location.href='./dashboard.html'}
document.getElementById('loginForm').onsubmit=e=>{e.preventDefault();enter()};
document.getElementById('enter').onclick=enter;
document.getElementById('reset').onclick=async()=>{
 if(!confirm('샘플 데이터와 이 브라우저에 저장된 데모 첨부파일을 모두 초기화할까요?'))return;
 try{
  await window.PartyAttachments.clear();
  K.reset();
  document.getElementById('message').textContent='샘플 거래처와 로컬 첨부파일을 초기화했습니다.';
 }catch(error){document.getElementById('message').textContent='첨부파일 삭제 실패: '+error.message+' · 다른 프리뷰 탭을 닫고 다시 시도해주세요.'}
};
