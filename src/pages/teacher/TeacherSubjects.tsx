import PageHeader from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { mockSubjects } from "@/data/mockData";
import { Button } from "@/components/ui/button";
import { Plus, Users, BookOpen } from "lucide-react";

const TeacherSubjects = () => {
  const mySubjects = mockSubjects.filter((s) => s.teacherId === "2");

  return (
    <div>
      <PageHeader
        title="My Subjects"
        description="Manage your subjects and enrolled students"
        actions={
          <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
            <Plus className="h-4 w-4 mr-1" /> New Subject
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {mySubjects.map((sub) => (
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
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Users className="h-3.5 w-3.5" />
                  {sub.enrolledStudents} students
                </div>
                <span className="text-xs text-muted-foreground">Sem {sub.semester}</span>
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="outline" size="sm" className="flex-1 text-xs">View Details</Button>
                <Button variant="outline" size="sm" className="flex-1 text-xs">Manage Students</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default TeacherSubjects;
