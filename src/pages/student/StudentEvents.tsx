import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { CalendarDays, Loader2, MapPin, Users } from "lucide-react";
import { getAllEvents, type EventRow } from "@/services/eventService";

type EventType = "academic" | "workshop" | "sports" | "cultural" | "other";
type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled";

interface EnrollmentRow {
  event_id: string;
  status: "enrolled" | "attended" | "dropped";
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

export default function StudentEvents() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([]);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<"all" | EventType>("all");
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (selectedCategory === "all") return events;
    return events.filter((e) => (e.event_type || "other") === selectedCategory);
  }, [events, selectedCategory]);

  const loadAll = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // Set student ID from user context
      setStudentId(user.id);

      // Load events from backend API
      const { success, data: eventsData, error: eventsError } = await getAllEvents();
      
      if (!success) throw new Error(eventsError);
      setEvents(eventsData || []);

      setError(null);
    } catch (error) {
      console.error("Failed to load events:", error);
      setError(extractErrorMessage(error, "Error Loading Events"));
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  const handleEnroll = async (eventId: string) => {
    if (!user?.id || !studentId) return;
    setMutatingId(eventId);
    try {
      const response = await fetch(`/api/events/${eventId}/enroll`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("kpt_token")}`,
        },
        body: JSON.stringify({ studentId: studentId }),
      });

      if (!response.ok) throw new Error("Failed to enroll in event");

      setEnrollments([...enrollments, { event_id: eventId, status: "enrolled" }]);
      toast({
        title: "Successfully enrolled",
        description: "You have been enrolled in this event.",
      });
    } catch (error) {
      console.error("Failed to enroll:", error);
      toast({
        title: "Enrollment failed",
        description: extractErrorMessage(error, "Failed to enroll in event"),
        variant: "destructive",
      });
    } finally {
      setMutatingId(null);
    }
  };

  const handleUnenroll = async (eventId: string) => {
    if (!user?.id || !studentId) return;
    setMutatingId(eventId);
    try {
      const response = await fetch(`/api/events/${eventId}/enroll`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("kpt_token")}`,
        },
        body: JSON.stringify({ studentId: studentId }),
      });

      if (!response.ok) throw new Error("Failed to unenroll from event");

      setEnrollments(enrollments.filter((e) => e.event_id !== eventId));
      toast({
        title: "Successfully unenrolled",
        description: "You have been unenrolled from this event.",
      });
    } catch (error) {
      console.error("Failed to unenroll:", error);
      toast({
        title: "Unenrollment failed",
        description: extractErrorMessage(error, "Failed to unenroll from event"),
        variant: "destructive",
      });
    } finally {
      setMutatingId(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const isEnrolled = (eventId: string) => {
    return enrollments.some((e) => e.event_id === eventId);
  };

  const getEventTypeColor = (type: EventType | null) => {
    switch (type) {
      case "academic":
        return "bg-blue-100 text-blue-800";
      case "workshop":
        return "bg-purple-100 text-purple-800";
      case "sports":
        return "bg-green-100 text-green-800";
      case "cultural":
        return "bg-pink-100 text-pink-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusBadge = (status: EventStatus) => {
    switch (status) {
      case "upcoming":
        return <Badge variant="secondary">Upcoming</Badge>;
      case "ongoing":
        return <Badge className="bg-blue-100 text-blue-800">Ongoing</Badge>;
      case "completed":
        return <Badge variant="outline">Completed</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Cancelled</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-muted animate-pulse rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 bg-muted animate-pulse rounded" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={loadAll} className="mt-4">
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Events & Activities"
        description="Stay updated with academic events and activities"
      />

      <div className="space-y-6">
        {/* Category Filter */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Event Categories</CardTitle>
            <CardDescription>Explore events by category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {[
                { value: "all", label: "All" },
                { value: "academic", label: "Academic" },
                { value: "workshop", label: "Workshops" },
                { value: "sports", label: "Sports" },
                { value: "cultural", label: "Social" },
                { value: "other", label: "Other" },
              ].map((category) => (
                <Button
                  key={category.value}
                  variant={selectedCategory === category.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedCategory(category.value as "all" | EventType)}
                >
                  {category.label}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Events Grid */}
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No upcoming events</h3>
              <p className="text-muted-foreground">Important events and deadlines</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((event) => (
              <Card key={event.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <CardTitle className="text-base line-clamp-2">{event.title}</CardTitle>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge className={getEventTypeColor(event.event_type)}>
                          {event.event_type || "Other"}
                        </Badge>
                        {getStatusBadge(event.status)}
                      </div>
                    </div>
                    {event.capacity && (
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Users className="h-4 w-4 mr-1" />
                        {event.enrolled_count || 0}/{event.capacity}
                      </div>
                    )}
                  </div>
                  {event.description && (
                    <CardDescription className="line-clamp-2 mt-2">
                      {event.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center text-sm text-muted-foreground">
                      <CalendarDays className="h-4 w-4 mr-2" />
                      {formatDate(event.event_date)}
                    </div>
                    {event.venue && (
                      <div className="flex items-center text-sm text-muted-foreground">
                        <MapPin className="h-4 w-4 mr-2" />
                        {event.venue}
                      </div>
                    )}
                    {studentId && (
                      <div className="pt-2">
                        {isEnrolled(event.id) ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleUnenroll(event.id)}
                            disabled={mutatingId === event.id}
                          >
                            {mutatingId === event.id ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Processing...
                              </>
                            ) : (
                              "Unenroll"
                            )}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => handleEnroll(event.id)}
                            disabled={mutatingId === event.id}
                          >
                            {mutatingId === event.id ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Processing...
                              </>
                            ) : (
                              "Enroll Now"
                            )}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
