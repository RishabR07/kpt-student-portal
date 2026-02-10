import PageHeader from "@/components/PageHeader";
import StatCard from "@/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, BookOpen, ClipboardList } from "lucide-react";

const AdminAnalytics = () => (
  <div>
    <PageHeader title="System Analytics" description="Institutional performance and data insights" />

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <StatCard title="Avg Attendance" value="87.5%" icon={ClipboardList} variant="accent" />
      <StatCard title="Pass Rate" value="92%" icon={TrendingUp} variant="success" />
      <StatCard title="Active Courses" value="12" icon={BookOpen} variant="info" />
      <StatCard title="Total Enrollment" value="340" icon={Users} variant="warning" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader><CardTitle className="text-base">Attendance Trends</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { month: "January", rate: 89 },
              { month: "February", rate: 87 },
              { month: "December", rate: 84 },
              { month: "November", rate: 91 },
            ].map((m) => (
              <div key={m.month} className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground w-24">{m.month}</span>
                <div className="flex-1 bg-secondary rounded-full h-2.5">
                  <div className="bg-accent rounded-full h-2.5 transition-all" style={{ width: `${m.rate}%` }} />
                </div>
                <span className="text-sm font-medium w-12 text-right">{m.rate}%</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Department Performance</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { dept: "Computer Science", avg: 78, students: 45 },
              { dept: "Electronics", avg: 74, students: 38 },
              { dept: "Mechanical", avg: 72, students: 42 },
            ].map((d) => (
              <div key={d.dept} className="p-3 rounded-lg bg-secondary/50 flex justify-between items-center">
                <div>
                  <p className="text-sm font-medium">{d.dept}</p>
                  <p className="text-xs text-muted-foreground">{d.students} students</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold">{d.avg}%</p>
                  <p className="text-xs text-muted-foreground">avg marks</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
);

export default AdminAnalytics;
