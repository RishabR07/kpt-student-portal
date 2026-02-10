import PageHeader from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { mockAnnouncements } from "@/data/mockData";
import { Bell } from "lucide-react";

const StudentAnnouncements = () => {
  const announcements = mockAnnouncements.filter((a) => a.targetRole === "student" || a.targetRole === "all");

  return (
    <div>
      <PageHeader title="Announcements" description="Stay updated with the latest notices" />

      <div className="space-y-3">
        {announcements.map((a) => (
          <Card key={a.id} className="hover:shadow-md transition-shadow">
            <CardContent className="pt-5">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-accent/10 shrink-0 mt-0.5">
                  <Bell className="h-4 w-4 text-accent" />
                </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <h3 className="text-sm font-semibold">{a.title}</h3>
                    <Badge variant="secondary" className="text-[10px] capitalize">{a.targetRole}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{a.content}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    By {a.authorName} · {new Date(a.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default StudentAnnouncements;
