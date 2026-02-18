import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Eye, Users, BookOpen, Calendar, Edit, Trash2 } from "lucide-react";
import { Loader2 } from "lucide-react";

interface Subject {
  id: string;
  code: string;
  name: string;
  description?: string;
  credits: number;
  semester: number;
  max_students?: number;
  created_at?: string;
}

interface SubjectDetailsDialogProps {
  subject: Subject;
  onDelete?: (subjectId: string) => void;
  onUpdate?: (subject: Subject) => void;
  deletingId?: string | null;
}

export function SubjectDetailsDialog({ 
  subject, 
  onDelete, 
  onUpdate,
  deletingId 
}: SubjectDetailsDialogProps) {
  const [open, setOpen] = useState(false);

  const formatDate = (dateString?: string) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="flex-1 text-xs">
          <Eye className="h-3.5 w-3.5 mr-1" />
          View Details
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-accent" />
            Subject Details
          </DialogTitle>
          <DialogDescription>
            Complete information about {subject.name}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Subject Header */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">{subject.name}</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">{subject.code}</p>
                </div>
                <Badge variant="outline" className="bg-accent/10 text-accent">
                  Semester {subject.semester}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {subject.description && (
                <p className="text-sm text-muted-foreground mb-4">
                  {subject.description}
                </p>
              )}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Credits:</span>
                  <span className="font-medium">{subject.credits}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Capacity:</span>
                  <span className="font-medium">{subject.max_students || 60} students</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Separator />

          {/* Additional Information */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-muted-foreground">Additional Information</h3>
            
            <div className="grid grid-cols-1 gap-3">
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Created On</span>
                </div>
                <span className="text-sm font-medium">{formatDate(subject.created_at)}</span>
              </div>
              
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Subject Code</span>
                </div>
                <Badge variant="outline">{subject.code}</Badge>
              </div>
              
              <div className="flex items-center justify-between p-3 rounded-lg bg-secondary/50">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Academic Level</span>
                </div>
                <span className="text-sm font-medium">Semester {subject.semester}</span>
              </div>
            </div>
          </div>

          <Separator />

          {/* Action Buttons */}
          <div className="flex gap-2 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                onUpdate?.(subject);
                setOpen(false);
              }}
            >
              <Edit className="h-4 w-4 mr-2" />
              Edit Subject
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => {
                onDelete?.(subject.id);
                setOpen(false);
              }}
              disabled={deletingId === subject.id}
            >
              {deletingId === subject.id ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Delete Subject
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
