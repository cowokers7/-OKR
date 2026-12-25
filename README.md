# Team OKR

팀의 목표(Objective), 핵심 결과(Key Results), 진행률을 관리하는 반응형 웹앱입니다. React + Vite + Supabase 기반이며 스마트폰 PWA 설치를 지원합니다.

## 포함 기능
- 이메일 가입 신청 및 관리자 승인 대기
- 승인된 사용자 로그인
- 관리자/팀원 권한 구분
- 팀 생성 및 팀원 배정
- 구성원별 직책·역할 명칭 설정
- Objective 생성 및 기간 관리
- Key Result 목표값·현재값 입력과 달성률 자동 계산
- 조직/개인 대시보드
- PC·태블릿·스마트폰 반응형 및 PWA

## 1. Supabase 데이터베이스 설정
1. https://supabase.com/dashboard 에서 프로젝트를 생성합니다.
2. SQL Editor에서 `supabase/schema.sql` 전체를 실행합니다.
3. Project Settings → API에서 Project URL과 Publishable key를 확인합니다.
4. Authentication → URL Configuration에서 배포 사이트 주소를 Site URL 및 Redirect URLs에 등록합니다.
5. 첫 계정은 앱에서 가입 신청합니다.
6. Supabase Table Editor → `public.profiles`에서 첫 계정의 `system_role`을 `admin`, `status`를 `approved`, `role_label`을 `관리자`로 변경합니다.
7. 첫 관리자가 로그인하면 나머지 가입 신청자를 승인할 수 있습니다.

## 2. 로컬 실행
```bash
npm install
cp .env.example .env
# .env에 Supabase URL과 Publishable key 입력
npm run dev
```

## 3. Cloudflare Pages 무료 배포
1. https://dash.cloudflare.com/ 에서 Workers & Pages → Create → Pages → Connect to Git을 선택합니다.
2. GitHub 저장소 `cowokers7/-OKR`를 연결합니다.
3. Framework preset: Vite
4. Build command: `npm run build`
5. Build output directory: `dist`
6. Environment variables에 다음 값을 등록합니다.
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
7. 배포가 완료되면 Cloudflare가 제공하는 `*.pages.dev` 주소를 Supabase Authentication URL Configuration에도 등록합니다.

## 보안 주의
- 브라우저에는 Publishable key만 사용합니다.
- Secret key 또는 `service_role` 키를 프론트엔드에 넣지 마세요.
- 사용자 데이터 접근은 Supabase RLS 정책으로 제어합니다.
- SQL 적용 및 첫 관리자 지정 전에는 팀원에게 배포하지 마세요.
