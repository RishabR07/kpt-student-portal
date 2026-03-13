import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { SignIn, useUser } from "@clerk/clerk-react";
import { useAuth } from "@/contexts/AuthContext";
import { GraduationCap } from "lucide-react";

const Login = () => {
  const { user, isAuthenticated } = useAuth();
  const { isLoaded } = useUser();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(`/${user.role}`, { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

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

        {isLoaded && (
          <div className="flex justify-center">
            <SignIn
              routing="hash"
              appearance={{
                elements: {
                  rootBox: "w-full",
                  card: "shadow-lg border border-border/50 rounded-xl",
                  headerTitle: "text-foreground",
                  headerSubtitle: "text-muted-foreground",
                  formButtonPrimary: "bg-accent text-accent-foreground hover:bg-accent/90",
                  formFieldInput: "border-border bg-background text-foreground",
                  formFieldLabel: "text-foreground",
                  footerActionLink: "text-accent hover:text-accent/80",
                },
              }}
            />
          </div>
        )}

        <p className="text-xs text-center text-muted-foreground mt-6">
          After signing in, an admin must assign your role (student/teacher/admin) in Clerk user metadata.
        </p>
      </div>
    </div>
  );
};

export default Login;
