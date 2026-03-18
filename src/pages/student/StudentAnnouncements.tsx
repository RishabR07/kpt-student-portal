import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Bell } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { fetchStudentAnnouncements, type Announcement } from "@/services/studentService";

const StudentAnnouncements = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnnouncements = async () => {
      if (!user) return;
      
      try {
        setLoading(true);
        const announcementsData = await fetchStudentAnnouncements(user);
        setAnnouncements(announcementsData);
      } catch (error) {
        console.error('Error fetching announcements:', error);
        toast({
          title: "Error",
          description: "Failed to load announcements",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchAnnouncements();
  }, [user]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-muted animate-pulse rounded" />
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (announcements.length === 0) {
    return (
      <div>
        <PageHeader
          title="Announcements"
          description="Stay updated with the latest notices"
        />
        <div className="text-center py-12">
          <Bell className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No announcements posted yet.</h3>
          <p className="text-muted-foreground">Important updates will appear here</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Announcements"
        description="Stay updated with the latest notices"
      />

      <div className="space-y-4">
        {announcements.map((announcement) => (
          <Card key={announcement.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold mb-2">{announcement.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">
                    {announcement.content}
                  </p>
                </div>
                <div className="flex flex-col items-end ml-4">
                  <Badge variant="outline" className="mb-2">
                    Announcement
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {formatDate(announcement.createdAt)}
                  </span>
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
