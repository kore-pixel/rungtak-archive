import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Archive, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarDays, Check, ChevronDown,
  Clock3, FileImage, FileText, Folder, FolderPlus, Grid2X2, HardDrive, Image as ImageIcon,
  Link as LinkIcon, List, LogIn, LogOut, Menu, Plus, Search, Settings, ShieldCheck, Star,
  Tag, Trash2, UploadCloud, X, Pencil, ExternalLink, Network
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from './lib/supabase';

const DEFAULT_FOLDERS = ['공식 일러스트', '공식 SNS', '인터뷰 및 발언', '영상 및 방송', '이벤트 및 기념일', '기타'];
const TYPES = ['공식 일러스트', '공식 SNS', '인터뷰', '영상 및 방송', '이벤트', '기타'];
const emptyForm = { title: '', published_at: new Date().toISOString().slice(0, 10), type: TYPES[0], folder_id: '', description: '', interpretation: '', source_url: '', tags: '', related_ids: [] };

function App() {
  const [session, setSession] = useState(null);
  const [items, setItems] = useState([]);
  const [folders, setFolders] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState('home');
  const [showSplash, setShowSplash] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState('list');
  const [sort, setSort] = useState('published_at');
  const [page, setPage] = useState('files');
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [formOpen, setFormOpen] = useState(false);
  const [folderOpen, setFolderOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [authForm, setAuthForm] = useState({ email: '', password: '' });
  const [folderName, setFolderName] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    const splashTimer = setTimeout(() => setShowSplash(false), 1500);
    return () => clearTimeout(splashTimer);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { loadData(); }, [session]);

  async function loadData() {
    if (!supabase) return;
    const [{ data: folderData }, { data: itemData }] = await Promise.all([
      supabase.from('folders').select('*').order('name'),
      supabase.from('items').select('*, folders(name), attachments(*), item_tags(tags(*)), item_relations!item_relations_item_id_fkey(related_item_id)').order('published_at', { ascending: false })
    ]);
    setFolders(folderData || []);
    setItems(itemData || []);
  }

  const visibleItems = useMemo(() => {
    let result = [...items];
    if (selectedFolder === 'favorites') result = result.filter(x => x.is_favorite);
    else if (selectedFolder !== 'all' && selectedFolder !== 'timeline' && selectedFolder !== 'tags' && selectedFolder !== 'related') result = result.filter(x => x.folder_id === selectedFolder);
    if (selectedFolder === 'tags' && query.trim()) result = result.filter(x => (x.item_tags || []).some(t => t.tags?.name?.toLowerCase().includes(query.toLowerCase())));
    if (query.trim() && selectedFolder !== 'tags') {
      const q = query.toLowerCase();
      result = result.filter(x => [x.title, x.description, x.interpretation, x.type, ...(x.item_tags || []).map(t => t.tags?.name)].filter(Boolean).join(' ').toLowerCase().includes(q));
    }
    if (sort === 'created_at') result.sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
    else result.sort((a,b) => new Date(b.published_at) - new Date(a.published_at));
    return result;
  }, [items, selectedFolder, query, sort]);

  function openNewItem() { setEditingId(null); setForm({ ...emptyForm, folder_id: selectedFolder !== 'all' && folders.some(f => f.id === selectedFolder) ? selectedFolder : '' }); setUploadFile(null); setFormOpen(true); }
  function openEdit(item) {
    setEditingId(item.id);
    setForm({ title: item.title || '', published_at: item.published_at || '', type: item.type || TYPES[0], folder_id: item.folder_id || '', description: item.description || '', interpretation: item.interpretation || '', source_url: item.source_url || '', tags: (item.item_tags || []).map(t => t.tags?.name).filter(Boolean).join(', '), related_ids: (item.item_relations || []).map(r => r.related_item_id) });
    setUploadFile(null); setFormOpen(true);
  }

  async function handleAuth(e) {
    e.preventDefault(); if (!supabase) return;
    setBusy(true); setMessage('');
    let result;
    try {
      result = authMode === 'signup'
        ? await supabase.auth.signUp({
            email: authForm.email.trim(),
            password: authForm.password,
            options: { emailRedirectTo: `${window.location.origin}/` }
          })
        : await supabase.auth.signInWithPassword({ email: authForm.email.trim(), password: authForm.password });
    } catch (error) {
      setBusy(false);
      setMessage(`${error?.message || '인증 요청에 실패했습니다.'}${error?.status ? ` (HTTP ${error.status})` : ''}`);
      return;
    }
    setBusy(false);
    if (result.error) {
      const code = result.error.code ? ` · ${result.error.code}` : '';
      const status = result.error.status ? ` (HTTP ${result.error.status})` : '';
      setMessage(`${result.error.message}${code}${status}`);
    } else {
      setMessage(authMode === 'signup' ? '가입 요청이 완료되었습니다. 이메일 인증 메일을 확인해 주세요.' : '로그인되었습니다.');
      if (authMode === 'login' || !result.data.session) setTimeout(() => setAuthOpen(false), 1400);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!session) { setMessage('자료 등록은 로그인 후 이용할 수 있습니다.'); return; }
    setBusy(true); setMessage('');
    try {
      let attachment = null;
      if (uploadFile) {
        const safeName = `${crypto.randomUUID()}-${uploadFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const path = `${session.user.id}/${safeName}`;
        const { error: uploadError } = await supabase.storage.from('archive-files').upload(path, uploadFile, { upsert: false });
        if (uploadError) throw uploadError;
        const { data: publicData } = supabase.storage.from('archive-files').getPublicUrl(path);
        attachment = { file_name: uploadFile.name, file_path: path, file_url: publicData.publicUrl, mime_type: uploadFile.type, size_bytes: uploadFile.size };
      }
      const payload = { title: form.title.trim(), published_at: form.published_at, type: form.type, folder_id: form.folder_id || null, description: form.description, interpretation: form.interpretation, source_url: form.source_url || null };
      let itemId = editingId;
      if (editingId) {
        const { error } = await supabase.from('items').update(payload).eq('id', editingId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from('items').insert({ ...payload, user_id: session.user.id }).select().single();
        if (error) throw error; itemId = data.id;
      }
      if (attachment) {
        const { error } = await supabase.from('attachments').insert({ ...attachment, item_id: itemId, user_id: session.user.id });
        if (error) throw error;
      }
      const names = [...new Set(form.tags.split(',').map(x => x.trim()).filter(Boolean))];
      const desiredTagIds = [];
      for (const name of names) {
        const { data: tagData, error: tagError } = await supabase.from('tags').upsert({ name, user_id: session.user.id }, { onConflict: 'user_id,name' }).select().single();
        if (tagError) throw tagError;
        desiredTagIds.push(tagData.id);
        const { error: relationError } = await supabase.from('item_tags').upsert({ item_id: itemId, tag_id: tagData.id }, { onConflict: 'item_id,tag_id' });
        if (relationError) throw relationError;
      }
      if (editingId) {
        const { data: oldLinks, error: oldLinksError } = await supabase.from('item_tags').select('tag_id').eq('item_id', itemId);
        if (oldLinksError) throw oldLinksError;
        const obsoleteIds = (oldLinks || []).map(link => link.tag_id).filter(id => !desiredTagIds.includes(id));
        if (obsoleteIds.length) {
          const { error: unlinkError } = await supabase.from('item_tags').delete().eq('item_id', itemId).in('tag_id', obsoleteIds);
          if (unlinkError) throw unlinkError;
        }
      }
      if (!editingId) {
        const relations = form.related_ids.filter(id => id !== itemId);
        if (relations.length) await supabase.from('item_relations').insert(relations.map(related_item_id => ({ item_id: itemId, related_item_id, user_id: session.user.id })));
      } else {
        await supabase.from('item_relations').delete().eq('item_id', itemId);
        const relations = form.related_ids.filter(id => id !== itemId);
        if (relations.length) await supabase.from('item_relations').insert(relations.map(related_item_id => ({ item_id: itemId, related_item_id, user_id: session.user.id })));
      }
      setFormOpen(false); await loadData(); setSelectedItem(null);
    } catch (err) { setMessage(err.message || '저장 중 오류가 발생했습니다.'); }
    finally { setBusy(false); }
  }

  async function createFolder(e) {
    e.preventDefault(); if (!session || !folderName.trim()) return;
    const { error } = await supabase.from('folders').insert({ name: folderName.trim(), user_id: session.user.id, is_system: false });
    if (error) setMessage(error.message); else { setFolderName(''); setFolderOpen(false); loadData(); }
  }

  async function deleteItem(item) {
    if (!session || !confirm(`'${item.title}' 자료를 삭제할까요?`)) return;
    const { error } = await supabase.from('items').delete().eq('id', item.id);
    if (error) setMessage(error.message); else { setSelectedItem(null); loadData(); }
  }

  async function toggleFavorite(item) {
    if (!session) { setMessage('즐겨찾기는 로그인 후 이용할 수 있습니다.'); return; }
    const { error } = await supabase.from('items').update({ is_favorite: !item.is_favorite }).eq('id', item.id);
    if (error) setMessage(error.message); else loadData();
  }

  async function signOut() { await supabase.auth.signOut(); setSelectedItem(null); }

  const activeFolderName = selectedFolder === 'home' ? '내 파일' : selectedFolder === 'all' ? '전체 떡밥' : selectedFolder === 'timeline' ? '타임라인' : selectedFolder === 'tags' ? '태그 검색' : selectedFolder === 'favorites' ? '즐겨찾기' : selectedFolder === 'related' ? '연관 떡밥' : folders.find(f => f.id === selectedFolder)?.name || '전체 떡밥';

  if (!isSupabaseConfigured) return <SetupScreen />;
  if (showSplash) return <SplashScreen />;

  const isHome = selectedFolder === 'home';
  const folderRows = folders.map(folder => ({ ...folder, itemCount: items.filter(item => item.folder_id === folder.id).length }));

  return <div className="app-shell mobile-archive-shell">
    <header className="mobile-file-header">
      <div className="mobile-file-title"><button className="icon-btn" onClick={() => setSelectedFolder('home')} aria-label="내 파일"><HardDrive size={21}/></button><div><strong>룽탘 아카이브</strong><small>{isHome ? '내 파일' : activeFolderName}</small></div><div className="mobile-header-actions"><button className="icon-btn" onClick={() => setQuery(query ? '' : ' ')} aria-label="검색"><Search size={20}/></button><button className="icon-btn" onClick={() => setAuthOpen(true)} aria-label="계정"><Menu size={20}/></button></div></div>
      <div className="mobile-categories"><button className={isHome ? 'active' : ''} onClick={() => {setSelectedFolder('home');setQuery('')}}>전체</button><button className={selectedFolder==='favorites'?'active':''} onClick={() => setSelectedFolder('favorites')}>즐겨찾기</button><button className={selectedFolder==='timeline'?'active':''} onClick={() => setSelectedFolder('timeline')}>타임라인</button><button className={selectedFolder==='tags'?'active':''} onClick={() => setSelectedFolder('tags')}>태그</button></div>
    </header>
    <div className="actionbar"><button className="primary-btn" onClick={openNewItem} disabled={!session}><Plus size={16}/> 새 자료</button><button className="subtle-btn" onClick={()=>setFolderOpen(true)} disabled={!session}><FolderPlus size={16}/> 새 폴더</button><span className="action-divider"/><button className={`view-btn ${view==='list'?'active':''}`} onClick={()=>setView('list')} title="목록 보기"><List size={17}/></button><button className={`view-btn ${view==='grid'?'active':''}`} onClick={()=>setView('grid')} title="큰 아이콘 보기"><Grid2X2 size={17}/></button><div className="sort-control"><span>정렬:</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="published_at">공개 날짜</option><option value="created_at">등록 날짜</option></select><ChevronDown size={13}/></div><div className="spacer"/><div className="account-area">{session ? <><span className="user-email">{session.user.email}</span><button className="subtle-btn" onClick={signOut}><LogOut size={15}/> 로그아웃</button></> : <button className="subtle-btn" onClick={()=>{setAuthMode('login');setAuthOpen(true)}}><LogIn size={15}/> 로그인 / 회원가입</button>}</div></div>
    <div className="mobile-archive-content">
      {isHome ? <section className="folder-list-screen">
        <div className="folder-list-heading"><strong>내장 저장공간</strong><span>{folders.length}개 폴더</span></div>
        {folderRows.map(folder => <button className="phone-folder-row" key={folder.id} onClick={() => setSelectedFolder(folder.id)}><span className="phone-folder-icon"><FolderGlyph /></span><span className="phone-folder-info"><strong>{folder.name}</strong><small>룽탘 아카이브 폴더</small></span><b>{folder.itemCount}개</b><ChevronDown className="folder-chevron" size={16}/></button>)}
        <button className="phone-folder-row all-items-row" onClick={() => setSelectedFolder('all')}><span className="phone-folder-icon"><FolderGlyph /></span><span className="phone-folder-info"><strong>전체 떡밥</strong><small>모든 아카이브 자료</small></span><b>{items.length}개</b><ChevronDown className="folder-chevron" size={16}/></button>
        {session && <button className="phone-add-folder" onClick={() => setFolderOpen(true)}><FolderPlus size={17}/> 새 폴더 만들기</button>}
      </section> : <main className="phone-items-screen">
        <div className="phone-items-toolbar"><button className="phone-back" onClick={() => setSelectedFolder('home')}><ArrowLeft size={19}/> 폴더</button><div className="phone-items-title">{activeFolderName}</div><span>{visibleItems.length}개</span></div>
        {selectedFolder==='timeline' ? <Timeline items={visibleItems} onSelect={setSelectedItem}/> : selectedFolder==='related' ? <RelatedView items={visibleItems} onSelect={setSelectedItem}/> : visibleItems.length===0 ? <div className="empty-state"><div className="empty-icon"><Folder size={28}/></div><h3>{query?'검색 결과가 없습니다':'아직 등록된 자료가 없습니다'}</h3><p>{session?'새 자료 버튼을 눌러 첫 번째 떡밥을 등록해 보세요.':'로그인하면 자료를 추가할 수 있습니다.'}</p>{session&&<button className="primary-btn" onClick={openNewItem}><Plus size={16}/> 자료 추가하기</button>}</div> : view==='list' ? <div className="file-table"><div className="table-head"><span>이름</span><span>공개 날짜</span><span>유형</span><span>폴더</span><span>태그</span></div>{visibleItems.map(item=><FileRow key={item.id} item={item} onClick={()=>setSelectedItem(item)}/>)}</div> : <div className="file-grid">{visibleItems.map(item=><FileCard key={item.id} item={item} onClick={()=>setSelectedItem(item)}/>)}</div>}
      </main>}
    </div>
    <footer className="phone-bottom-bar"><span>{isHome ? folders.length + 1 : visibleItems.length}개 항목</span><span>{session?'회원':'열람 모드'}</span><span className="phone-account">{session ? <button onClick={signOut}>로그아웃</button> : <button onClick={()=>{setAuthMode('login');setAuthOpen(true)}}>로그인 / 가입</button>}</span></footer>
    {message&&<div className="toast" role="status">{message}<button onClick={()=>setMessage('')}><X size={14}/></button></div>}
    {authOpen&&<Modal title={authMode==='login'?'로그인':'회원가입'} onClose={()=>setAuthOpen(false)}><form className="form-stack" onSubmit={handleAuth}><p className="form-note">회원가입하면 룽탘 아카이브에 떡밥을 등록할 수 있습니다.</p><label>이메일<input type="email" required value={authForm.email} onChange={e=>setAuthForm({...authForm,email:e.target.value})} placeholder="name@example.com"/></label><label>비밀번호<input type="password" required minLength="8" value={authForm.password} onChange={e=>setAuthForm({...authForm,password:e.target.value})} placeholder="8자 이상"/></label>{message&&<p className="inline-message">{message}</p>}<button className="primary-btn full" disabled={busy}>{busy?'처리 중...':authMode==='login'?'로그인':'회원가입'}</button><p className="switch-auth">{authMode==='login'?'계정이 없으신가요?':'이미 계정이 있으신가요?'} <button type="button" onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setMessage('')}}>{authMode==='login'?'회원가입':'로그인'}</button></p></form></Modal>}
    {formOpen&&<Modal title={editingId?'자료 수정':'새 자료 등록'} onClose={()=>setFormOpen(false)} wide><form className="form-stack" onSubmit={handleSave}><div className="form-grid"><label className="span-2">제목<input required maxLength="160" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="자료 제목을 입력하세요"/></label><label>공개 날짜<input type="date" required value={form.published_at} onChange={e=>setForm({...form,published_at:e.target.value})}/></label><label>자료 유형<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}>{TYPES.map(t=><option key={t}>{t}</option>)}</select></label><label className="span-2">보관 폴더<select value={form.folder_id} onChange={e=>setForm({...form,folder_id:e.target.value})}><option value="">폴더 미지정</option>{folders.map(f=><option key={f.id} value={f.id}>{f.name}</option>)}</select></label><label className="span-2">첨부 파일<input type="file" accept="image/*,video/*,.pdf" onChange={e=>setUploadFile(e.target.files?.[0]||null)}/><small>이미지, 동영상, PDF 지원 · 기존 첨부 파일은 유지됩니다.</small></label><label className="span-2">설명<textarea rows="3" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="공식적으로 확인된 내용"/></label><label className="span-2">개인 해석<textarea rows="3" value={form.interpretation} onChange={e=>setForm({...form,interpretation:e.target.value})} placeholder="본인이 발견한 떡밥과 해석"/></label><label className="span-2">키워드<input value={form.tags} onChange={e=>setForm({...form,tags:e.target.value})} placeholder="질투, 과거, 기념일 (쉼표로 구분)"/></label><label className="span-2">원본 링크<input type="url" value={form.source_url} onChange={e=>setForm({...form,source_url:e.target.value})} placeholder="https://..."/></label><label className="span-2">연관 자료<select multiple value={form.related_ids} onChange={e=>setForm({...form,related_ids:Array.from(e.target.selectedOptions,o=>o.value)})}>{items.filter(i=>i.id!==editingId).map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select><small>Ctrl 또는 Shift를 이용해 여러 자료를 선택할 수 있습니다.</small></label></div><div className="modal-actions"><button type="button" className="subtle-btn" onClick={()=>setFormOpen(false)}>취소</button><button className="primary-btn" disabled={busy}>{busy?'저장 중...':editingId?'수정 저장':'자료 등록'}</button></div></form></Modal>}
    {folderOpen&&<Modal title="새 폴더 만들기" onClose={()=>setFolderOpen(false)}><form className="form-stack" onSubmit={createFolder}><label>폴더 이름<input required maxLength="60" value={folderName} onChange={e=>setFolderName(e.target.value)} placeholder="예: 공식 굿즈"/></label><div className="modal-actions"><button type="button" className="subtle-btn" onClick={()=>setFolderOpen(false)}>취소</button><button className="primary-btn">폴더 만들기</button></div></form></Modal>}
    {selectedItem&&<Modal title="자료 상세 정보" onClose={()=>setSelectedItem(null)} wide><ItemDetail item={items.find(i=>i.id===selectedItem.id)||selectedItem} items={items} canEdit={!!session&&selectedItem.user_id===session.user.id} onEdit={()=>openEdit(selectedItem)} onDelete={()=>deleteItem(selectedItem)} onFavorite={()=>toggleFavorite(selectedItem)}/></Modal>}
  </div>;
}


function FolderGlyph() {
  return <svg className="yellow-folder-glyph" viewBox="0 0 64 52" aria-hidden="true">
    <path d="M4 10.5C4 7.5 6.5 5 9.5 5h17l5.5 6h23c3 0 5 2.2 5 5v4H4z" fill="#F4C21B"/>
    <path d="M4 17c0-2.2 1.8-4 4-4h48c3 0 5 2.3 4.5 5.2l-4.3 25.2c-.4 2.4-2.4 4.1-4.8 4.1H9c-3 0-5-2.4-4.5-5.3z" fill="#FFC928"/>
    <path d="M7 20h50" stroke="#FFE88A" strokeWidth="3" strokeLinecap="round"/>
    <path d="M9 45h42" stroke="#E6A900" strokeWidth="1.2" opacity=".45"/>
  </svg>;
}

function SplashScreen() {
  return <main className="archive-splash" aria-label="룽탘 아카이브 로딩">
    <img src="/assets/bunny-pig.png" alt="" />
    <span>룽탘 아카이브</span>
  </main>;
}

function SideButton({icon,label,active,onClick}) { return <button className={`side-button ${active?'selected':''}`} onClick={onClick}>{icon}<span>{label}</span></button>; }
function FileRow({item,onClick}) { const tags=(item.item_tags||[]).map(t=>t.tags?.name).filter(Boolean); return <button className="file-row" onClick={onClick}><span className="file-name"><FileIcon item={item}/><strong>{item.title}</strong></span><span>{item.published_at||'날짜 없음'}</span><span>{item.type}</span><span>{item.folders?.name||'—'}</span><span className="row-tags">{tags.slice(0,3).map(t=><i key={t}>#{t}</i>)}</span></button>; }
function FileCard({item,onClick}) { const image=(item.attachments||[]).find(a=>a.mime_type?.startsWith('image/')); return <button className="file-card" onClick={onClick}><div className="file-card-preview">{image?<img src={image.file_url} alt=""/>:<FileImage size={34}/>}</div><strong>{item.title}</strong><span>{item.published_at} · {item.type}</span></button>; }
function FileIcon({item}) { const hasImage=(item.attachments||[]).some(a=>a.mime_type?.startsWith('image/')); return hasImage?<ImageIcon size={17} className="file-type-icon"/>:<FileText size={17} className="file-type-icon"/>; }
function Timeline({items,onSelect}) { const grouped=items.reduce((acc,item)=>{const year=(item.published_at||'날짜 없음').slice(0,4);(acc[year] ||= []).push(item);return acc;},{}); return <div className="timeline">{Object.entries(grouped).sort((a,b)=>b[0].localeCompare(a[0])).map(([year,rows])=><section key={year}><h2>{year}</h2>{rows.map(item=><button className="timeline-entry" key={item.id} onClick={()=>onSelect(item)}><span className="timeline-date">{item.published_at}</span><span className="timeline-dot"/><span className="timeline-card"><strong>{item.title}</strong><small>{item.type} · {item.folders?.name||'미분류'}</small></span></button>)}</section>)}</div>; }
function RelatedView({items,onSelect}) { const related=items.filter(i=>(i.item_relations||[]).length); return related.length?<div className="file-grid">{related.map(item=><FileCard key={item.id} item={item} onClick={()=>onSelect(item)}/>)}</div>:<div className="empty-state"><Network size={30}/><h3>연결된 자료가 없습니다</h3><p>자료를 등록하거나 수정할 때 연관 자료를 지정할 수 있습니다.</p></div>; }
function ItemDetail({item,items,canEdit,onEdit,onDelete,onFavorite}) { const tags=(item.item_tags||[]).map(t=>t.tags?.name).filter(Boolean); const relatedIds=(item.item_relations||[]).map(r=>r.related_item_id); const related=items.filter(i=>relatedIds.includes(i.id)); return <div className="detail-content">{(item.attachments||[]).map(a=>a.mime_type?.startsWith('image/')?<img className="detail-image" key={a.id} src={a.file_url} alt={a.file_name}/>:a.mime_type?.startsWith('video/')?<video className="detail-image" key={a.id} src={a.file_url} controls/>:<a key={a.id} href={a.file_url} target="_blank" rel="noreferrer">{a.file_name}</a>)}<h2>{item.title}</h2><div className="detail-meta">{item.published_at} · {item.type} · {item.folders?.name||'폴더 미지정'}</div><div className="detail-section"><h4>키워드</h4><div className="tag-list">{tags.length?tags.map(t=><span key={t}>#{t}</span>):<small>등록된 키워드가 없습니다.</small>}</div></div><div className="detail-section"><h4>설명</h4><p>{item.description||'설명이 없습니다.'}</p></div><div className="detail-section"><h4>개인 해석</h4><p>{item.interpretation||'등록된 해석이 없습니다.'}</p></div>{item.source_url&&<a className="source-link" href={item.source_url} target="_blank" rel="noreferrer"><ExternalLink size={15}/> 원본 게시물 열기</a>}{related.length>0&&<div className="detail-section"><h4>연관 자료</h4>{related.map(r=><div className="related-line" key={r.id}>{r.title}</div>)}</div>}<div className="detail-actions"><button className="subtle-btn" onClick={onFavorite}><Star size={15}/> 즐겨찾기 {item.is_favorite?'해제':'추가'}</button>{canEdit&&<><button className="subtle-btn" onClick={onEdit}><Pencil size={15}/> 수정</button><button className="danger-btn" onClick={onDelete}><Trash2 size={15}/> 삭제</button></>}</div></div>; }
function Modal({title,onClose,children,wide}) { return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className={`modal ${wide?'modal-wide':''}`}><header><strong>{title}</strong><button className="icon-btn" onClick={onClose}><X size={18}/></button></header>{children}</section></div>; }
function SetupScreen() { return <div className="setup-screen"><div className="setup-card"><div className="brand-mark large"><Archive size={24}/></div><h1>룽탘 아카이브</h1><p>Supabase 연결이 아직 설정되지 않았습니다.</p><ol><li>Supabase 프로젝트를 생성합니다.</li><li><code>.env.example</code>을 복사해 <code>.env</code> 파일을 만듭니다.</li><li>프로젝트 URL과 anon key를 입력합니다.</li><li><code>supabase/schema.sql</code>을 SQL Editor에서 실행합니다.</li></ol><p className="setup-hint">설치 및 배포 방법은 README.md를 확인하세요.</p></div></div>; }

export default App;
