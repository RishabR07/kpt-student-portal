import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { UserRole } from "@/types";
import { GraduationCap, Shield, BookOpen, User, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const roles: { role: UserRole; label: string; icon: typeof Shield; desc: string }[] = [
  { role: "admin", label: "Administrator", icon: Shield, desc: "Manage users, reports & analytics" },
  { role: "teacher", label: "Teacher", icon: BookOpen, desc: "Attendance, marks & subjects" },
  { role: "student", label: "Student", icon: User, desc: "View grades, attendance & reports" },
];

const Login = () => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { login, signup, user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(`/${user.role}`, { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Form submitted - isSignUp:", isSignUp, "email:", email);
    
    if (!email || !password) {
      console.warn("Missing email or password");
      toast({ title: "Error", description: "Please fill in all fields", variant: "destructive" });
      return;
    }

    setIsLoading(true);

    try {
      if (isSignUp) {
        if (!name) {
          toast({ title: "Error", description: "Please enter your name", variant: "destructive" });
          setIsLoading(false);
          return;
        }
        
        console.log("Calling signup...");
        const { error } = await signup(email, password, name, selectedRole, department);
        if (error) {
          console.error("Signup error response:", error);
          toast({ title: "Sign up failed", description: error, variant: "destructive" });
        } else {
          console.log("Signup successful");
          toast({ title: "Account created!", description: "You can now sign in.", variant: "default" });
          setIsSignUp(false);
          setEmail("");
          setPassword("");
          setName("");
          setDepartment("");
        }
      } else {
        console.log("Calling login...");
        const { error } = await login(email, password);
        if (error) {
          console.error("Login error response:", error);
          toast({ title: "Sign in failed", description: error, variant: "destructive" });
        } else {
          console.log("Login successful - waiting for auth state update");
          // Navigation handled by auth state change
        }
      }
    } catch (err) {
      console.error("Form submission error:", err);
      toast({ 
        title: "Error", 
        description: err instanceof Error ? err.message : "An unexpected error occurred", 
        variant: "destructive" 
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,hsl(var(--accent)/0.08),transparent_50%)]" />
      <div className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-accent/10 mb-4">
            <GraduationCap className="h-7 w-7 text-accent" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">KPT Student Portal</h1>
          <p className="text-sm text-muted-foreground mt-1">Academic Management System</p>
        </div>

        <Card className="shadow-lg border-border/50">
          <CardHeader className="pb-4">
            {isSignUp && (
              <>
                <p className="text-sm font-medium text-muted-foreground">Select your role</p>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {roles.map(({ role, label, icon: Icon }) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setSelectedRole(role)}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all text-xs font-medium ${
                        selectedRole === role
                          ? "border-accent bg-accent/10 text-accent"
                          : "border-border hover:border-accent/30 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
            {!isSignUp && (
              <p className="text-sm font-medium text-muted-foreground">Sign in to your account</p>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {isSignUp && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name</Label>
                    <Input
                      id="name"
                      placeholder="Enter your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="department">Department</Label>
                    <Input
                      id="department"
                      placeholder="e.g. Computer Science"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </div>
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder={`${selectedRole}@kpt.edu`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button
                type="submit"
                className="w-full bg-accent text-accent-foreground hover:bg-accent/90"
                disabled={isLoading}
              >
                {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {isSignUp ? "Create Account" : "Sign In"}
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => setIsSignUp(!isSignUp)}
                  className="text-accent hover:underline font-medium"
                >
                  {isSignUp ? "Sign In" : "Sign Up"}
                </button>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Login;
