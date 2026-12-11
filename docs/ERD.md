# ERD v2 — Arabic Institute LMS (MongoDB, 17 collections)

```mermaid
erDiagram
    USER {
        ObjectId _id PK
        string email UK
        string role "student|teacher|admin|founder"
        string timezone
        boolean isLocked
        date nextFeeDueDate
        date lastReminderSentAt
        number requestedLevel
        number confirmedLevel
        number monthlyFee
        object teacherProfile "specialization, modes, monthlySalary(select:false)"
        boolean totpEnabled
        boolean isActive "soft delete"
    }
    SESSION {
        ObjectId _id PK
        ObjectId userId FK
        string sessionId UK
        date lastUsedAt
        date revokedAt
    }
    COURSE {
        ObjectId _id PK
        string category "Live Arabic (phase 1)"
        number level "1-8"
        number fee
        array syllabus "chapters > lessons"
    }
    BATCH_CLASS {
        ObjectId _id PK
        ObjectId courseId FK
        ObjectId teacherId FK
        array students FK
        string zoomMeetingId "select:false"
        object schedule
        array cancelledDates
        array substitutions
    }
    ATTENDANCE {
        ObjectId _id PK
        ObjectId classId FK
        ObjectId userId FK
        string status
        string leaveStatus
        date joinClickAt "hint only"
    }
    ASSIGNMENT {
        ObjectId _id PK
        ObjectId teacherId FK
        string targetType "student|batch"
        ObjectId targetId FK
        array submissions
    }
    PAYMENT {
        ObjectId _id PK
        ObjectId studentId FK
        string forMonth
        string voucherNo UK
        string receiptKey "R2 private"
        string status "Pending|Approved|Rejected"
        string rejectionReason
    }
    BOOK {
        ObjectId _id PK
        ObjectId courseId FK
        string fileKey "R2"
        boolean isPublic
    }
    LECTURE {
        ObjectId _id PK
        string type "sample|recording"
        string videoUrl "YouTube"
        string driveFileId "select:false"
        ObjectId batchId FK
    }
    PROGRESS {
        ObjectId _id PK
        ObjectId studentId FK
        ObjectId courseId FK
        array completedLessons
    }
    NOTIFICATION {
        ObjectId _id PK
        ObjectId userId FK
        string type
        boolean isRead
    }
    SALARY_RECORD {
        ObjectId _id PK
        ObjectId teacherId FK
        string month
        number baseAmount
        number deduction
        string status "Pending|Paid"
    }
    UPCOMING_BATCH {
        ObjectId _id PK
        date startDate
        boolean isActive
    }
    PRE_REGISTRATION {
        ObjectId _id PK
        ObjectId batchId FK
        string phone
        string status
    }
    TEAM_MEMBER {
        ObjectId _id PK
        object bio "en, ur, ar"
        boolean isFounder
    }
    REVIEW_INQUIRY {
        ObjectId _id PK
        ObjectId userId FK "optional"
        string type "Contact|Feedback"
        boolean isApprovedForSite
    }
    SETTING {
        ObjectId _id PK
        string key UK
        mixed value
    }

    USER ||--o{ SESSION : "logins"
    USER ||--o{ BATCH_CLASS : "teaches"
    USER }o--o{ BATCH_CLASS : "enrolled"
    COURSE ||--o{ BATCH_CLASS : "batches"
    COURSE ||--o{ BOOK : "books"
    BATCH_CLASS ||--o{ ATTENDANCE : "per date"
    USER ||--o{ ATTENDANCE : "records"
    USER ||--o{ ASSIGNMENT : "teacher creates"
    BATCH_CLASS |o--o{ ASSIGNMENT : "group target"
    USER ||--o{ PAYMENT : "student pays"
    BATCH_CLASS ||--o{ LECTURE : "recordings"
    USER ||--o{ PROGRESS : "student"
    COURSE ||--o{ PROGRESS : "tracked"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ SALARY_RECORD : "teacher paid"
    UPCOMING_BATCH ||--o{ PRE_REGISTRATION : "interest"
    USER |o--o{ REVIEW_INQUIRY : "optional author"
```

## Lock / fee rules (data par)
- `PAYMENT Approved` -> `USER.isLocked=false`, `nextFeeDueDate += 30 din`.
- Lock **request time** par check hota hai (login, Join Class, stream): `now > nextFeeDueDate + 3 din` AND koi `Pending` payment nahi AND fee approve nahi -> locked.
- Reject grace ke andar: lock nahi, dobara upload; grace ke baad reject: foran lock.
- Roz subah cron-job.org endpoint: grace warning emails (`lastReminderSentAt` se duplicate roka), 48 ghante se Pending receipts ka alert, backup freshness check.
- Lock sirf Zoom Join aur Recordings band karta hai; Dashboard, Attendance, Notifications, Fees khule rehte hain.

## Auth v3 (OTP) ka asar
- `User`: `password` aur reset/verification token fields hata diye. `emailVerified` rahega.
- Naye collections: `Otp` (hashed code, TTL) aur `PendingSignup` (signup token, TTL 30 min). Tafseel `AUTH_OTP_SPEC.md` section 8.
