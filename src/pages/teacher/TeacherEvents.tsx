import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { CalendarDays, Loader2, MapPin, Pencil, Plus, RefreshCw, Trash2, Users } from "lucide-react";
import {
  createEvent,
  deleteEvent,
  type EventRow,
  type EventStatus,
  type EventType,
  getAllEvents,
  updateEvent,
} from "@/services/eventService";

function toDateTimeLocal(value: string): string {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function TeacherEvents() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [showDialog, setShowDialog] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [includePast, setIncludePast] = useState(false);
  const [search, setSearch] = useState("");

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventType, setEventType] = useState<EventType>("academic");
  const [eventDate, setEventDate] = useState(""); // datetime-local
  const [location, setLocation] = useState("");
  const [capacity, setCapacity] = useState<string>("");
  const [status, setStatus] = useState<EventStatus>("upcoming");

  const isAdmin = user?.role === "admin";

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setEventType("academic");
    setEventDate("");
    setLocation("");
    setCapacity("");
    setStatus("upcoming");
  };

  const loadEvents = async () => {
    setLoading(true);
    const result = await getAllEvents();
    if (result.success) {
      setEvents(result.data);
    } else {
      toast({
        title: "Error Loading Events",
        description: result.error,
        variant: "destructive",
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return events.filter((e) => {
      if (!includePast) {
        if (e.status === "cancelled") return false;
        if (new Date(e.event_date).getTime() < now) return false;
      }

      if (!q) return true;
      const haystack = `${e.title} ${e.description || ""} ${e.location || ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [events, includePast, search]);

  const relevantUpcomingEvents = useMemo(() => {
    const now = Date.now();
    const uid = user?.id;
    return events
      .filter((e) => e.status !== "cancelled" && new Date(e.event_date).getTime() >= now)
      .filter((e) => e.event_type === "academic" || (uid ? e.organizer_id === uid : false))
      .slice(0, 10);
  }, [events, user?.id]);

  const calendarGroups = useMemo(() => {
    const groups = new Map<string, EventRow[]>();
    for (const e of visibleEvents) {
      const d = new Date(e.event_date);
      const key = d.toLocaleString(undefined, { month: "long", year: "numeric" });
      const existing = groups.get(key) || [];
      existing.push(e);
      groups.set(key, existing);
    }
    return Array.from(groups.entries()).map(([label, items]) => ({
      label,
      items: items.sort((a, b) => new Date(a.event_date).getTime() - new Date(b.event_date).getTime()),
    }));
  }, [visibleEvents]);

  const openCreate = () => {
    resetForm();
    setShowDialog(true);
  };

  const openEdit = (e: EventRow) => {
    setEditingId(e.id);
    setTitle(e.title || "");
    setDescription(e.description || "");
    setEventType((e.event_type || "academic") as EventType);
    setEventDate(e.event_date ? toDateTimeLocal(e.event_date) : "");
    setLocation(e.location || "");
    setCapacity(e.capacity === null || e.capacity === undefined ? "" : String(e.capacity));
    setStatus((e.status || "upcoming") as EventStatus);
    setShowDialog(true);
  };

  const canManageEvent = (e: EventRow) => {
    if (isAdmin) return true;
    if (!user?.id) return false;
    return e.organizer_id === user.id;
  };

  const handleSave = async () => {
    if (!user?.id) {
      toast({
        title: "Not Authenticated",
        description: "Please sign in again and retry.",
        variant: "destructive",
      });
      return;
    }

    if (!title.trim()) {
      toast({ title: "Validation Error", description: "Event title is required", variant: "destructive" });
      return;
    }
    if (!eventDate) {
      toast({ title: "Validation Error", description: "Event date/time is required", variant: "destructive" });
      return;
    }

    const parsedCapacity = capacity.trim() ? Number(capacity) : null;
    if (parsedCapacity !== null && Number.isNaN(parsedCapacity)) {
      toast({ title: "Validation Error", description: "Capacity must be a number", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() ? description.trim() : null,
        event_type: eventType,
        event_date: new Date(eventDate).toISOString(),
        location: location.trim() ? location.trim() : null,
        capacity: parsedCapacity,
        status,
      };

      const result = editingId ? await updateEvent(editingId, payload) : await createEvent(payload);
      if (!result.success) throw new Error(result.error);

      toast({ title: editingId ? "Event Updated" : "Event Created" });
      setShowDialog(false);
      resetForm();
      await loadEvents();
    } catch (error) {
      toast({
        title: editingId ? "Error Updating Event" : "Error Creating Event",
        description: error instanceof Error ? error.message : "Operation failed",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this event?")) return;
    const result = await deleteEvent(id);
    if (result.success) {
      setEvents((prev) => prev.filter((e) => e.id !== id));
      toast({ title: "Event Deleted" });
    } else {
      toast({ title: "Error Deleting Event", description: result.error, variant: "destructive" });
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
      <PageHeader
        title="Events"
        description="View and manage academic events"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" className="gap-2" onClick={loadEvents}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button className="gap-2 bg-accent text-accent-foreground hover:bg-accent/90" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create Event
            </Button>
          </div>
        }
      />

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Events</CardTitle>
            <CardDescription>Events relevant to your courses</CardDescription>
          </CardHeader>
          <CardContent>
            {relevantUpcomingEvents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No upcoming events</div>
            ) : (
              <div className="space-y-3">
                {relevantUpcomingEvents.map((e) => (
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
                        <Badge variant={e.status === "cancelled" ? "destructive" : "secondary"} className="capitalize">
                          {e.status}
                        </Badge>
                        {user?.id && e.organizer_id === user.id ? (
                          <Badge variant="secondary" className="text-xs">
                            My event
                          </Badge>
                        ) : null}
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

                    {canManageEvent(e) ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button variant="outline" size="sm" className="gap-2" onClick={() => openEdit(e)}>
                          <Pencil className="h-4 w-4" />
                          Edit
                        </Button>
                        <Button variant="destructive" size="sm" className="gap-2" onClick={() => handleDelete(e.id)}>
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Event Calendar</CardTitle>
              <CardDescription>All academic events and deadlines</CardDescription>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Label htmlFor="includePast" className="text-sm text-muted-foreground">
                Include past/cancelled
              </Label>
              <Switch id="includePast" checked={includePast} onCheckedChange={setIncludePast} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 pb-4">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search events…"
              />
            </div>

            {visibleEvents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">No events found</div>
            ) : (
              <div className="space-y-5">
                {calendarGroups.map((g) => (
                  <div key={g.label} className="space-y-2">
                    <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{g.label}</div>
                    <div className="space-y-3">
                      {g.items.map((e) => (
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
                              <Badge
                                variant={e.status === "cancelled" ? "destructive" : "secondary"}
                                className="capitalize"
                              >
                                {e.status}
                              </Badge>
                              {user?.id && e.organizer_id === user.id ? (
                                <Badge variant="secondary" className="text-xs">
                                  My event
                                </Badge>
                              ) : null}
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

                          {canManageEvent(e) ? (
                            <div className="flex items-center gap-2 shrink-0">
                              <Button variant="outline" size="sm" className="gap-2" onClick={() => openEdit(e)}>
                                <Pencil className="h-4 w-4" />
                                Edit
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                className="gap-2"
                                onClick={() => handleDelete(e.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                                Delete
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={showDialog}
        onOpenChange={(open) => {
          setShowDialog(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Event" : "Create Event"}</DialogTitle>
            <DialogDescription>Fill event details and save to publish changes.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event title" />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional details (agenda, notes, eligibility)"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Event Type</Label>
                <Select value={eventType} onValueChange={(v) => setEventType(v as EventType)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="academic">Academic</SelectItem>
                    <SelectItem value="workshop">Workshop</SelectItem>
                    <SelectItem value="sports">Sports</SelectItem>
                    <SelectItem value="cultural">Cultural</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-2">
                <Label>Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as EventStatus)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="upcoming">Upcoming</SelectItem>
                    <SelectItem value="ongoing">Ongoing</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="eventDate">Date & Time</Label>
                <Input
                  id="eventDate"
                  type="datetime-local"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="capacity">Capacity</Label>
                <Input
                  id="capacity"
                  inputMode="numeric"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  placeholder="Optional"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Optional (e.g., Auditorium, Lab 2)"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowDialog(false);
                  resetForm();
                }}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={saving}
                className="gap-2 bg-accent text-accent-foreground hover:bg-accent/90"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {editingId ? "Save Changes" : "Create Event"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
