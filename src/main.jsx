import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

function showFatalError(title, detail) {
  const root = document.getElementById('root');
  if (!root) return;
  const safeDetail = String(detail || '원인을 확인할 수 없는 오류입니다.');
  root.innerHTML = '';
  const panel = document.createElement('main');
  panel.style.cssText = 'min-height:100vh;box-sizing:border-box;padding:28px 20px;background:#f3f5f8;color:#263548;font-family:system-ui,sans-serif;';
  const card = document.createElement('section');
  card.style.cssText = 'max-width:720px;margin:8vh auto;background:white;border:1px solid #dce2e9;border-radius:12px;padding:24px;box-shadow:0 8px 30px #26354812;';
  const heading = document.createElement('h1');
  heading.textContent = title;
  heading.style.cssText = 'font-size:20px;margin:0 0 12px;';
  const message = document.createElement('p');
  message.textContent = safeDetail;
  message.style.cssText = 'font-size:14px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;color:#9b2c2c;';
  const note = document.createElement('p');
  note.textContent = '이 화면을 캡처해서 개발 지원 대화에 보내주세요. 비밀번호나 API 키는 표시하지 마세요.';
  note.style.cssText = 'font-size:12px;color:#667085;margin-top:20px;';
  card.append(heading, message, note);
  panel.append(card);
  root.append(panel);
}

class AppErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('룽탘 아카이브 화면 오류:', error, info); }
  render() {
    if (this.state.error) {
      return <div style={{minHeight:'100vh',padding:24,boxSizing:'border-box',background:'#f3f5f8',fontFamily:'system-ui,sans-serif'}}>
        <section style={{maxWidth:720,margin:'8vh auto',padding:24,background:'#fff',border:'1px solid #dce2e9',borderRadius:12}}>
          <h1 style={{fontSize:20}}>룽탘 아카이브 화면 오류</h1>
          <p style={{fontSize:14,lineHeight:1.7,color:'#9b2c2c',overflowWrap:'anywhere'}}>{this.state.error?.message || String(this.state.error)}</p>
          <p style={{fontSize:12,color:'#667085'}}>이 화면을 캡처해서 보내주세요. API 키나 비밀번호는 보내지 마세요.</p>
        </section>
      </div>;
    }
    return this.props.children;
  }
}

window.addEventListener('error', (event) => {
  showFatalError('룽탘 아카이브 실행 오류', event.message || event.error?.message || '브라우저에서 스크립트 오류가 발생했습니다.');
});
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  showFatalError('룽탘 아카이브 처리 오류', reason?.message || String(reason || '비동기 처리 중 오류가 발생했습니다.'));
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  document.body.innerHTML = '<p style="padding:24px;font-family:system-ui">화면을 표시할 root 요소를 찾을 수 없습니다. index.html을 확인해 주세요.</p>';
} else {
  createRoot(rootElement).render(<React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>);
}
