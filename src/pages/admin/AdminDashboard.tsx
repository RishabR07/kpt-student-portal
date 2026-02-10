import { Users, ClipboardList, GraduationCap, BookOpen, TrendingUp, AlertCircle } from "lucide-react";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { mockUsers, mockStudents, mockSubjects, mockAnnouncements } from "@/data/mockData";

const AdminDashboard = () => {
  const totalStudents = mockStudents.length;
  const totalTeachers = mockUsers.filter((u) => u.role === "teacher").length;
  const totalSubjects = mockSubjects.length;

  return (
    <div>
      <PageHeader title="Admin Dashboard" description="Overview of institutional data and analytics" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Students" value={totalStudents} icon={GraduationCap} variant="accent" trend={{ value: 12, positive: true }} />
        <StatCard title="Total Teachers" value={totalTeachers} icon={Users} variant="info" description="Across all departments" />
        <StatCard title="Active Subjects" value={totalSubjects} icon={BookOpen} variant="success" />
        <StatCard title="Attendance Rate" value="87.5%" icon={ClipboardList} variant="warning" trend={{ value: 2.3, positive: true }} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Announcements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {mockAnnouncements.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50">
                <AlertCircle className="h-4 w-4 text-accent mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{a.authorName} · {new Date(a.createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Department Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {["Computer Science", "Electronics"].map((dept) => {
              const count = mockStudents.filter((s) => s.department === dept).length;
              const subjects = mockSubjects.filter((s) => s.department === dept).length;
              return (
                <div key={dept} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                  <div>
                    <p className="text-sm font-medium">{dept}</p>
                    <p className="text-xs text-muted-foreground">{subjects} subjects</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{count}</p>
                    <p className="text-xs text-muted-foreground">students</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
