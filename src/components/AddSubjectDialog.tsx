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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus } from "lucide-react";
import { addSubject, type SubjectData } from "@/services/subjectServicePHP";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface AddSubjectDialogProps {
  onSuccess?: () => void;
}

export function AddSubjectDialog({ onSuccess }: AddSubjectDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState<SubjectData>({
    code: "",
    name: "",
    description: "",
    credits: 3,
    semester: 1,
    max_students: 60,
  });

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "credits" || name === "semester" || name === "max_students" 
        ? parseInt(value) 
        : value,
    }));
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [name]: parseInt(value),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!formData.code.trim()) {
      setError("Subject code is required");
      return;
    }

    if (!formData.name.trim()) {
      setError("Subject name is required");
      return;
    }

    if (formData.credits < 1 || formData.credits > 10) {
      setError("Credits must be between 1 and 10");
      return;
    }

    setLoading(true);

    try {
      const result = await addSubject(formData);

      if (result.success) {
        setSuccess(true);
        setFormData({
          code: "",
          name: "",
          description: "",
          credits: 3,
          semester: 1,
          max_students: 60,
        });

        // Close dialog after 2 seconds
        setTimeout(() => {
          setOpen(false);
          setSuccess(false);
          onSuccess?.();
        }, 2000);
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-accent text-accent-foreground hover:bg-accent/90">
          <Plus className="h-4 w-4 mr-1" /> New Subject
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Subject</DialogTitle>
          <DialogDescription>
            Create a new subject. It will be automatically assigned to you as the teacher.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="border-green-200 bg-green-50">
              <AlertDescription className="text-green-800">
                ✅ Subject created successfully! Verifying in database...
              </AlertDescription>
            </Alert>
          )}

          {/* Subject Code */}
          <div className="space-y-2">
            <Label htmlFor="code">Subject Code *</Label>
            <Input
              id="code"
              name="code"
              placeholder="e.g., CS101, MATH201"
              value={formData.code}
              onChange={handleInputChange}
              disabled={loading}
              required
            />
            <p className="text-xs text-muted-foreground">
              Unique identifier for this subject (e.g., CS101)
            </p>
          </div>

          {/* Subject Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Subject Name *</Label>
            <Input
              id="name"
              name="name"
              placeholder="e.g., Data Structures and Algorithms"
              value={formData.name}
              onChange={handleInputChange}
              disabled={loading}
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              placeholder="Brief description of the subject..."
              value={formData.description}
              onChange={handleInputChange}
              disabled={loading}
              rows={3}
            />
          </div>

          {/* Credits and Semester Row */}
          <div className="grid grid-cols-2 gap-4">
            {/* Credits */}
            <div className="space-y-2">
              <Label htmlFor="credits">Credits *</Label>
              <Input
                id="credits"
                name="credits"
                type="number"
                min="1"
                max="10"
                value={formData.credits}
                onChange={handleInputChange}
                disabled={loading}
                required
              />
            </div>

            {/* Semester */}
            <div className="space-y-2">
              <Label htmlFor="semester">Semester *</Label>
              <Select
                value={formData.semester.toString()}
                onValueChange={(value) => handleSelectChange("semester", value)}
                disabled={loading}
              >
                <SelectTrigger id="semester">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <SelectItem key={sem} value={sem.toString()}>
                      Semester {sem}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Max Students */}
          <div className="space-y-2">
            <Label htmlFor="max_students">Max Students</Label>
            <Input
              id="max_students"
              name="max_students"
              type="number"
              min="1"
              value={formData.max_students}
              onChange={handleInputChange}
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground">Default is 60 students</p>
          </div>

          {/* Buttons */}
          <div className="flex gap-2 pt-4">
            <Button
              type="submit"
              disabled={loading}
              className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90"
            >
              {loading ? "Creating..." : "Create Subject"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
