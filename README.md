# 룽탘 아카이브

Windows 파일 탐색기 스타일의 CP 자료 아카이브 MVP입니다. React + Vite, Supabase Auth/Database/Storage로 구성되어 있습니다.

## 기능
- 공개 열람, 이메일/비밀번호 회원가입 및 로그인
- 로그인 회원의 자료 등록 및 본인 자료 수정/삭제
- 이미지/영상/PDF 첨부 업로드
- 기본 자료 유형과 사용자 폴더
- 키워드 태그, 날짜순 타임라인, 연관 자료
- 목록 보기 / 큰 아이콘 보기
- 원본 링크 및 개인 해석 분리

## 1. Supabase 준비
1. https://supabase.com 에서 프로젝트를 만듭니다.
2. SQL Editor에서 `supabase/schema.sql` 전체를 실행합니다.
3. Project Settings → API에서 Project URL과 anon/public key를 복사합니다.
4. Authentication → URL Configuration에서 사이트 URL과 배포 URL을 등록합니다.
5. 이메일 확인을 사용할 경우 Authentication → Providers → Email에서 설정을 확인합니다.

## 2. 로컬 실행
Node.js LTS를 설치한 뒤 프로젝트 폴더에서 실행합니다.

```bash
npm install
cp .env.example .env
```

Windows PowerShell에서는 `.env.example`을 복사해 `.env`로 이름을 바꿔도 됩니다. `.env`에 다음 값을 채웁니다.

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

그다음:

```bash
npm run dev
```

터미널에 표시되는 로컬 주소를 브라우저에서 엽니다.

## 3. Vercel 배포
1. 프로젝트를 GitHub 저장소에 올립니다.
2. Vercel에서 해당 저장소를 Import합니다.
3. Framework Preset은 Vite, Build Command는 `npm run build`, Output Directory는 `dist`로 설정합니다.
4. Environment Variables에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`를 등록합니다.
5. 배포 후 Supabase Authentication의 Site URL 및 Redirect URLs에 Vercel 주소를 등록합니다.

## 보안 및 운영 메모
- 브라우저에는 Supabase anon/publishable key만 사용합니다. `service_role` 키를 절대 프론트엔드 환경변수에 넣지 마세요.
- SQL의 RLS 정책은 공개 읽기와 로그인 사용자의 본인 자료 쓰기를 분리합니다.
- 현재 첨부 파일 버킷은 공개 읽기입니다. 민감한 자료를 올리지 마세요. 비공개 자료가 필요하면 private bucket과 서명 URL 방식으로 바꿔야 합니다.
- 현재 MVP는 가입한 회원 누구나 새 자료를 등록할 수 있습니다. 본인 자료만 수정/삭제하도록 RLS로 제한합니다.
- 서비스 공개 전에 Supabase의 이메일 인증, 비밀번호 정책, 사용량 제한 및 백업을 점검하세요.

## 현재 MVP의 다음 개선 후보
- 자료 편집 시 기존 태그 동기화 UX 개선
- 폴더 이동/삭제 화면
- 첨부 파일 교체 및 삭제
- 연관 자료 양방향 표시 및 관계 메모
- 페이지네이션, 고급 필터, 드래그 앤 드롭 업로드
