import { Users, ClipboardList, GraduationCap, BookOpen, AlertCircle } from "lucide-react";
import { useEffect, useState } from "react";
import StatCard from "@/components/StatCard";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getAdminDashboardData,
  type AdminDashboardData,
} from "@/services/adminDashboardService";

const AdminDashboard = () => {
  const [stats, setStats] = useState<AdminDashboardData["stats"]>({
    totalStudents: 0,
    totalTeachers: 0,
    totalSubjects: 0,
    attendanceRate: 0,
  });
  const [announcements, setAnnouncements] = useState<AdminDashboardData["announcements"]>([]);
  const [departments, setDepartments] = useState<AdminDashboardData["departments"]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);

        const result = await getAdminDashboardData();

        if (!result.success || !result.data) {
          throw new Error(result.error || "Failed to fetch dashboard data");
        }

        setStats(result.data.stats);
        setAnnouncements(result.data.announcements);
        setDepartments(result.data.departments);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
        setError(error instanceof Error ? error.message : "Failed to fetch dashboard data");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Admin Dashboard" description="Overview of institutional data and analytics" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <PageHeader title="Admin Dashboard" description="Overview of institutional data and analytics" />
        <p className="text-muted-foreground mt-4">{error}</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Admin Dashboard" description="Overview of institutional data and analytics" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Students" value={stats.totalStudents} icon={GraduationCap} variant="accent" />
        <StatCard title="Total Teachers" value={stats.totalTeachers} icon={Users} variant="info" description="Across all departments" />
        <StatCard title="Active Subjects" value={stats.totalSubjects} icon={BookOpen} variant="success" />
        <StatCard title="Attendance Rate" value={`${stats.attendanceRate}%`} icon={ClipboardList} variant="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Announcements</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {announcements.length > 0 ? (
              announcements.map((announcement) => (
                <div key={announcement.id} className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50">
                  <AlertCircle className="h-4 w-4 text-accent mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium">{announcement.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {announcement.author_name} - {new Date(announcement.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No announcements available</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Department Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {departments.length > 0 ? (
              departments.map((dept) => (
                <div key={dept.department} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                  <div>
                    <p className="text-sm font-medium">{dept.department}</p>
                    <p className="text-xs text-muted-foreground">{dept.subjectCount} subjects</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{dept.studentCount}</p>
                    <p className="text-xs text-muted-foreground">students</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No department data available</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
