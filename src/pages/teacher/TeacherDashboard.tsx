import { useState, useEffect } from "react";
import { BookOpen, Users, ClipboardList, Megaphone, Loader2 } from "lucide-react";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getTeacherDashboardData, getTeacherInfo, type TeacherDashboardData } from "@/services/teacherDashboardService";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";

const TeacherDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TeacherDashboardData | null>(null);
  const [teacherName, setTeacherName] = useState("Teacher");

  useEffect(() => {
    const loadDashboardData = async () => {
      setLoading(true);
      setError(null);

      // Fetch teacher info
      const teacherResult = await getTeacherInfo();
      if (teacherResult.success && teacherResult.data) {
        setTeacherName(teacherResult.data.name || "Teacher");
      }

      // Fetch dashboard data
      const result = await getTeacherDashboardData();
      if (result.success && result.data) {
        setData(result.data);
      } else {
        setError(result.error || "Failed to load dashboard data");
      }

      setLoading(false);
    };

    loadDashboardData();
  }, []);

  const mySubjects = data?.subjects || [];

  return (
    <div>
      <PageHeader 
        title="Teacher Dashboard" 
        description={`Welcome back, ${teacherName}`}
        actions={<ChangePasswordDialog />}
      />

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin" />
            <p>Loading dashboard...</p>
          </div>
        </div>
      ) : error ? (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard
              title="My Subjects"
              value={data?.totalSubjects || 0}
              icon={BookOpen}
              variant="accent"
            />
            <StatCard
              title="Total Students"
              value={data?.totalStudents || 0}
              icon={Users}
              variant="info"
            />
            <StatCard
              title="Announcements"
              value={data?.announcements.length || 0}
              icon={Megaphone}
              variant="warning"
            />
            <StatCard
              title="Classes"
              value={mySubjects.length}
              icon={ClipboardList}
              variant="success"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">My Subjects</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {mySubjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No subjects yet</p>
                ) : (
                  mySubjects.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-secondary/50"
                    >
                      <div>
                        <p className="text-sm font-medium">{sub.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {sub.code} · Semester {sub.semester} · {sub.credits} CR
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold">{sub.enrolledStudents}</p>
                        <p className="text-xs text-muted-foreground">
                          {sub.enrolledStudents === 1 ? "student" : "students"}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Announcements</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data?.announcements && data.announcements.length > 0 ? (
                  data.announcements.map((a) => (
                    <div key={a.id} className="p-3 rounded-lg bg-secondary/50">
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {a.content.slice(0, 80)}
                        {a.content.length > 80 ? "..." : ""}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {new Date(a.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No announcements</p>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};

export default TeacherDashboard;
