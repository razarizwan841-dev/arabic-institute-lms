import { Routes, Route, Navigate } from 'react-router-dom';
import { PublicLayout } from '../layouts/PublicLayout';
import { Home } from '../pages/public/Home';
import { Contact } from '../pages/public/Contact';
import { Courses } from '../pages/public/Courses';
import { Login } from '../pages/public/Login';
import { SignUp } from '../pages/public/SignUp';
import { AboutInstitute } from '../pages/public/AboutInstitute';
import { SampleLectures } from '../pages/public/SampleLectures';
import { StudentSuccess } from '../pages/public/StudentSuccess';
import { Admission } from '../pages/public/Admission';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { StudentDashboard } from '../pages/student/StudentDashboard';
import { AdminDashboard } from '../pages/admin/AdminDashboard';
import { AdminStudents } from '../pages/admin/AdminStudents';
import { AdminPayments } from '../pages/admin/AdminPayments';
import { AdminTeachers } from '../pages/admin/AdminTeachers';
import { FounderDashboard } from '../pages/founder/FounderDashboard';
import { FounderAdmins } from '../pages/founder/FounderAdmins';
import { TeacherDashboard } from '../pages/teacher/TeacherDashboard';
import { TeacherNotify } from '../pages/teacher/TeacherNotify';
import { TeacherAssignments } from '../pages/teacher/TeacherAssignments';
import { TeacherSubmissions } from '../pages/teacher/TeacherSubmissions';
import { TeacherAttendance } from '../pages/teacher/TeacherAttendance';
import { TeacherLeaves } from '../pages/teacher/TeacherLeaves';
import { TeacherMyAttendance } from '../pages/teacher/TeacherMyAttendance';
import { TeacherRecordings } from '../pages/teacher/TeacherRecordings';
import { TeacherSalary } from '../pages/teacher/TeacherSalary';
import { TeacherBatches } from '../pages/teacher/TeacherBatches';
import { TeacherStudents } from '../pages/teacher/TeacherStudents';
import { TeacherBooks } from '../pages/teacher/TeacherBooks';
import { TeacherBatchStudents } from '../pages/teacher/TeacherBatchStudents';
import { StudentAssignments } from '../pages/student/StudentAssignments';
import { StudentAttendance } from '../pages/student/StudentAttendance';
import { StudentLeaves } from '../pages/student/StudentLeaves';
import { StudentLectures } from '../pages/student/StudentLectures';
import { StudentBooks } from '../pages/student/StudentBooks';
import { StudentFees } from '../pages/student/StudentFees';
import { AdminLeaves } from '../pages/admin/AdminLeaves';
import { AdminAttendance } from '../pages/admin/AdminAttendance';
import { AdminRecordings } from '../pages/admin/AdminRecordings';
import { AdminBooks } from '../pages/admin/AdminBooks';
import { AdminContactMessages } from '../pages/admin/AdminContactMessages';
import { AdminReviews } from '../pages/admin/AdminReviews';
import { AdminSettings } from '../pages/admin/AdminSettings';
import { AdminAdmissionInquiries } from '../pages/admin/AdminAdmissionInquiries';
import { AdminUpcomingBatches } from '../pages/admin/AdminUpcomingBatches';
import { AdminBatches } from '../pages/admin/AdminBatches';
import { AdminTeamMembers } from '../pages/admin/AdminTeamMembers';
import { AdminNotifications } from '../pages/admin/AdminNotifications';
import { FounderPayroll } from '../pages/founder/FounderPayroll';
import { NotFound } from '../pages/public/NotFound';

const AppRoutes = () => {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/about" element={<AboutInstitute />} />
        <Route path="/sample-lectures" element={<SampleLectures />} />
        <Route path="/student-success" element={<StudentSuccess />} />
        <Route path="/admission" element={<Admission />} />

        {/* Teacher routes (BELL-T1 – navbar layout) */}
        <Route
          path="/teacher"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/notify"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherNotify />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/assignments"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherAssignments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/assignments/:id"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherSubmissions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/attendance"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherAttendance />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/leaves"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/my-attendance"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherMyAttendance />
            </ProtectedRoute>
          }
        />
        <Route path="/teacher/my-leave" element={<Navigate to="/teacher/my-attendance#leave" replace />} />
        <Route
          path="/teacher/recordings"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherRecordings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/salary"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherSalary />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/batches"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherBatches />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/students"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherStudents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/students/batch/:id"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherBatchStudents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/teacher/books"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherBooks />
            </ProtectedRoute>
          }
        />

        {/* Admin routes (BELL-T1 – navbar layout) */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/students"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminStudents />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/payments"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminPayments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/teachers"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminTeachers />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/leaves"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/attendance"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminAttendance />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/recordings"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminRecordings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/books"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminBooks />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/contact-messages"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminContactMessages />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/reviews"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminReviews />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/admission-inquiries"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminAdmissionInquiries />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/batches"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminBatches />
            </ProtectedRoute>
          }
        />
        {/* STEP BATCH-EDIT-SHEET – edit ab /admin/batches ki sheet mein;
            purane link redirect taur par wahi page par (koi link na toote) */}
        <Route
          path="/admin/batches/:id/edit"
          element={<Navigate to="/admin/batches" replace />}
        />
        <Route
          path="/admin/upcoming-batches"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminUpcomingBatches />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/team-members"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminTeamMembers />
            </ProtectedRoute>
          }
        />
        {/* NOTIF-UI – create + sent list ek hi page par (purane routes redirect) */}
        <Route
          path="/admin/notifications"
          element={
            <ProtectedRoute roles={['admin', 'founder']} unauth="notfound">
              <AdminNotifications />
            </ProtectedRoute>
          }
        />
        <Route path="/admin/notify" element={<Navigate to="/admin/notifications" replace />} />
        <Route
          path="/admin/sent-notifications"
          element={<Navigate to="/admin/notifications" replace />}
        />

        {/* Founder routes (BELL-T1 – navbar layout) */}
        <Route
          path="/founder"
          element={
            <ProtectedRoute roles={['founder']} unauth="notfound">
              <FounderDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/founder/admins"
          element={
            <ProtectedRoute roles={['founder']} unauth="notfound">
              <FounderAdmins />
            </ProtectedRoute>
          }
        />
        <Route
          path="/founder/staff"
          element={<Navigate to="/founder/admins" replace />}
        />
        <Route
          path="/founder/payroll"
          element={
            <ProtectedRoute roles={['founder']} unauth="notfound">
              <FounderPayroll />
            </ProtectedRoute>
          }
        />

        {/* Student routes (UX-S1 – portal navbar layout; paths/API same) */}
        <Route
          path="/student"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/assignments"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentAssignments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/attendance"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentAttendance />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/leaves"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentLeaves />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/lectures"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentLectures />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/books"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentBooks />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/fees"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentFees />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
};

export { AppRoutes };
