import { Calendar, Award, TrendingUp, Megaphone } from "lucide-react";
import { useState, useEffect } from "react";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { fetchStudentDashboardData, type StudentData } from "@/services/studentService";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";

const StudentDashboard = () => {
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadDashboardData = async () => {
      if (!user) return;

      try {
        setLoading(true);
        setError(null);
        const data = await fetchStudentDashboardData(user);
        setDashboardData(data);
      } catch (err) {
        console.error("Failed to load dashboard data:", err);
        setError("Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [user]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 bg-muted animate-pulse rounded" />
          <div className="h-64 bg-muted animate-pulse rounded" />
        </div>
      </div>
    );
  }

  if (error || !dashboardData) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">{error || "No data available"}</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader 
        title="Student Dashboard" 
        description={`Welcome back, ${user?.name}`}
        actions={<ChangePasswordDialog />}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Attendance Rate" value={`${dashboardData.attendanceRate}%`} icon={Calendar} variant="accent" />
        <StatCard title="Average Marks" value={`${dashboardData.averageMarks}%`} icon={Award} variant="success" />
        <StatCard title="Subjects" value={dashboardData.subjectsCount} icon={TrendingUp} variant="info" />
        <StatCard title="Announcements" value={dashboardData.announcementsCount} icon={Megaphone} variant="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Recent Marks</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {dashboardData.recentMarks.length > 0 ? (
              dashboardData.recentMarks.map((m) => (
                <div key={m.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                  <div>
                    <p className="text-sm font-medium">{m.subjectName}</p>
                    <p className="text-xs text-muted-foreground">{m.assessmentType}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{m.obtainedMarks}/{m.maxMarks}</p>
                    <p className="text-xs text-muted-foreground">{m.percentage}%</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No marks data available</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Latest Announcements</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {dashboardData.latestAnnouncements.length > 0 ? (
              dashboardData.latestAnnouncements.map((a) => (
                <div key={a.id} className="p-3 rounded-lg bg-secondary/50">
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">{a.content.slice(0, 80)}...</p>
                  <p className="text-xs text-muted-foreground mt-1">{new Date(a.createdAt).toLocaleDateString()}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No announcements available</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentDashboard;
