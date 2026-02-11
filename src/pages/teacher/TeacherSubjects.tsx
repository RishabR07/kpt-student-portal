import { useState, useEffect } from "react";
import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, BookOpen, Loader2, Trash2 } from "lucide-react";
import { AddSubjectDialog } from "@/components/AddSubjectDialog";
import { BulkEnrollDialog } from "@/components/BulkEnrollDialog";
import { getTeacherSubjects, deleteSubject } from "@/services/subjectService";
import { Alert, AlertDescription } from "@/components/ui/alert";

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

const TeacherSubjects = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadSubjects = async () => {
    setLoading(true);
    setError(null);
    const result = await getTeacherSubjects();

    if (result.success) {
      setSubjects(result.subjects as Subject[]);
    } else {
      setError(result.message || "Failed to load subjects");
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const handleDeleteSubject = async (subjectId: string) => {
    if (!confirm("Are you sure you want to delete this subject?")) return;

    setDeletingId(subjectId);
    const result = await deleteSubject(subjectId);

    if (result.success) {
      setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
    } else {
      setError(result.message);
    }
    setDeletingId(null);
  };

  return (
    <div>
      <PageHeader
        title="My Subjects"
        description="Manage your subjects and enrolled students"
        actions={<AddSubjectDialog onSuccess={loadSubjects} />}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-12">
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p>Loading subjects...</p>
            </div>
          </div>
        ) : error ? (
          <Alert variant="destructive" className="col-span-full">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : subjects.length === 0 ? (
          <div className="col-span-full flex items-center justify-center py-12">
            <div className="text-center">
              <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground mb-4">No subjects yet</p>
              <p className="text-sm text-muted-foreground mb-6">
                Create your first subject to get started
              </p>
              <AddSubjectDialog onSuccess={loadSubjects} />
            </div>
          </div>
        ) : (
          subjects.map((sub) => (
            <Card key={sub.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{sub.name}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">{sub.code}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-accent/10">
                    <BookOpen className="h-4 w-4 text-accent" />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between text-sm mb-3">
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Users className="h-3.5 w-3.5" />
                    {sub.max_students || 60} capacity
                  </div>
                  <span className="text-xs text-muted-foreground">Sem {sub.semester}</span>
                </div>
                {sub.description && (
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                    {sub.description}
                  </p>
                )}
                <div className="text-xs text-muted-foreground mb-3">
                  <p>Credits: {sub.credits}</p>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1 text-xs">
                      View Details
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 text-xs text-destructive hover:text-destructive"
                      onClick={() => handleDeleteSubject(sub.id)}
                      disabled={deletingId === sub.id}
                    >
                      {deletingId === sub.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                  <BulkEnrollDialog
                    subjectId={sub.id}
                    subjectCode={sub.code}
                    subjectName={sub.name}
                    onSuccess={() => loadSubjects()}
                  />
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};

export default TeacherSubjects;
