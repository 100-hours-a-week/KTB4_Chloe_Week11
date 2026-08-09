# FitMate

> 운동과 체중관리에 대한 고민과 정보를 나누는 커뮤니티 서비스

## 목차
- [프로젝트 소개](#프로젝트-소개)
- [개발 기간 및 인원](#개발-기간-및-인원)
- [사용 기술 및 tools](#사용-기술-및-tools)
- [프로젝트 구조](#프로젝트-구조)
- [아키텍처](#아키텍처)
- [서버 설계](#서버-설계)
- [데모](#데모)
- [ERD](#erd)
- [진행 중 및 예정 작업](#진행-중-및-예정-작업)
- [트러블슈팅](#트러블슈팅)

---

## 프로젝트 소개

- 운동과 체중에 관한 고민과 정보를 나누는 커뮤니티 서비스
- 프론트엔드 개발을 실전 방식으로 배우는 것이 목표, 기획부터 백엔드 프론트엔드까지 전체 직접 구현
- GitHub Flow, Conventional Commits 등 실무 개발 컨벤션 적용

## 서비스 링크
http://13.124.172.93/login

## 개발 기간 및 인원

- 개발 기간 : 2026.05.26 ~ 진행중
- 개발 인원 : 1인 (기획 / 백엔드 / 프론트엔드 전체 직접 구현)

## 사용 기술 및 tools

**Backend**
- Spring Boot (Spring MVC / Servlet), Java 25, Gradle
- MySQL
- JWT 인증

**Frontend**
- React, Vite
- ESLint, Vitest

**Infra**
- nginx (리버스 프록시)
- Docker / Docker Compose
- AWS EC2, AWS S3 (이미지 저장)

**CI/CD**
- GitHub Actions (백엔드 빌드·테스트 → 프론트엔드 lint·테스트 → EC2 자동 배포)

**협업 및 컨벤션**
- GitHub Flow
- Conventional Commits

## 프로젝트 구조

- 백엔드와 프론트엔드를 하나의 레포지토리에서 함께 관리하는 모노레포 구조
- Docker Compose로 nginx, backend, frontend, mysql 컨테이너를 한 번에 실행하도록 구성

<details>
<summary>폴더 구조 보기/숨기기</summary>
<div markdown="1">

```
├── README.md
├── CONTRIBUTING.md
├── docker-compose.yml
├── .github/
│    ├── workflows/deploy.yml       # CI/CD (빌드·테스트·EC2 배포)
│    └── ISSUE_TEMPLATE/
│
├── backend/                        # Spring Boot 백엔드
│    ├── src/main/java/homework/week4/
│    │    ├── Auth/                 # 로그인
│    │    ├── User/                 # 회원 관리
│    │    ├── Post/                 # 게시글, 좋아요, 신고
│    │    ├── Comment/              # 댓글
│    │    ├── Notification/         # 알림 (REST + SSE)
│    │    ├── FileUpload/           # S3 업로드
│    │    └── Security/             # JWT 인증
│    └── docs/                      # API 설계 문서
│
├── frontend-react/                 # React 프론트엔드 (현재 서비스 중)
│    └── src/
│         ├── pages/
│         │    ├── LoginPage
│         │    ├── SignupPage
│         │    ├── BoardPage            # 게시글 목록
│         │    ├── PostDetailPage       # 게시글 상세, 댓글
│         │    ├── PostWritePage
│         │    ├── PostEditPage
│         │    ├── NotificationPage     # 알림
│         │    ├── ProfileEditPage
│         │    └── PasswordEditPage
│         ├── components/
│         │    ├── layout/              # Header, Sidebar, AppLayout
│         │    ├── PostCard
│         │    ├── PostForm
│         │    ├── ImageUploader / ProfileImageUploader
│         │    ├── Toast                # 일반 토스트, 알림 토스트
│         │    ├── ConfirmModal
│         │    ├── ValidatedField / ReadonlyField
│         │    └── icons
│         ├── context/                  # Auth, Notification, NotificationToast, Toast
│         ├── hooks/                    # useInfinitePosts, usePostDetail
│         ├── api/                      # request, imageRequest, notificationRequest
│         └── utils/                    # format, validators
│
├── frontend/                       # (레거시) React 전환 이전 바닐라 HTML/CSS/JS 버전, 참고용으로만 보관
│
└── nginx/                          # 리버스 프록시 설정
```

</div>
</details>

## 아키텍처

nginx가 단일 진입점 역할, API 요청은 backend로 그 외 요청은 frontend로 라우팅, GitHub Actions에서 빌드와 테스트를 거쳐 EC2로 배포

```mermaid
flowchart LR
    GH[GitHub Actions CI/CD] -->|SSH 배포| EC2

    subgraph EC2[AWS EC2]
        direction LR
        Nginx[nginx reverse proxy] -->|/api| Backend[Spring Boot backend]
        Nginx -->|/| Frontend[React frontend]
        Backend --> MySQL[(MySQL)]
        Backend --> S3[(AWS S3)]
    end

    Client[Browser] -->|HTTP / SSE| Nginx
```

## 서버 설계

### 구현 기능 (완료)

- 회원가입 / 로그인(JWT 인증) / 회원정보 조회·수정 / 비밀번호 변경 / 회원 탈퇴
- 게시글 CRUD, 게시글 신고
- 댓글 작성 · 수정 · 삭제
- 좋아요 등록 · 취소
- 알림 (REST API + SSE 실시간 알림)
  - 알림 목록 조회 (커서 기반 페이지네이션)
  - 읽음 처리 / 모두 읽음 처리 / 삭제
  - `GET /notifications/subscribe` 실시간 push, `Last-Event-ID` 기반 재연결 시 누락 알림 재전송

> 대댓글(답글) 생성 API는 백엔드에 구현되어 있으나 프론트엔드 연동 미완료로 사용자 기능은 미완성 상태, 자세한 내용은 아래 진행 중 및 예정 작업 참고

### 공통 규칙

- 응답은 공통 응답 wrapper(`ApiResponse` / `ErrorResponse`) 사용
- 목록 조회는 커서 기반 페이지네이션 사용
- 삭제는 소프트 삭제(`deleted_at` 기록) 방식 사용

## 데모

**시연 영상**

https://docs.google.com/videos/d/1nMhS31bmLzpv9W2czBpQE3aysZq5FpjK7lttAf4FpjY/play?usp=sharing


**로그인 / 회원가입**

|로그인|회원가입|
|---|---|
|![alt text](readme_image/image-1.png)|![alt text](readme_image/image-2.png)|

**게시글**

|목록|상세|작성|수정|
|---|---|---|---|
|![alt text](readme_image/image-3.png)|![alt text](readme_image/image-4.png)|![alt text](readme_image/image-5.png)|![alt text](readme_image/image-6.png)|

**댓글**

|댓글 등록|댓글 수정|댓글 삭제|
|---|---|---|
|![alt text](readme_image/image-7.png)|![alt text](readme_image/image-8.png)|![alt text](readme_image/image-9.png)|

**좋아요**

|좋아요 등록|좋아요 취소|
|---|---|
|![alt text](readme_image/image-10.png)|![alt text](readme_image/image-11.png)|

**알림**

|알림 목록|실시간 알림 토스트|
|---|---|
|![alt text](readme_image/image-13.png)|![alt text](readme_image/image-12.png)|

**회원 정보**

|프로필 수정|비밀번호 수정|회원 탈퇴|
|---|---|---|
|![alt text](readme_image/image-15.png)|![alt text](readme_image/image-16.png)|![alt text](readme_image/image-17.png)|

## ERD
![alt text](readme_image/image.png)

## 진행 중 및 예정 작업

- [ ] 대댓글 기능 프론트엔드 연동 (백엔드 API는 존재, UI 미구현)
- [ ] 리프레시 토큰 플로우 구현
- [ ] 버그 수정 내역 지속 업데이트 예정

## 트러블슈팅

추후 작성 예정
