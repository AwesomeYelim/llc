# 동남생명의빛교회 홈페이지

> **배포 URL**: [https://dongnam-llc.vercel.app](https://dongnam-llc.vercel.app)
>
> **GitHub**: [https://github.com/AwesomeYelim/llc](https://github.com/AwesomeYelim/llc)

**동남생명의빛교회**(충북 청주시 상당구)의 공식 홈페이지입니다.
설교 영상, 찬양 콘티 & 가사 PPT, 주보/PPT, 설교 원고(칼럼), 갤러리 등 교회 콘텐츠를 관리하고 성도들에게 제공하기 위한 풀스택 웹 애플리케이션입니다.

---

## 기술 스택

| 분류 | 기술 |
|------|------|
| **프레임워크** | Next.js 16 (App Router) |
| **언어** | TypeScript 5 |
| **스타일링** | Tailwind CSS 4 |
| **애니메이션** | Framer Motion 12 |
| **데이터베이스** | PostgreSQL |
| **ORM** | Prisma 6 |
| **인증** | Auth.js (next-auth) v5 beta |
| **파일 저장소** | 자체 서버 (nginx, 138.2.119.220) |
| **리치 텍스트 에디터** | Tiptap 3 |
| **차트** | Recharts |
| **QR 코드** | qrcode |
| **런타임** | React 19, Node.js 20+ |
| **폰트** | Pretendard Variable, Noto Serif KR |

---

## 사전 요구사항

- **Node.js** 20 이상
- **npm** (Node.js에 포함)
- **PostgreSQL** 데이터베이스 (로컬 또는 클라우드 -- Neon, Supabase, Railway 등)
- **파일 서버** SSH 접근 가능한 자체 서버 (138.2.119.220, SCP 업로드)

---

## 설치 및 실행

### 1. 저장소 클론

```bash
git clone <repository-url>
cd llc
```

### 2. 환경 변수 설정

프로젝트 루트에 `.env` 파일을 생성하고 아래 변수를 설정합니다.

```env
# 데이터베이스
DATABASE_URL="postgresql://user:password@localhost:5432/dongnam_church"

# Auth.js
NEXTAUTH_SECRET="your-random-secret-key"
NEXTAUTH_URL="http://localhost:3000"

# 파일 서버 (선택적, 기본값 있음)
FILE_SERVER_HOST="138.2.119.220"
FILE_SERVER_USER="ubuntu"
FILE_SERVER_ASSETS_DIR="/var/www/assets"
FILE_SERVER_BASE_URL="http://138.2.119.220/assets/"
```

| 변수 | 설명 |
|------|------|
| `DATABASE_URL` | PostgreSQL 연결 문자열 |
| `NEXTAUTH_SECRET` | Auth.js 세션 암호화에 사용되는 비밀 키. `openssl rand -base64 32`로 생성 가능 |
| `NEXTAUTH_URL` | 사이트 기본 URL. 로컬 개발 시 `http://localhost:3000` |
| `FILE_SERVER_HOST` | 파일 서버 호스트 (기본: `138.2.119.220`) |
| `FILE_SERVER_USER` | 파일 서버 SSH 사용자 (기본: `ubuntu`) |
| `FILE_SERVER_ASSETS_DIR` | 파일 서버 에셋 디렉토리 (기본: `/var/www/assets`) |
| `FILE_SERVER_BASE_URL` | 파일 서버 기본 URL (기본: `http://138.2.119.220/assets/`) |

### 3. 의존성 설치

```bash
npm install
```

> `postinstall` 스크립트가 자동으로 `prisma generate`를 실행합니다.

### 4. 데이터베이스 초기화

```bash
npx prisma db push
```

### 5. 시드 데이터 생성

기본 관리자 계정, 사이트 설정, 샘플 설교 데이터를 생성합니다.

```bash
ADMIN_INITIAL_PASSWORD="12자 이상" npm run db:seed   # 관리자가 없을 때만 필요
```

### 6. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000)으로 접속합니다.

---

## 주요 스크립트

| 명령어 | 설명 |
|--------|------|
| `npm run dev` | 개발 서버 실행 (hot reload) |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 프로덕션 서버 실행 |
| `npm run lint` | ESLint 코드 검사 |
| `npm run db:push` | Prisma 스키마를 데이터베이스에 반영 |
| `npm run db:seed` | 시드 데이터 생성 |
| `npm run db:migrate` | Prisma 마이그레이션 배포 |

---

## 프로젝트 구조

```
llc/
├── prisma/
│   ├── schema.prisma          # 데이터베이스 스키마 정의
│   └── seed.ts                # 시드 데이터 (관리자, 설정, 샘플 설교)
├── public/                    # 정적 파일
├── src/
│   ├── app/
│   │   ├── (public)/          # 공개 페이지 (Route Group)
│   │   │   ├── about/         #   교회 소개 (갤러리 라이트박스)
│   │   │   ├── sermons/       #   설교 목록 및 상세
│   │   │   ├── blog/          #   블로그
│   │   │   ├── praise/        #   찬양 콘티 & 가사 PPT (QR 코드)
│   │   │   ├── bulletin/      #   주보 & 예배 PPT (QR 코드)
│   │   │   ├── columns/       #   설교 원고(칼럼) 목록 및 상세
│   │   │   ├── calendar/      #   교회 일정 (월간 캘린더)
│   │   │   ├── prayer/        #   기도 요청
│   │   │   └── search/        #   통합 검색 (설교+칼럼+찬양)
│   │   ├── admin/             # 관리자 페이지
│   │   │   ├── login/         #   로그인
│   │   │   ├── dashboard/     #   대시보드 (방문자 차트)
│   │   │   ├── sermons/       #   설교 CRUD
│   │   │   ├── praise/        #   찬양 콘티 & 가사 PPT 관리
│   │   │   ├── bulletins/     #   주보/PPT 관리
│   │   │   ├── columns/       #   설교 원고 관리
│   │   │   ├── gallery/       #   갤러리 관리
│   │   │   ├── calendar/      #   교회 일정 관리
│   │   │   ├── prayer/        #   기도 요청 관리
│   │   │   └── settings/      #   사이트 설정
│   │   ├── api/               # API 라우트
│   │   │   ├── auth/          #   NextAuth 인증
│   │   │   ├── sermons/       #   설교 API
│   │   │   ├── praise/        #   찬양 콘티 & 가사 PPT API
│   │   │   ├── sync/          #   자동 동기화 (YouTube, 블로그, Google Drive)
│   │   │   ├── bulletins/     #   주보 API
│   │   │   ├── columns/       #   칼럼 API
│   │   │   ├── gallery/       #   갤러리 API
│   │   │   ├── settings/      #   사이트 설정 API
│   │   │   ├── upload/        #   파일 업로드 (자체 서버)
│   │   │   ├── page-views/    #   페이지 조회수
│   │   │   ├── events/        #   교회 일정 CRUD API
│   │   │   ├── prayer/        #   기도 요청 API
│   │   │   ├── search/        #   통합 검색 API
│   │   │   └── qr/            #   QR 코드 생성 API
│   │   ├── page.tsx           # 랜딩 페이지 (홈)
│   │   ├── layout.tsx         # 루트 레이아웃
│   │   ├── sitemap.ts         # 사이트맵 생성
│   │   └── robots.ts          # robots.txt 생성
│   ├── components/
│   │   ├── about/             # 교회 소개 컴포넌트
│   │   │   └── GalleryLightbox.tsx  # 전체화면 갤러리 (키보드 지원)
│   │   ├── admin/             # 관리자 전용 컴포넌트
│   │   │   ├── SermonForm.tsx
│   │   │   ├── ColumnForm.tsx
│   │   │   ├── FileUploadForm.tsx
│   │   │   ├── RichTextEditor.tsx
│   │   │   ├── DeleteButton.tsx
│   │   │   ├── VisitorChart.tsx      # 방문자 차트 (Recharts)
│   │   │   ├── AdminCalendarClient.tsx
│   │   │   ├── AdminPrayerClient.tsx
│   │   │   └── NewEventForm.tsx
│   │   ├── calendar/          # 캘린더 컴포넌트
│   │   │   └── CalendarView.tsx  # CSS Grid 월간 캘린더
│   │   ├── prayer/            # 기도 요청 컴포넌트
│   │   │   └── PrayerForm.tsx
│   │   ├── landing/           # 랜딩 페이지 섹션 컴포넌트
│   │   │   ├── Hero.tsx
│   │   │   ├── BrandMessage.tsx
│   │   │   ├── ServiceTimes.tsx
│   │   │   ├── RecentSermons.tsx
│   │   │   ├── KakaoMap.tsx
│   │   │   ├── QuickLinks.tsx
│   │   │   └── CTA.tsx
│   │   ├── layout/            # 레이아웃 컴포넌트
│   │   │   ├── Navbar.tsx
│   │   │   ├── Footer.tsx
│   │   │   ├── AdminLayout.tsx
│   │   │   └── AdminSidebar.tsx
│   │   ├── seo/               # SEO 컴포넌트
│   │   │   └── JsonLd.tsx
│   │   └── ui/                # 공통 UI 컴포넌트
│   │       ├── Button.tsx
│   │       ├── Card.tsx
│   │       ├── Input.tsx
│   │       ├── Modal.tsx
│   │       ├── FileUpload.tsx
│   │       ├── Badge.tsx
│   │       ├── LoadingSpinner.tsx
│   │       ├── Pagination.tsx
│   │       ├── Skeleton.tsx          # 스켈레톤 로딩
│   │       └── QRButton.tsx          # QR 코드 팝업 버튼
│   └── lib/
│       ├── auth.ts            # Auth.js 설정
│       ├── prisma.ts          # Prisma 클라이언트 싱글톤
│       ├── seo.ts             # SEO 상수 및 유틸
│       └── utils.ts           # 유틸리티 함수
├── .env                       # 환경 변수 (git에 포함하지 않음)
├── next.config.ts             # Next.js 설정
├── tsconfig.json              # TypeScript 설정
└── package.json
```

---

## 데이터베이스 모델

| 모델 | 설명 |
|------|------|
| `Admin` | 관리자 계정 (이메일, 해시된 비밀번호) |
| `Sermon` | 설교 (제목, 성경 구절, 날짜, 예배 유형, 유튜브 URL, 시리즈, 태그) |
| `Column` | 설교 원고/칼럼 (제목, 본문 HTML, 연결 설교, 커버 이미지, 조회수) |
| `PraiseConti` | 찬양 콘티 & 가사 PPT 파일 (제목, 날짜, 파일 URL, 다운로드 수, 코드, 메세지, 절기) |
| `Bulletin` | 주보/PPT (제목, 날짜, 유형) |
| `BulletinFile` | 주보 첨부 파일 (파일 URL, 다운로드 수) |
| `GalleryImage` | 갤러리 이미지 (URL, 제목, 카테고리, 정렬 순서) |
| `SiteSetting` | 사이트 설정 (key-value 형태) |
| `PageView` | 페이지 조회 기록 |
| `Event` | 교회 일정 (제목, 설명, 시작일, 종료일, 유형: general/special/worship/meeting) |
| `PrayerRequest` | 기도 요청 (이름, 내용, 익명 여부, 응답 여부) |

---

## 배포 (Vercel)

이 프로젝트는 [Vercel](https://vercel.com)에 최적화되어 있습니다.

### 배포 순서

1. GitHub 저장소를 Vercel에 연결합니다.
2. Vercel 대시보드에서 환경 변수를 설정합니다:
   - `DATABASE_URL` -- PostgreSQL 연결 문자열 (Neon, Supabase 등)
   - `NEXTAUTH_SECRET` -- 세션 암호화 키
   - `NEXTAUTH_URL` -- 배포된 사이트 URL (예: `https://dongnam.church`)
   - `FILE_SERVER_HOST` / `FILE_SERVER_USER` / `FILE_SERVER_ASSETS_DIR` / `FILE_SERVER_BASE_URL` -- 파일 서버 설정 (기본값 있음)
3. 배포 후 Vercel 콘솔이나 로컬에서 시드 데이터를 실행합니다:
   ```bash
   npx prisma db push
   ADMIN_INITIAL_PASSWORD="12자 이상" npm run db:seed
   ```

### 파일 서버 설정 (138.2.119.220)

파일 업로드(찬양 콘티 & 가사 PPT, 주보, 갤러리 이미지) 기능을 사용하려면 자체 파일 서버가 필요합니다:

1. 파일 서버(138.2.119.220)에 SSH 키 인증으로 접근할 수 있어야 합니다.
2. 파일은 SCP 방식으로 `/var/www/assets/`에 업로드되며, `http://138.2.119.220/assets/`로 제공됩니다.

---

## 주요 기능

- **랜딩 페이지** -- 히어로 패럴렉스 배너, 비전 메시지, 예배 시간, 최근 설교, 카카오맵, 빠른 링크
- **설교 관리** -- 설교 등록/수정/삭제, 유튜브 영상 연동, 시리즈 및 태그 분류
- **설교 원고(칼럼)** -- 매거진 스타일 칼럼 상세 페이지, 검색/정렬(최신순·오래된순·조회순·제목순), 조회수 추적
- **찬양 콘티 & 가사 PPT** -- Keynote Cloud 자동 동기화, .key→PDF 변환, 코드별/메세지별/절기별 필터, 검색, 다운로드, QR 코드
- **주보 & 예배 PPT** -- 주보 및 예배 PPT 파일 업로드 및 다운로드, QR 코드
- **갤러리** -- 교회 사진 업로드, 전체화면 라이트박스 (키보드 화살표 지원)
- **교회 일정** -- CSS Grid 월간 캘린더, 이벤트 클릭 상세, 어드민 CRUD
- **기도 요청** -- 익명/실명 기도 제목 제출, 응답된 기도 공개, 어드민 응답 처리
- **통합 검색** -- 설교·칼럼·찬양 전체 검색 (`/search?q=`), Navbar 검색 아이콘
- **자동 동기화** -- YouTube, 네이버 블로그, Keynote Cloud 자동 수집 (macOS launchd, 매일 오전 9시)
- **사이트 설정** -- 교회 정보, 예배 시간, 유튜브/블로그 URL 등 동적 설정
- **방문자 분석** -- 어드민 대시보드에서 최근 7일 방문자 차트(Recharts), 인기 페이지 순위
- **SEO** -- 사이트맵, robots.txt, JSON-LD 구조화 데이터, Open Graph 메타태그
- **성능 최적화** -- SSG/ISR(5분 캐시), DB 인덱스, unstable_cache, 서울 리전(icn1), 스켈레톤 로딩
- **반응형 디자인** -- 모바일/태블릿/데스크톱 대응

---

## 라이선스

이 프로젝트는 동남생명의빛교회를 위해 제작되었습니다.
