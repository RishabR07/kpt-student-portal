import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { Plus, Send, Trash2, Loader2 } from "lucide-react";
import { getTeacherId, getTeacherSubjectsList } from "@/services/teacherHelpers";
import { createAnnouncement, getTeacherAnnouncements, deleteAnnouncement } from "@/services/announcementService";

const TeacherAnnouncements = () => {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [subjects, setSubjects] = useState<{ id: string; code: string; name: string; semester: number }[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [targetRole, setTargetRole] = useState("students");

  const loadData = async () => {
    setLoading(true);
    try {
      const tid = await getTeacherId();
      if (!tid) { setLoading(false); return; }
      const [subs, announcementsResult] = await Promise.all([
        getTeacherSubjectsList(tid),
        getTeacherAnnouncements(),
      ]);
      setSubjects(subs);
      if (announcementsResult.success) setAnnouncements(announcementsResult.data);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const handlePost = async () => {
    if (!title.trim() || !content.trim()) {
      toast({ title: "Error", description: "Title and content are required", variant: "destructive" });
      return;
    }

    setPosting(true);
    const result = await createAnnouncement({
      title: title.trim(),
      content: content.trim(),
      subjectId: selectedSubject === "all" ? undefined : selectedSubject,
      targetRole,
    });
    setPosting(false);

    if (result.success) {
      toast({ title: "Announcement posted", description: "Your announcement has been published" });
      setTitle("");
      setContent("");
      setShowForm(false);
      loadData();
    } else {
      toast({ title: "Error", description: result.error, variant: "destructive" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this announcement?")) return;
    const result = await deleteAnnouncement(id);
    if (result.success) {
      setAnnouncements(prev => prev.filter(a => a.id !== id));
      toast({ title: "Deleted" });
    } else {
      toast({ title: "Error", description: result.error, variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div>
      <PageHeader
        title="Announcements"
        description="Post and manage announcements for students"
        actions={
          <Button className="bg-accent text-accent-foreground hover:bg-accent/90" onClick={() => setShowForm(!showForm)}>
            <Plus className="h-4 w-4 mr-1" /> New Announcement
          </Button>
        }
      />

      {showForm && (
        <Card className="mb-6">
          <CardHeader><CardTitle className="text-base">Create Announcement</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input placeholder="Announcement title" value={title} onChange={e => setTitle(e.target.value)} />
            <Textarea placeholder="Write your announcement..." rows={3} value={content} onChange={e => setContent(e.target.value)} />
            <div className="flex flex-wrap items-center gap-3">
              <Select value={selectedSubject} onValueChange={setSelectedSubject}>
                <SelectTrigger className="w-52">
                  <SelectValue placeholder="Subject (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Subjects</SelectItem>
                  {subjects.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name} ({s.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={targetRole} onValueChange={setTargetRole}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Everyone</SelectItem>
                  <SelectItem value="students">Students</SelectItem>
                  <SelectItem value="teachers">Teachers</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
              <Button className="bg-accent text-accent-foreground hover:bg-accent/90" onClick={handlePost} disabled={posting}>
                {posting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
                Post
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {announcements.map(a => (
          <Card key={a.id}>
            <CardContent className="pt-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold">{a.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{a.content}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p>
                    {a.subjects && (
                      <Badge variant="outline" className="text-xs">{a.subjects.name}</Badge>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs capitalize">{a.target_role}</Badge>
                  <Button variant="ghost" size="sm" onClick={() => handleDelete(a.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {announcements.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">No announcements yet.</p>
        )}
      </div>
    </div>
  );
};

export default TeacherAnnouncements;
