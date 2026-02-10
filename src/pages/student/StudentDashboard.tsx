import { Calendar, Award, TrendingUp, Megaphone } from "lucide-react";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { mockMarks, mockAttendance, mockAnnouncements, mockSubjects } from "@/data/mockData";

const StudentDashboard = () => {
  const studentId = "4";
  const myAttendance = mockAttendance.filter((a) => a.studentId === studentId);
  const presentCount = myAttendance.filter((a) => a.status === "present").length;
  const attendanceRate = myAttendance.length > 0 ? Math.round((presentCount / myAttendance.length) * 100) : 0;
  const myMarks = mockMarks.filter((m) => m.studentId === studentId);
  const avgMarks = myMarks.length > 0 ? Math.round(myMarks.reduce((s, m) => s + (m.obtainedMarks / m.maxMarks) * 100, 0) / myMarks.length) : 0;

  return (
    <div>
      <PageHeader title="Student Dashboard" description="Welcome back, Rahul Deshmukh" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Attendance Rate" value={`${attendanceRate}%`} icon={Calendar} variant="accent" />
        <StatCard title="Average Marks" value={`${avgMarks}%`} icon={Award} variant="success" />
        <StatCard title="Subjects" value={3} icon={TrendingUp} variant="info" />
        <StatCard title="Announcements" value={mockAnnouncements.filter((a) => a.targetRole === "student" || a.targetRole === "all").length} icon={Megaphone} variant="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Recent Marks</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {myMarks.slice(0, 4).map((m) => (
              <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div>
                  <p className="text-sm font-medium">{m.subjectName}</p>
                  <p className="text-xs text-muted-foreground">{m.assessmentType}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">{m.obtainedMarks}/{m.maxMarks}</p>
                  <p className="text-xs text-muted-foreground">{Math.round((m.obtainedMarks / m.maxMarks) * 100)}%</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Latest Announcements</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {mockAnnouncements.filter((a) => a.targetRole === "student" || a.targetRole === "all").slice(0, 3).map((a) => (
              <div key={a.id} className="p-3 rounded-lg bg-secondary/50">
                <p className="text-sm font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground mt-1">{a.content.slice(0, 80)}...</p>
                <p className="text-xs text-muted-foreground mt-1">{new Date(a.createdAt).toLocaleDateString()}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentDashboard;
