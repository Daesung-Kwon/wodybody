<div align="center">
  <img src="./frontend/public/logo-light.png" alt="WODYBODY Logo" height="100">
  
  # WODYBODY
  
  크로스핏 운동 프로그램을 만들고 공유하는 모바일 앱입니다.
</div>

## 주요 기능

- 운동 프로그램 생성 및 관리
- 개인 기록 추적
- 운동 프로그램 공유
- 실시간 알림
- 다크/라이트 모드 지원

## 기술 스택

### Frontend
- React + TypeScript
- Material-UI (MUI)
- Context API

### Backend
- Python Flask
- PostgreSQL / SQLite
- WebSocket (Socket.IO)
- Flask-Mail (이메일 서비스)

## 시스템 구성도

### 전체 아키텍처

```mermaid
graph TB
    subgraph "Client Layer"
        WEB[Web Browser<br/>React + TypeScript]
        MOBILE[Mobile App<br/>Future]
    end
    
    subgraph "Frontend"
        REACT[React App<br/>Material-UI]
        SOCKET_CLIENT[Socket.IO Client<br/>실시간 통신]
    end
    
    subgraph "Backend API"
        FLASK[Flask Server<br/>REST API]
        SOCKET_SERVER[Socket.IO Server<br/>WebSocket]
        AUTH[인증 모듈<br/>JWT/Session]
        EMAIL[이메일 서비스<br/>Flask-Mail]
    end
    
    subgraph "API Routes"
        AUTH_ROUTE[Auth<br/>인증/로그인]
        USER_ROUTE[User<br/>사용자 관리]
        PROGRAM_ROUTE[Programs<br/>프로그램 관리]
        EXERCISE_ROUTE[Exercises<br/>운동 관리]
        RECORD_ROUTE[Workout Records<br/>운동 기록]
        GOAL_ROUTE[Goals<br/>목표 설정]
        NOTIFICATION_ROUTE[Notifications<br/>알림]
    end
    
    subgraph "Data Layer"
        DB[(PostgreSQL<br/>Database)]
        SESSION[Session Storage]
    end
    
    subgraph "External Services"
        EMAIL_SERVICE[SMTP Server<br/>이메일 전송]
    end
    
    WEB --> REACT
    MOBILE -.-> REACT
    REACT --> SOCKET_CLIENT
    REACT --> FLASK
    SOCKET_CLIENT <--> SOCKET_SERVER
    
    FLASK --> AUTH
    FLASK --> AUTH_ROUTE
    FLASK --> USER_ROUTE
    FLASK --> PROGRAM_ROUTE
    FLASK --> EXERCISE_ROUTE
    FLASK --> RECORD_ROUTE
    FLASK --> GOAL_ROUTE
    FLASK --> NOTIFICATION_ROUTE
    FLASK --> EMAIL
    
    AUTH_ROUTE --> DB
    USER_ROUTE --> DB
    PROGRAM_ROUTE --> DB
    EXERCISE_ROUTE --> DB
    RECORD_ROUTE --> DB
    GOAL_ROUTE --> DB
    NOTIFICATION_ROUTE --> DB
    SOCKET_SERVER --> DB
    
    AUTH --> SESSION
    EMAIL --> EMAIL_SERVICE
    
    style WEB fill:#e1f5ff
    style REACT fill:#61dafb
    style FLASK fill:#ffd43b
    style DB fill:#336791
    style EMAIL_SERVICE fill:#ff6b6b
```

### 백엔드 모듈 구조

```mermaid
graph LR
    subgraph "Flask Application"
        APP[app.py<br/>메인 애플리케이션]
    end
    
    subgraph "Routes"
        AUTH_R[auth.py<br/>인증/로그인]
        EMAIL_R[email_verification.py<br/>이메일 인증]
        PWD_R[password_reset.py<br/>비밀번호 재설정]
        PROG_R[programs.py<br/>프로그램 CRUD]
        EXER_R[exercises.py<br/>운동 관리]
        REC_R[workout_records.py<br/>운동 기록]
        GOAL_R[goals.py<br/>목표 설정]
        NOTI_R[notifications.py<br/>알림]
        WS_R[websocket.py<br/>실시간 통신]
    end
    
    subgraph "Models"
        USER_M[user.py<br/>Users]
        EMAIL_M[email_verification.py<br/>EmailVerification]
        PWD_M[password_reset.py<br/>PasswordReset]
        PROG_M[program.py<br/>Programs]
        EXER_M[exercise.py<br/>Exercises]
        REC_M[workout_record.py<br/>WorkoutRecords]
        NOTI_M[notification.py<br/>Notifications]
    end
    
    subgraph "Services & Utils"
        EMAIL_S[email.py<br/>이메일 유틸리티]
        TOKEN_S[token.py<br/>JWT 토큰]
        TIME_S[timezone.py<br/>시간대 처리]
    end
    
    subgraph "Config"
        SETTINGS[settings.py<br/>설정 관리]
        DATABASE[database.py<br/>DB 연결]
    end
    
    APP --> AUTH_R
    APP --> EMAIL_R
    APP --> PWD_R
    APP --> PROG_R
    APP --> EXER_R
    APP --> REC_R
    APP --> GOAL_R
    APP --> NOTI_R
    APP --> WS_R
    
    AUTH_R --> USER_M
    EMAIL_R --> EMAIL_M
    PWD_R --> PWD_M
    PROG_R --> PROG_M
    EXER_R --> EXER_M
    REC_R --> REC_M
    GOAL_R --> PROG_M
    NOTI_R --> NOTI_M
    WS_R --> NOTI_M
    
    EMAIL_R --> EMAIL_S
    AUTH_R --> TOKEN_S
    PROG_R --> TIME_S
    
    APP --> SETTINGS
    APP --> DATABASE
    USER_M --> DATABASE
    PROG_M --> DATABASE
    EXER_M --> DATABASE
    REC_M --> DATABASE
    NOTI_M --> DATABASE
    
    style APP fill:#ffd43b
    style DATABASE fill:#336791
    style EMAIL_S fill:#ff6b6b
```

### 데이터베이스 ERD

```mermaid
erDiagram
    Users ||--o{ Programs : creates
    Users ||--o{ ProgramParticipants : participates
    Users ||--o{ Registrations : registers
    Users ||--o{ WorkoutRecords : records
    Users ||--o{ PersonalGoals : sets
    Users ||--o{ Notifications : receives
    Users ||--o{ PasswordReset : resets
    
    Programs ||--o{ ProgramExercises : contains
    Programs ||--o{ ProgramParticipants : has
    Programs ||--o{ Registrations : receives
    Programs ||--o{ WorkoutRecords : tracks
    Programs ||--o{ PersonalGoals : has
    Programs ||--o{ Notifications : generates
    Programs ||--o{ WorkoutPatterns : defines
    
    ExerciseCategories ||--o{ Exercises : categorizes
    Exercises ||--o{ ProgramExercises : used_in
    Exercises ||--o{ ExerciseSets : contains
    
    WorkoutPatterns ||--o{ ExerciseSets : contains
    
    Users {
        int id PK
        string email UK
        string password_hash
        string name
        string role
        boolean is_active
        datetime created_at
        datetime last_login_at
    }
    
    EmailVerification {
        int id PK
        string email
        string verification_code
        datetime created_at
        datetime expires_at
        boolean is_used
        datetime verified_at
    }
    
    PasswordReset {
        int id PK
        int user_id FK
        string email
        string verification_code
        datetime created_at
        datetime expires_at
        boolean is_used
        datetime verified_at
    }
    
    Programs {
        int id PK
        int creator_id FK
        string title
        text description
        string workout_type
        string target_value
        string difficulty
        int max_participants
        boolean is_open
        datetime created_at
        datetime expires_at
    }
    
    ProgramParticipants {
        int id PK
        int program_id FK
        int user_id FK
        string status
        datetime joined_at
        datetime approved_at
        datetime left_at
    }
    
    Registrations {
        int id PK
        int program_id FK
        int user_id FK
        datetime registered_at
        string result
        boolean completed
    }
    
    PersonalGoals {
        int id PK
        int user_id FK
        int program_id FK
        int target_time
        datetime created_at
        datetime updated_at
    }
    
    WorkoutRecords {
        int id PK
        int program_id FK
        int user_id FK
        int completion_time
        datetime completed_at
        text notes
        boolean is_public
    }
    
    ExerciseCategories {
        int id PK
        string name UK
        text description
        boolean is_active
        datetime created_at
    }
    
    Exercises {
        int id PK
        int category_id FK
        string name
        text description
        boolean is_active
        datetime created_at
    }
    
    ProgramExercises {
        int id PK
        int program_id FK
        int exercise_id FK
        string target_value
        int order_index
        datetime created_at
    }
    
    WorkoutPatterns {
        int id PK
        int program_id FK
        string pattern_type
        int total_rounds
        int time_cap_per_round
        text description
        datetime created_at
    }
    
    ExerciseSets {
        int id PK
        int pattern_id FK
        int exercise_id FK
        int base_reps
        string progression_type
        int progression_value
        int order_index
        datetime created_at
    }
    
    Notifications {
        int id PK
        int user_id FK
        int program_id FK
        string type
        string title
        text message
        boolean is_read
        datetime created_at
    }
```

## 설치 및 실행

### Frontend
```bash
cd frontend
npm install
npm start
```

### Backend
```bash
cd backend
pip install -r requirements.txt
python app.py
```

## 브랜딩

WODYBODY는 크로스핏 운동을 사랑하는 사람들을 위한 피트니스 트래킹 플랫폼입니다.
