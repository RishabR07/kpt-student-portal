import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "lucide-react";

export default function StudentEvents() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Events & Activities"
        description="Stay updated with academic events and activities"
      />

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Events</CardTitle>
            <CardDescription>Important events and deadlines</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8 text-muted-foreground">
              <Calendar className="mx-auto h-8 w-8 mb-2 opacity-50" />
              No upcoming events
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Event Categories</CardTitle>
            <CardDescription>Explore events by category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Academic</Badge>
              <Badge variant="outline">Workshops</Badge>
              <Badge variant="outline">Sports</Badge>
              <Badge variant="outline">Social</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
