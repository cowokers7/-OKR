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

## AI 일일 보고서 인식 (무료 한도 우선)
- 일일 보고서 입력창에서 **AI로 보고서 분석**을 누르면 Supabase Edge Function이 Gemini API를 호출합니다.
- Gemini API 키는 브라우저나 GitHub에 저장하지 않고 Supabase Edge Function Secret `GEMINI_API_KEY`에 저장합니다.
- 기본 모델은 `gemini-3.5-flash-lite`이며 필요하면 `GEMINI_MODEL` Secret으로 변경할 수 있습니다.
- Google AI Studio에서 API 키를 발급한 뒤 Supabase Dashboard → Edge Functions → Secrets에 `GEMINI_API_KEY`를 추가하세요. 무료 사용 가능 여부와 한도는 Google 계정/프로젝트별로 다를 수 있습니다.
- 무료 한도 초과, 무료 티어 미지원, API 키 미설정 또는 네트워크 오류 시 기존 규칙 기반 파서 결과를 자동으로 편집창에 불러옵니다.
- AI 분석 결과는 JSON 편집창에서 확인·수정할 수 있으며, 저장 전 필수값을 다시 검증합니다. AI가 확인하지 못한 값은 임의로 만들어내지 않도록 null로 반환합니다.
- 배포: `supabase functions deploy analyze-daily-report`
- Secret 등록: `supabase secrets set GEMINI_API_KEY=YOUR_KEY`
