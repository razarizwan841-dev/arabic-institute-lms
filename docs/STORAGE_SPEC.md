# Storage Spec: Tasveeron aur Files ka Upload (direct upload)

Ye file upload ka single source of truth hai. Server par koi file nahi guzarti, sirf chhote signature ya presigned URL requests jaati hain.

## 1. Faisle (confirmed)
- **Public tasveerein** (Hero, Team, Founder, Lecture/Sample thumbnail, Books ka cover): **Cloudinary**, browser se direct, **signed upload**.
- **Private files** (fee receipts, assignment files, salary slips, books PDF jo sirf students ke liye hain): **Cloudflare R2**, browser se direct, **presigned URL**.
- **Backups** (mongodump): R2 private bucket, GitHub Actions se (pehle jaisa).
- **Book PDF (Phase 1): R2, sirf students ke liye.** Public books Phase 2 mein Cloudinary par.

## 1a. Security (data leak se bachao)
- **Private files kabhi public URL par nahi.** Sirf presigned URL (5 minute), jo sirf owner (ya Admin/Founder) ke liye banta hai.
- **Public (Cloudinary) mein sirf wahi cheez jo sab ko dikhni ho** (tasveer, cover). Receipt, slip, assignment, book PDF kabhi Cloudinary par nahi.
- **Object keys random hon** (UUID), naam ya user ID se nahi. Key guess nahi ho sakti.
- **Download link ka sab se bara khatra:** presigned URL share ho jaye to 5 minute tak koi bhi use kar sakta hai. Isliye TTL chhota (5 min) aur har link sirf ek file ka.
- **Book PDF ka download:** student ko presigned URL, par PDF browser mein dikhayein (download button bhi sirf Admin ke liye). Phase 2 se pehle ye 'sirf dekhne' ke liye hai, mukammal DRM nahi.
- **Cloudinary signed upload:** unsigned preset kabhi nahi. Signature 5 minute ka, aur folder/format tay.
- **Cloudinary delivery:** private/authenticated type use ho sake to wo (public nahi); public tasveer ke liye bhi 'signed delivery' ki zaroorat nahi.
- **Logs mein URL ya key nahi.** Presigned URL aur signed upload params kabhi log nahi hote.
- **CORS:** R2 bucket par sirf apna frontend domain allowed.
- **Virus/fake file:** magic bytes ki background check (confirm ke baad).
- **Admin/Founder ke downloads** bhi log hon (kis ne kaun si file dekhi, kab).
- Server par file ka bojh nahi: server sirf signature/presigned URL banata hai aur database mein URL/key save karta hai.

## 2. Public tasveer (Cloudinary) ka flow
1. Frontend `POST /api/uploads/cloudinary/sign` bhejta hai `{purpose}` ke saath (`team_photo`, `hero`, `lecture_thumb`, `book_cover`).
2. Backend `purpose` ke hisaab se folder, allowed formats (jpg, png, webp), max size, aur 5 minute ki expiry tay karke signature banata hai.
3. Frontend Cloudinary par seedha upload karta hai (signature ke saath). Unsigned preset **nahi**.
4. Frontend backend ko `{url, publicId}` bhejta hai (`POST /api/admin/team` waghera).
5. Backend check karta hai ke `publicId` usi folder ka hai jo purpose ke liye tay tha. Ghalat hone par save nahi.

Hadd (Cloudinary upload): tasveer 5 MB, PDF book cover nahi. Frontend upload se pehle chhoti karta hai (1600px, quality 80%).

## 3. Private file (R2) ka flow
1. Frontend `POST /api/uploads/presign` bhejta hai `{purpose, mime, sizeBytes}` ke saath (`receipt`, `assignment_submission`, `salary_slip`, `book_pdf`).
2. Backend role aur ownership check karta hai, phir presigned PUT URL banata hai (5 minute, sirf ek object key, `Content-Type` aur `Content-Length` tay).
3. Frontend URL par seedha upload karta hai.
4. Frontend `POST /api/uploads/confirm {key, purpose}` bhejta hai.
5. Backend object ka `HEAD` check karta hai (size, type). Phir **background job** `magic bytes` check karti hai (`file-type`). Galat file mili to object delete, record `rejected`.
6. Record `ready` hota hai, aur Payment/Assignment ke saath key save hoti hai.

Hadd: receipt 5 MB (JPG, PNG, PDF). Assignment 5 MB. Book PDF **100 MB** (`BOOK_MAX_MB`, sirf Admin).

### 3a. Books ka flow (R2-S1, alag se)
1. Admin `POST /api/admin/books/presign {levelId,title,isPublic,sizeBytes}` bhejta hai.
2. Backend role check + **gate**: storage (sum of `status: ready` aur `!isHidden` books) aur Class A ops. 80% par warning, 90% par naya upload band (`403 STORAGE_BLOCKED` ya `429 UPLOAD_LIMIT_REACHED`). 100 MB se bari file `413`.
3. Backend presigned **PUT** URL deta hai (300s, `Content-Type: application/pdf`, `Content-Length` tay) aur Class A counter `+1`.
4. Browser **seedha R2** par PUT karta hai (XHR progress ke saath). Server par file nahi guzarti.
5. Admin `POST /api/admin/books/confirm {uploadKey,levelId,title,isPublic}` bhejta hai.
6. Backend `HEAD` check karta hai (size, type), phir Book record `status: uploading` banati hai, phir **magic bytes** (`%PDF-`) check hoti hai:
   - sahi -> `status: ready`, Class A `+1`.
   - galat -> `status: rejected`, object R2 se delete, `422 FILE_REJECTED`.
7. Download: student `GET /api/student/books/:id/download` -> `status: ready` + `!isHidden` + (apni level ya public) + **Class B gate** (90% par `429 SIGNED_URL_PAUSED`) -> presigned GET URL (300s, max 600s). Response sirf `{url}` — `fileKey` kabhi nahi.
8. Admin `DELETE /api/admin/books/:id` -> R2 `deleteObject` -> DB delete. **Delete hamesha allowed** (koi gate nahi), Class A `+1`.
9. Hide alag se: `PATCH /api/admin/books/:id/hidden {isHidden}` (status se mukhtalif).

## 4. Dekhna (download) ka flow
- Private file: `GET /api/.../:id/file-url` -> role aur ownership check -> presigned GET URL (5 minute). Student sirf apni file dekhe.
- Public: seedha Cloudinary URL (CDN), koi check nahi.
- Recording (video) stream ka flow alag hai (`AUTH_OTP_SPEC` nahi, `API_CONTRACT.md` section 3 mein `/student/recordings/:id/stream`).

## 5. Limits aur guards
- Cloudinary: free plan ki storage aur bandwidth limit launch se pehle check karein.
- R2 free tier (`usageService.js`, founder `GET /api/founder/storage` se dekha jata hai):
  - **Storage:** `sum(fileSize)` jahan `status: ready` aur `!isHidden` -> `R2_FREE_STORAGE_GB` (default 10 GB).
  - **Class A (operations):** har successful presign/confirm/delete par `Counter` ka atomic `$inc`, mahine ka key. Free `R2_CLASS_A_FREE` = 1,000,000/mahina.
  - **Class B (signed GET URL issuance):** har download par atomic `$inc`, roz ka key. Free `R2_CLASS_B_FREE` = 10,000,000/din. (Founder card ka `source: cloudflare-verify` — anka Cloudflare dashboard se milta hai.)
  - **Gates:** >= `R2_WARN_PERCENT` (80) par warning, >= `R2_BLOCK_PERCENT` (90) par naya upload band. **Delete hamesha allowed.** Class B block par download `429 SIGNED_URL_PAUSED`.
- Har upload request par rate limit (per user per hour).
- Presign request sirf logged-in admin/founder ke liye.
- Ek user ki pending uploads ki ginti limit (jaise 10).

## 6. Database
- `Payment.receiptKey` (R2), `Assignment.submissions[].fileKey` (R2), `Book.fileKey` (R2).
- Public: `TeamMember.photo: {url, publicId}`, `SampleLecture.thumbnail: {url, publicId}`, `Setting` mein hero image.
- File ka status: `uploading`, `ready`, `rejected` (R2 files ke liye).
- **Book (R2-S1):** `status` enum `uploading | ready | rejected`, default `ready` (purane records/tests na tootein); `isHidden` boolean default `false` (hide = alag cheez, status nahi); `uploadedBy` ObjectId -> `User` (legacy ke liye optional). Index: `{levelId:1}` aur `{status:1, isHidden:1}`.

## 7. Env variables (naye)
```
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_FOLDER_PREFIX=institute
R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_UPLOADS (purane, wahi)
R2_PRESIGN_TTL_SECONDS=300

# R2-S1 – free-tier limits (defaults; R2 creds optional hain, bina creds ke mock mode)
R2_FREE_STORAGE_GB=10
R2_CLASS_A_FREE=1000000
R2_CLASS_B_FREE=10000000
R2_WARN_PERCENT=80
R2_BLOCK_PERCENT=90
BOOK_MAX_MB=100
```
Frontend ke liye sirf `VITE_CLOUDINARY_CLOUD_NAME` (secret nahi).

## 8. Errors (naye)
| HTTP | code | Kab |
|---|---|---|
| 400 | `FILE_TYPE_NOT_ALLOWED` | Ghalat type |
| 413 | `FILE_TOO_LARGE` | Hadd se bari (books: `BOOK_MAX_MB` = 100) |
| 403 | `FILE_NOT_OWNED` | Dusre ki file |
| 403 | `STORAGE_BLOCKED` | Storage >= 90% (naya upload band) |
| 415 | `FILE_TYPE_NOT_ALLOWED` | HEAD content-type PDF nahi |
| 422 | `FILE_REJECTED` | Magic bytes galat (confirm ke baad) |
| 429 | `UPLOAD_LIMIT_REACHED` | Class A ops >= 90% |
| 429 | `SIGNED_URL_PAUSED` | Class B issuance >= 90% (download band) |

## 9. Khule sawal
1. Cloudinary free plan ki limits (storage aur bandwidth) launch se pehle check karein.
2. ✅ **Book PDF: abhi sirf students ke liye, R2 mein (presigned URL).** Public books Phase 2 mein Cloudinary par.
