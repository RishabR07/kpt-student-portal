import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Send, Trash2, Loader2, Bell } from "lucide-react";
import { supabase, supabaseAdmin } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Announcement {
  id: string;
  title: string;
  content: string;
  target_role: string;
  subject_id?: string;
  created_at: string;
  profiles?: {
    name: string;
  };
  subjects?: {
    name: string;
    code: string;
  };
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

const AdminAnnouncements = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showDialog, setShowDialog] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string; code: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const db = supabaseAdmin ?? supabase;

  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [targetRole, setTargetRole] = useState("all");

  // Load data
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const { data: subjectsData, error: subjectsError } = await db
          .from("subjects")
          .select("id, name, code")
          .order("name");

        if (subjectsError) {
          throw subjectsError;
        }
        setSubjects(subjectsData || []);

        const { data: announcementsData, error: announcementsError } = await db
          .from("announcements")
          .select("*, subjects(name, code), profiles!announcements_announced_by_profiles_fkey(name)")
          .order("created_at", { ascending: false });

        if (announcementsError) {
          console.error('Error fetching announcements:', announcementsError);
          throw announcementsError;
        }

        setAnnouncements(announcementsData || []);
      } catch (error) {
        console.error('Error loading data:', error);
        toast({
          title: "Error Loading Data",
          description: extractErrorMessage(error, "Failed to load announcements"),
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [toast]);

  // Create announcement
  const handleCreateAnnouncement = async () => {
    if (!title.trim() || !content.trim()) {
      toast({
        title: "Validation Error",
        description: "Title and content are required",
        variant: "destructive",
      });
      return;
    }

    console.log('Creating announcement with data:', {
      announced_by: user?.id,
      teacher_id: null,
      subject_id: selectedSubject === "all" ? null : selectedSubject,
      title: title.trim(),
      content: content.trim(),
      target_role: targetRole,
    });

    setPosting(true);
    try {
      const { error: insertError } = await db.from("announcements").insert({
        announced_by: user?.id,
        teacher_id: null,
        subject_id: selectedSubject === "all" ? null : selectedSubject,
        title: title.trim(),
        content: content.trim(),
        target_role: targetRole,
      });

      console.log('Insert result:', { error: insertError });

      if (insertError) {
        console.error('Supabase insert error details:', insertError);
        throw insertError;
      }

      // Refresh announcements
      const { data: newData, error: refreshError } = await db
        .from("announcements")
        .select("*, subjects(name, code), profiles!announcements_announced_by_profiles_fkey(name)")
        .order("created_at", { ascending: false });

      if (refreshError) {
        throw refreshError;
      }
      setAnnouncements(newData || []);

      // Reset form
      setTitle("");
      setContent("");
      setSelectedSubject("all");
      setTargetRole("all");
      setShowDialog(false);

      toast({
        title: "Announcement Created",
        description: "Your announcement has been published successfully",
      });
    } catch (error) {
      console.error('Error creating announcement:', error);
      toast({
        title: "Error Creating Announcement",
        description: extractErrorMessage(error, "Failed to create announcement"),
        variant: "destructive",
      });
    } finally {
      setPosting(false);
    }
  };

  // Delete announcement
  const handleDeleteAnnouncement = async (id: string) => {
    if (!confirm("Delete this announcement?")) return;

    try {
      const { error } = await db.from("announcements").delete().eq("id", id);

      if (error) {
        throw error;
      }

      setAnnouncements(prev => prev.filter(a => a.id !== id));
      toast({
        title: "Announcement Deleted",
        description: "The announcement has been deleted successfully",
      });
    } catch (error) {
      console.error('Error deleting announcement:', error);
      toast({
        title: "Error Deleting Announcement",
        description: extractErrorMessage(error, "Failed to delete announcement"),
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Announcements"
          description="Post and manage announcements for all users"
        />
        <Button 
          className="bg-accent text-accent-foreground hover:bg-accent/90 gap-2"
          onClick={() => setShowDialog(true)}
        >
          <Plus className="h-4 w-4" />
          New Announcement
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Announcements</CardTitle>
        </CardHeader>
        <CardContent>
          {announcements.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No announcements posted yet. Create your first announcement.
            </div>
          ) : (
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
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="text-[10px] capitalize">
                              {announcement.target_role}
                            </Badge>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => handleDeleteAnnouncement(announcement.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{announcement.content}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <p className="text-xs text-muted-foreground">
                            By {announcement.profiles?.name || "Admin"} · {new Date(announcement.created_at).toLocaleString()}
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
            </div>
          )}
        </CardContent>
      </Card>

      {/* New Announcement Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Announcement</DialogTitle>
            <DialogDescription>
              Post an announcement for students, teachers, or all users
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title *</label>
              <Input
                placeholder="Enter announcement title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Content *</label>
              <Textarea
                placeholder="Write your announcement message..."
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="text-sm font-medium">Target Audience</label>
                <Select value={targetRole} onValueChange={setTargetRole}>
                  <SelectTrigger className="w-40 mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Everyone</SelectItem>
                    <SelectItem value="student">Students</SelectItem>
                    <SelectItem value="teacher">Teachers</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">Subject (Optional)</label>
                <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                  <SelectTrigger className="w-52 mt-1">
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Subjects</SelectItem>
                    {subjects.map((subject) => (
                      <SelectItem key={subject.id} value={subject.id}>
                        {subject.name} ({subject.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowDialog(false)}>
                Cancel
              </Button>
              <Button 
                className="bg-accent text-accent-foreground hover:bg-accent/90"
                onClick={handleCreateAnnouncement}
                disabled={posting}
              >
                {posting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <Send className="h-4 w-4 mr-1" />
                )}
                {posting ? "Posting..." : "Post Announcement"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminAnnouncements;


