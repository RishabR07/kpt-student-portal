import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Bell } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { fetchStudentAnnouncements, type Announcement } from "@/services/studentService";

interface Announcement {
  id: string;
  title: string;
  content: string;
  target_role: string;
  created_at: string;
  announced_by?: string;
  profiles?: {
    name: string;
  };
  subjects?: {
    name: string;
    code: string;
  };
}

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

        let profileNameMap = new Map<string, string>();
        if (announcedByIds.length > 0) {
          const { data: profilesData, error: profilesError } = await supabase
            .from("profiles")
            .select("id, name")
            .in("id", announcedByIds);

          if (!profilesError && profilesData) {
            profileNameMap = new Map(profilesData.map((p) => [p.id, p.name || "Admin"]));
          }
        }

        const hydrated = rows.map((a: any) => ({
          ...a,
          profiles: a.announced_by ? { name: profileNameMap.get(a.announced_by) || "Admin" } : undefined,
        }));

        setAnnouncements(hydrated);
      } catch (error) {
        console.error('Error loading announcements:', error);
        toast({
          title: "Error Loading Announcements",
          description: error instanceof Error ? error.message : "Failed to load announcements",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchAnnouncements();
  }, [toast]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Announcements" description="Stay updated with the latest notices" />
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Announcements" description="Stay updated with the latest notices" />

      <div className="space-y-3">
        {announcements.map((announcement) => (
          <Card key={announcement.id} className="hover:shadow-md transition-shadow">
            <CardContent className="pt-5">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-accent/10 shrink-0 mt-0.5">
                  <Bell className="h-4 w-4 text-accent" />
                </div>
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <h3 className="text-sm font-semibold">{announcement.title}</h3>
                    <Badge variant="secondary" className="text-[10px] capitalize">
                      {announcement.target_role}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{announcement.content}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <p className="text-xs text-muted-foreground">
                      By {announcement.profiles?.name || 'Admin'} · {new Date(announcement.created_at).toLocaleString()}
                    </p>
                    {announcement.subjects && (
                      <Badge variant="outline" className="text-xs">
                        {announcement.subjects.name}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {announcements.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            No announcements posted yet.
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentAnnouncements;
