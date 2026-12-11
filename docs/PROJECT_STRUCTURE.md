# VS Code Folder Schema — Arabic Institute LMS (Phase 1)

Ye final target structure hai. ⚠️ Aap ka maujooda frontend (Vite + React JSX) alag shakl mein ho sakta hai: purani files ko **ek dam move/rename mat karein**. Naye pages naye folders mein banen, aur purani files tab move hon jab AI ko saaf hukum ho (is se imports toot-te hain).

Rules (is tree par):
- Har `.jsx` page/component ke **bilkul saath usi naam ki `.css`** (`Home.jsx` + `Home.css`).
- Plain CSS global hoti hai, isliye **page ki har class ka prefix page ke naam par** (`home-hero`, `fees-table`). Shared styles sirf `styles/aurora-glass.css` mein.
- Server file naam: `camelCase.js`. Client components/pages: `PascalCase.jsx`. Hooks: `useSomething.js`.
- Ek file = ek kaam. Controller patla, kaam service mein.

```
arabic-institute-lms/
├── README.md
├── .gitignore
├── docs/
│   ├── PROJECT_SPEC.md
│   ├── PHASE1_LAUNCH.md
│   ├── WORKFLOW.md
│   ├── API_CONTRACT.md
│   ├── ERD.md
│   ├── MILESTONE_PROMPTS.md
│   ├── PROJECT_STRUCTURE.md          (ye file)
│   ├── TECHNICAL_STANDARDS.md
│   └── RESTORE.md                    (M8 mein)
│
├── shared/
│   └── glossary.json                 # ek hi glossary: client UI + server emails dono isi se
│
├── .github/
│   └── workflows/
│       └── backup.yml                # roz ka encrypted mongodump -> R2
│
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── server.js                     # sirf server start karta hai
│   ├── app.js                        # express app: middleware + routes jodta hai
│   │
│   ├── config/
│   │   ├── env.js                    # .env padhta hai + check karta hai, galat ho to start hi nahi
│   │   ├── db.js                     # MongoDB connection
│   │   ├── cors.js                   # sirf CLIENT_ORIGIN, credentials true
│   │   └── constants.js              # grace din, session ki muddat, file limits, roles, status values
│   │
│   ├── models/                       # 20 models (naam glossary ke mutabiq)
│   │   ├── index.js
│   │   ├── User.js
│   │   ├── Session.js
│   │   ├── Level.js
│   │   ├── Batch.js
│   │   ├── Attendance.js
│   │   ├── Assignment.js
│   │   ├── Progress.js
│   │   ├── Payment.js
│   │   ├── SalaryRecord.js
│   │   ├── Book.js
│   │   ├── SampleLecture.js
│   │   ├── Recording.js
│   │   ├── Notification.js
│   │   ├── UpcomingBatch.js
│   │   ├── AdmissionInquiry.js
│   │   ├── ContactMessage.js
│   │   ├── Review.js
│   │   ├── TeamMember.js
│   │   ├── Setting.js
│   │   └── Counter.js
│   │
│   ├── middleware/
│   │   ├── requestId.js              # har request ko ek ID (error mein dikhti hai)
│   │   ├── requireAuth.js            # cookie + session check
│   │   ├── requireRole.js            # role check (founder > admin)
│   │   ├── requireVerifiedEmail.js
│   │   ├── checkLock.js              # fee lock check (Join Class, Recording)
│   │   ├── requireReauth.js          # X-Reauth (hassas kaam)
│   │   ├── rateLimiter.js
│   │   ├── uploadFile.js             # multer + file type/size check
│   │   ├── validate.js               # request body/query check (validators se)
│   │   ├── notFound.js
│   │   └── errorHandler.js           # sab errors ek hi format mein
│   │
│   ├── controllers/                  # patle: check -> service -> jawab
│   │   ├── authController.js
│   │   ├── publicController.js
│   │   ├── notificationController.js
│   │   ├── student/
│   │   │   ├── dashboardController.js
│   │   │   ├── courseController.js
│   │   │   ├── classController.js
│   │   │   ├── attendanceController.js
│   │   │   ├── recordingController.js
│   │   │   ├── assignmentController.js
│   │   │   └── feeController.js
│   │   ├── teacher/
│   │   │   ├── dashboardController.js
│   │   │   ├── classController.js
│   │   │   ├── attendanceController.js
│   │   │   ├── leaveController.js
│   │   │   ├── progressController.js
│   │   │   ├── assignmentController.js
│   │   │   └── salaryController.js
│   │   ├── admin/
│   │   │   ├── dashboardController.js
│   │   │   ├── studentController.js
│   │   │   ├── teacherController.js
│   │   │   ├── batchController.js
│   │   │   ├── leaveController.js
│   │   │   ├── paymentController.js
│   │   │   ├── levelController.js
│   │   │   ├── bookController.js
│   │   │   ├── sampleLectureController.js
│   │   │   ├── recordingController.js
│   │   │   ├── upcomingBatchController.js
│   │   │   ├── admissionInquiryController.js
│   │   │   ├── teamController.js
│   │   │   ├── reviewController.js
│   │   │   ├── contactMessageController.js
│   │   │   └── settingController.js
│   │   └── founder/
│   │       ├── dashboardController.js
│   │       ├── staffController.js
│   │       └── payrollController.js
│   │
│   ├── routes/                       # sirf URL -> middleware -> controller
│   │   ├── index.js
│   │   ├── authRoutes.js
│   │   ├── publicRoutes.js
│   │   ├── notificationRoutes.js
│   │   ├── studentRoutes.js
│   │   ├── teacherRoutes.js
│   │   ├── adminRoutes.js
│   │   ├── founderRoutes.js
│   │   └── jobRoutes.js
│   │
│   ├── services/                     # asli kaam + bahari services (controller se alag)
│   │   ├── sessionService.js
│   │   ├── totpService.js
│   │   ├── lockService.js            # lock ka faisla ek hi jagah
│   │   ├── paymentService.js         # approve / reject
│   │   ├── voucherService.js         # FV-YYYY-MM-NNNN
│   │   ├── notificationService.js
│   │   ├── mailService.js
│   │   ├── zoomService.js
│   │   ├── driveService.js
│   │   ├── r2Service.js
│   │   └── turnstileService.js
│   │
│   ├── validators/                   # har route ka input check (zod)
│   │   ├── authValidator.js
│   │   ├── studentValidator.js
│   │   ├── teacherValidator.js
│   │   ├── adminValidator.js
│   │   └── founderValidator.js
│   │
│   ├── utils/
│   │   ├── AppError.js               # ek jaisi error class
│   │   ├── asyncHandler.js
│   │   ├── pagination.js
│   │   ├── dates.js                  # Gregorian, UTC <-> timezone
│   │   ├── glossary.js               # server par glossary se lafz (emails ke liye)
│   │   └── fileCheck.js              # magic bytes
│   │
│   ├── jobs/
│   │   ├── dailyJob.js               # POST /api/jobs/daily yahan se sab chalata hai
│   │   ├── graceReminders.js
│   │   ├── pendingAlerts.js          # 48h receipts, 24h leaves
│   │   ├── syncRecordings.js
│   │   └── backupCheck.js
│   │
│   ├── emails/                       # har email ka template (3 zubanen glossary se)
│   │   ├── verificationEmail.js
│   │   ├── passwordResetEmail.js
│   │   ├── receiptApprovedEmail.js
│   │   ├── receiptRejectedEmail.js
│   │   └── feeWarningEmail.js
│   │
│   ├── seed/
│   │   └── seedFounder.js
│   └── tests/                        # acceptance tests (MILESTONE_PROMPTS ke mutabiq)
│
└── client/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    ├── .env.example
    ├── public/                       # favicon, images
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── App.css
        │
        ├── routes/
        │   ├── AppRoutes.jsx
        │   └── ProtectedRoute.jsx    # role ke hisab se redirect
        │
        ├── layouts/
        │   ├── PublicLayout.jsx      + PublicLayout.css     # navbar + footer + WhatsApp
        │   └── PortalLayout.jsx      + PortalLayout.css     # sidebar / drawer / bottom bar
        │
        ├── pages/
        │   ├── public/
        │   │   ├── Home.jsx                + Home.css
        │   │   ├── AboutInstitute.jsx      + AboutInstitute.css
        │   │   ├── AboutTeam.jsx           + AboutTeam.css
        │   │   ├── AboutFounder.jsx        + AboutFounder.css
        │   │   ├── StudentSuccess.jsx      + StudentSuccess.css
        │   │   ├── Courses.jsx             + Courses.css
        │   │   ├── SampleLectures.jsx      + SampleLectures.css
        │   │   ├── Contact.jsx             + Contact.css
        │   │   ├── Login.jsx               + Login.css
        │   │   ├── SignUp.jsx              + SignUp.css
        │   │   ├── VerifyEmail.jsx         + VerifyEmail.css
        │   │   ├── ForgotPassword.jsx      + ForgotPassword.css
        │   │   ├── ResetPassword.jsx       + ResetPassword.css
        │   │   ├── AdminLogin.jsx          + AdminLogin.css
        │   │   └── NotFound.jsx            + NotFound.css
        │   ├── student/
        │   │   ├── Dashboard.jsx           + Dashboard.css
        │   │   ├── MyCourse.jsx            + MyCourse.css
        │   │   ├── MyClasses.jsx           + MyClasses.css
        │   │   ├── Attendance.jsx          + Attendance.css
        │   │   ├── Recordings.jsx          + Recordings.css
        │   │   ├── Assignments.jsx         + Assignments.css
        │   │   ├── Fees.jsx                + Fees.css
        │   │   ├── FeeVoucher.jsx          + FeeVoucher.css      # print-friendly
        │   │   ├── Notifications.jsx       + Notifications.css
        │   │   └── Settings.jsx            + Settings.css
        │   ├── teacher/
        │   │   ├── Dashboard.jsx           + Dashboard.css
        │   │   ├── Classes.jsx             + Classes.css
        │   │   ├── Roster.jsx              + Roster.css
        │   │   ├── Attendance.jsx          + Attendance.css
        │   │   ├── LeaveRequests.jsx       + LeaveRequests.css
        │   │   ├── Progress.jsx            + Progress.css
        │   │   ├── Assignments.jsx         + Assignments.css
        │   │   ├── Salary.jsx              + Salary.css
        │   │   ├── SalarySlip.jsx          + SalarySlip.css      # print-friendly
        │   │   ├── Notifications.jsx       + Notifications.css
        │   │   └── Settings.jsx            + Settings.css
        │   ├── admin/
        │   │   ├── Dashboard.jsx           + Dashboard.css
        │   │   ├── Students.jsx            + Students.css
        │   │   ├── Teachers.jsx            + Teachers.css
        │   │   ├── Batches.jsx             + Batches.css
        │   │   ├── Leaves.jsx              + Leaves.css
        │   │   ├── Payments.jsx            + Payments.css
        │   │   ├── Levels.jsx              + Levels.css          # syllabus bhi yahin
        │   │   ├── Books.jsx               + Books.css
        │   │   ├── SampleLectures.jsx      + SampleLectures.css
        │   │   ├── Recordings.jsx          + Recordings.css
        │   │   ├── UpcomingBatches.jsx     + UpcomingBatches.css
        │   │   ├── AdmissionInquiries.jsx  + AdmissionInquiries.css
        │   │   ├── Team.jsx                + Team.css
        │   │   ├── Reviews.jsx             + Reviews.css
        │   │   ├── ContactMessages.jsx     + ContactMessages.css
        │   │   └── Settings.jsx            + Settings.css        # Active Devices bhi
        │   └── founder/
        │       ├── Dashboard.jsx           + Dashboard.css
        │       ├── Payroll.jsx             + Payroll.css
        │       ├── StaffAccounts.jsx       + StaffAccounts.css
        │       └── Settings.jsx            + Settings.css        # Active Devices bhi
        │
        ├── components/
        │   ├── common/                     # Button, Modal, Table, StatusBadge, Banner, Loader, EmptyState
        │   │   ├── Button.jsx + Button.css
        │   │   ├── Modal.jsx + Modal.css
        │   │   ├── DataTable.jsx + DataTable.css
        │   │   ├── StatusBadge.jsx + StatusBadge.css
        │   │   ├── Banner.jsx + Banner.css
        │   │   ├── Loader.jsx + Loader.css
        │   │   └── ReauthModal.jsx + ReauthModal.css
        │   ├── forms/
        │   │   ├── AdmissionInquiryModal.jsx + AdmissionInquiryModal.css
        │   │   └── FileUpload.jsx + FileUpload.css
        │   ├── layout/
        │   │   ├── Navbar.jsx + Navbar.css
        │   │   ├── Footer.jsx + Footer.css
        │   │   ├── LanguageSelector.jsx + LanguageSelector.css
        │   │   ├── ThemeToggle.jsx + ThemeToggle.css
        │   │   ├── SearchBar.jsx + SearchBar.css
        │   │   ├── Sidebar.jsx + Sidebar.css
        │   │   └── NotificationBell.jsx + NotificationBell.css
        │   └── video/
        │       └── RecordingPlayer.jsx + RecordingPlayer.css   # watermark overlay
        │
        ├── context/
        │   ├── AuthContext.jsx
        │   ├── LanguageContext.jsx
        │   └── ThemeContext.jsx
        │
        ├── hooks/
        │   ├── useReveal.js                # scroll animation (re-trigger)
        │   ├── useAuth.js
        │   ├── useApi.js
        │   └── useTranslate.js             # glossary key + gender se sahi lafz
        │
        ├── services/                       # server se baat (fetch + credentials:'include')
        │   ├── api.js                      # ek hi wrapper, ek hi error format
        │   ├── authService.js
        │   ├── studentService.js
        │   ├── teacherService.js
        │   ├── adminService.js
        │   ├── founderService.js
        │   └── publicService.js
        │
        ├── i18n/                           # maujooda en/ur/ar files waise hi; glossary shared/ se judti hai
        │   └── index.js
        │
        ├── styles/
        │   └── aurora-glass.css            # shared tokens + classes
        │
        └── utils/
            ├── formatDate.js               # Gregorian, latn digits
            ├── formatMoney.js              # Rs 12,000 / روپے / روبية باكستانية
            └── normalizeText.js            # search: harakat hatao, ي/ی ك/ک ه/ہ ek jaise
```
