import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { CalendarDays, Loader2, MapPin, Users } from "lucide-react";

type EventType = "academic" | "workshop" | "sports" | "cultural" | "other";
type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled";

interface EventRow {
  id: string;
  title: string;
  description: string | null;
  event_type: EventType | null;
  event_date: string;
  location: string | null;
  organizer_id: string | null;
  capacity: number | null;
  enrolled_count: number | null;
  status: EventStatus;
}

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

  const enrollmentByEventId = useMemo(() => {
    return new Map(enrollments.map((e) => [e.event_id, e]));
  }, [enrollments]);

  const upcomingEvents = useMemo(() => {
    const now = Date.now();
    const filtered = events
      .filter((e) => e.status !== "cancelled")
      .filter((e) => new Date(e.event_date).getTime() >= now);

    if (selectedCategory === "all") return filtered;
    return filtered.filter((e) => (e.event_type || "other") === selectedCategory);
  }, [events, selectedCategory]);

  const loadAll = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data: studentData, error: studentError } = await supabase
        .from("students")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (studentError) throw studentError;
      const sid = (studentData as { id: string } | null)?.id ?? null;
      setStudentId(sid);

      const { data: eventsData, error: eventsError } = await supabase
        .from("events")
        .select("id, title, description, event_type, event_date, location, organizer_id, capacity, enrolled_count, status")
        .order("event_date", { ascending: true });

      if (eventsError) throw eventsError;
      setEvents((eventsData || []) as EventRow[]);

      if (sid) {
        const { data: enrollmentData, error: enrollmentError } = await supabase
          .from("event_enrollments")
          .select("event_id, status")
          .eq("student_id", sid);

        if (enrollmentError) throw enrollmentError;
        setEnrollments((enrollmentData || []) as EnrollmentRow[]);
      } else {
        setEnrollments([]);
      }
    } catch (error) {
      toast({
        title: "Error Loading Events",
        description: extractErrorMessage(error, "Failed to load events"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const refreshEvents = async () => {
    try {
      const { data: eventsData, error: eventsError } = await supabase
        .from("events")
        .select("id, title, description, event_type, event_date, location, organizer_id, capacity, enrolled_count, status")
        .order("event_date", { ascending: true });

      if (eventsError) throw eventsError;
      setEvents((eventsData || []) as EventRow[]);
    } catch (error) {
      toast({
        title: "Error Refreshing Events",
        description: extractErrorMessage(error, "Failed to refresh events"),
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleEnroll = async (eventId: string) => {
    if (!studentId) {
      toast({
        title: "Profile Missing",
        description: "Student profile not found. Please contact admin.",
        variant: "destructive",
      });
      return;
    }

    setMutatingId(eventId);
    try {
      const { error } = await supabase
        .from("event_enrollments")
        .upsert({ event_id: eventId, student_id: studentId, status: "enrolled" }, { onConflict: "event_id,student_id" });

      if (error) throw error;

      setEnrollments((prev) => {
        const next = prev.filter((e) => e.event_id !== eventId);
        next.push({ event_id: eventId, status: "enrolled" });
        return next;
      });

      toast({ title: "Enrolled", description: "You are enrolled for this event." });
      await refreshEvents();
    } catch (error) {
      toast({
        title: "Enrollment Failed",
        description: extractErrorMessage(error, "Could not enroll"),
        variant: "destructive",
      });
    } finally {
      setMutatingId(null);
    }
  };

  const handleDrop = async (eventId: string) => {
    if (!studentId) return;
    setMutatingId(eventId);
    try {
      const { error } = await supabase
        .from("event_enrollments")
        .update({ status: "dropped" })
        .eq("event_id", eventId)
        .eq("student_id", studentId);

      if (error) throw error;

      setEnrollments((prev) => prev.map((e) => (e.event_id === eventId ? { ...e, status: "dropped" } : e)));
      toast({ title: "Dropped", description: "You have dropped this event." });
      await refreshEvents();
    } catch (error) {
      toast({
        title: "Drop Failed",
        description: extractErrorMessage(error, "Could not drop enrollment"),
        variant: "destructive",
      });
    } finally {
      setMutatingId(null);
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
      <PageHeader title="Events & Activities" description="Stay updated with academic events and activities" />

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Events</CardTitle>
            <CardDescription>Important events and deadlines</CardDescription>
          </CardHeader>
          <CardContent>
            {upcomingEvents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CalendarDays className="mx-auto h-8 w-8 mb-2 opacity-50" />
                No upcoming events
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingEvents.map((e) => {
                  const enrollment = enrollmentByEventId.get(e.id);
                  const isEnrolled = enrollment?.status === "enrolled" || enrollment?.status === "attended";
                  const isDropped = enrollment?.status === "dropped";
                  const isBusy = mutatingId === e.id;

                  return (
                    <div
                      key={e.id}
                      className="rounded-lg border bg-card px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="font-semibold truncate">{e.title}</div>
                          <Badge variant="outline" className="capitalize">
                            {e.event_type || "other"}
                          </Badge>
                          <Badge variant="secondary" className="capitalize">
                            {e.status}
                          </Badge>
                          {isEnrolled ? <Badge className="bg-accent text-accent-foreground">Enrolled</Badge> : null}
                          {isDropped ? <Badge variant="outline">Dropped</Badge> : null}
                        </div>

                        {e.description ? (
                          <div className="text-sm text-muted-foreground mt-1 line-clamp-2">{e.description}</div>
                        ) : null}

                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                          <div className="inline-flex items-center gap-1">
                            <CalendarDays className="h-4 w-4" />
                            {new Date(e.event_date).toLocaleString()}
                          </div>
                          {e.location ? (
                            <div className="inline-flex items-center gap-1">
                              <MapPin className="h-4 w-4" />
                              {e.location}
                            </div>
                          ) : null}
                          <div className="inline-flex items-center gap-1">
                            <Users className="h-4 w-4" />
                            {e.enrolled_count ?? 0}
                            {typeof e.capacity === "number" ? ` / ${e.capacity}` : ""}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isEnrolled ? (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isBusy || enrollment?.status === "attended"}
                            onClick={() => handleDrop(e.id)}
                          >
                            {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Drop"}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            className="bg-accent text-accent-foreground hover:bg-accent/90"
                            disabled={isBusy}
                            onClick={() => handleEnroll(e.id)}
                          >
                            {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enroll"}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Event Categories</CardTitle>
            <CardDescription>Explore events by category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setSelectedCategory("all")}>
                <Badge variant={selectedCategory === "all" ? "default" : "outline"}>All</Badge>
              </button>
              <button type="button" onClick={() => setSelectedCategory("academic")}>
                <Badge variant={selectedCategory === "academic" ? "default" : "outline"}>Academic</Badge>
              </button>
              <button type="button" onClick={() => setSelectedCategory("workshop")}>
                <Badge variant={selectedCategory === "workshop" ? "default" : "outline"}>Workshops</Badge>
              </button>
              <button type="button" onClick={() => setSelectedCategory("sports")}>
                <Badge variant={selectedCategory === "sports" ? "default" : "outline"}>Sports</Badge>
              </button>
              <button type="button" onClick={() => setSelectedCategory("cultural")}>
                <Badge variant={selectedCategory === "cultural" ? "default" : "outline"}>Social</Badge>
              </button>
              <button type="button" onClick={() => setSelectedCategory("other")}>
                <Badge variant={selectedCategory === "other" ? "default" : "outline"}>Other</Badge>
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
