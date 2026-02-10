import { useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { mockAnnouncements } from "@/data/mockData";
import { Plus, Send } from "lucide-react";

const TeacherAnnouncements = () => {
  const [showForm, setShowForm] = useState(false);
  const myAnnouncements = mockAnnouncements.filter((a) => a.authorId === "2");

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
            <Input placeholder="Announcement title" />
            <Textarea placeholder="Write your announcement..." rows={3} />
            <div className="flex items-center gap-3">
              <Select defaultValue="student">
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Students</SelectItem>
                  <SelectItem value="all">Everyone</SelectItem>
                </SelectContent>
              </Select>
              <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
                <Send className="h-4 w-4 mr-1" /> Post
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {myAnnouncements.map((a) => (
          <Card key={a.id}>
            <CardContent className="pt-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-semibold">{a.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{a.content}</p>
                  <p className="text-xs text-muted-foreground mt-2">{new Date(a.createdAt).toLocaleString()}</p>
                </div>
                <Badge variant="secondary" className="text-xs capitalize">{a.targetRole}</Badge>
              </div>
            </CardContent>
          </Card>
        ))}
        {myAnnouncements.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">No announcements yet.</p>
        )}
      </div>
    </div>
  );
};

export default TeacherAnnouncements;
