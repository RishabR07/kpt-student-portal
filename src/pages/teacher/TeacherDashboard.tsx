import { BookOpen, Users, ClipboardList, Megaphone } from "lucide-react";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { mockSubjects, mockAnnouncements } from "@/data/mockData";

const TeacherDashboard = () => {
  const mySubjects = mockSubjects.filter((s) => s.teacherId === "2");

  return (
    <div>
      <PageHeader title="Teacher Dashboard" description="Welcome back, Prof. Anita Sharma" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="My Subjects" value={mySubjects.length} icon={BookOpen} variant="accent" />
        <StatCard title="Total Students" value={mySubjects.reduce((s, sub) => s + sub.enrolledStudents, 0)} icon={Users} variant="info" />
        <StatCard title="Today's Classes" value={2} icon={ClipboardList} variant="success" />
        <StatCard title="Announcements" value={1} icon={Megaphone} variant="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">My Subjects</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {mySubjects.map((sub) => (
              <div key={sub.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div>
                  <p className="text-sm font-medium">{sub.name}</p>
                  <p className="text-xs text-muted-foreground">{sub.code} · Semester {sub.semester}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold">{sub.enrolledStudents}</p>
                  <p className="text-xs text-muted-foreground">students</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Recent Announcements</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {mockAnnouncements.filter((a) => a.authorId === "2" || a.targetRole === "teacher" || a.targetRole === "all").slice(0, 3).map((a) => (
              <div key={a.id} className="p-3 rounded-lg bg-secondary/50">
                <p className="text-sm font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground mt-1">{a.content.slice(0, 80)}...</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default TeacherDashboard;
