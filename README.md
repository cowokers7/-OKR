# Team OKR Management App

반응형 팀 OKR 관리 웹앱 (React + Supabase + PWA)

## 기능
- 관리자 승인 기반 가입
- 팀/멤버 및 역할 관리
- Objective / Key Results / Initiative 관리
- 진행률 및 대시보드
- PWA 지원

## 실행
```bash
npm install
cp .env.example .env
npm run dev
```

.env에 Supabase URL과 Publishable Key를 설정하세요.

## 데이터베이스
Supabase SQL Editor에서 supabase/schema.sql을 실행하세요.

## 배포
GitHub 저장소를 Cloudflare Pages에 연결하고 빌드 명령 npm run build, 출력 디렉터리 dist를 지정하세요.
