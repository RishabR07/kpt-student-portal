import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, BookOpen, ClipboardList, Loader2 } from "lucide-react";
import { fetchAnalyticsData, type AnalyticsData } from "@/services/analyticsService";
import { Alert, AlertDescription } from "@/components/ui/alert";

const AdminAnalytics = () => {
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadAnalyticsData = async () => {
      try {
        setLoading(true);
        setError(null);
        const result = await fetchAnalyticsData();

        if (result.success && result.data) {
          setAnalyticsData(result.data);
        } else {
          setError(result.message || "Failed to load analytics data");
        }
      } catch (err) {
        console.error("Failed to load analytics data:", err);
        setError("An unexpected error occurred");
      } finally {
        setLoading(false);
      }
    };

    loadAnalyticsData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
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

  if (error || !analyticsData) {
    return (
      <div>
        <PageHeader title="System Analytics" description="Institutional performance and data insights" />
        <div className="text-center py-12">
          {error ? (
            <Alert variant="destructive" className="max-w-md mx-auto">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : (
            <p className="text-muted-foreground">No analytics data available</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="System Analytics" description="Institutional performance and data insights" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Avg Attendance" value={`${analyticsData.avgAttendance}%`} icon={ClipboardList} variant="accent" />
        <StatCard title="Pass Rate" value={`${analyticsData.passRate}%`} icon={TrendingUp} variant="success" />
        <StatCard title="Active Courses" value={analyticsData.activeCourses} icon={BookOpen} variant="info" />
        <StatCard title="Total Enrollment" value={analyticsData.totalEnrollment} icon={Users} variant="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-base">Attendance Trends</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {analyticsData.attendanceTrends.length > 0 ? (
                analyticsData.attendanceTrends.map((trend) => (
                  <div key={trend.month} className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground w-24">{trend.month}</span>
                    <div className="flex-1 bg-secondary rounded-full h-2.5">
                      <div 
                        className="bg-accent rounded-full h-2.5 transition-all" 
                        style={{ width: `${trend.rate}%` }} 
                      />
                    </div>
                    <span className="text-sm font-medium w-12 text-right">{trend.rate}%</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">No attendance data available</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Department Performance</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {analyticsData.departmentPerformance.length > 0 ? (
                analyticsData.departmentPerformance.map((dept) => (
                  <div key={dept.dept} className="p-3 rounded-lg bg-secondary/50 flex justify-between items-center">
                    <div>
                      <p className="text-sm font-medium">{dept.dept}</p>
                      <p className="text-xs text-muted-foreground">{dept.students} students</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold">{dept.avg}%</p>
                      <p className="text-xs text-muted-foreground">avg marks</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">No department data available</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminAnalytics;
