import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function AdminAnnouncements() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Announcements"
          description="Post and manage announcements for all users"
        />
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          New Announcement
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Announcements</CardTitle>
          <CardDescription>View and manage all system announcements</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            No announcements posted yet. Create your first announcement.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
