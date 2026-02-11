import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function AdminEvents() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Events Management"
          description="Create and manage academic events and activities"
        />
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Create Event
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upcoming Events</CardTitle>
          <CardDescription>Manage all scheduled events and activities</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            No events scheduled yet. Create your first event to get started.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
