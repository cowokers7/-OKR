# Team OKR

팀 단위 목표(Objective), 핵심 결과(Key Results), 진행률을 관리하는 반응형 웹앱입니다. React + Vite + Supabase 기반이며 스마트폰 PWA 설치를 지원합니다.

## 기능
- 이메일 가입 신청 및 관리자 승인 대기
- 승인된 사용자의 로그인
- 관리자/팀원 권한 구분
- 팀 생성 및 팀원 배정
- 사용자별 역할·직책 명칭 지정
- Objective 생성, 기간 관리, 팀 연결
- Key Result 생성 및 현재 실적 업데이트
- Objective별 진행률과 조직/개인 대시보드
- 반응형 PC/태블릿/모바일 UI 및 PWA

## 1. Supabase 설정
1. https://supabase.com/dashboard 에서 프로젝트를 생성합니다.
2. SQL Editor에서 `supabase/schema.sql` 전체를 실행합니다.
3. Project Settings → API에서 Project URL과 Publishable key를 확인합니다.
4. Authentication → URL Configuration에서 배포된 사이트 URL을 Site URL과 Redirect URLs에 추가합니다.
5. 첫 사용자는 앱에서 가입 신청을 합니다. Supabase Table Editor → `public.profiles`에서 본인 이메일 행의 `system_role`을 `admin`, `status`를 `approved`, `role_label`을 `관리자`로 변경합니다.
6. 첫 관리자가 로그인한 뒤 나머지 가입자를 승인합니다.

## 2. 로컬 실행
```bash
npm install
cp .env.example .env
# .env에 Supabase URL과 Publishable key 입력
npm run dev
```

배포 저장소에는 소스 코드의 gzip/base64 원본이 들어 있습니다. `npm run dev` 또는 `npm run build`가 자동으로 이를 복원합니다.

## 3. Cloudflare Pages 배포
1. https://dash.cloudflare.com/ 에서 Workers & Pages → Create → Pages → Connect to Git을 선택합니다.
2. GitHub 계정과 `cowokers7/-OKR` 저장소를 연결합니다.
3. Framework preset: Vite
4. Build command: `npm run build`
5. Build output directory: `dist`
6. Environment variables에 다음 값을 추가합니다.
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
7. 배포 후 생성되는 `*.pages.dev` 주소를 Supabase Authentication URL Configuration에도 등록합니다.

## 보안
- 브라우저에는 Supabase Publishable key만 사용합니다.
- `service_role` 또는 Secret key를 프론트엔드 환경변수에 넣지 마세요.
- 데이터 접근 제어는 Supabase RLS 정책을 기준으로 합니다. SQL 적용 및 첫 관리자 지정 전에는 팀원에게 배포하지 마세요.
