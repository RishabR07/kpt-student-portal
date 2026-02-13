import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "react-router-dom";
import {
  LayoutDashboard, Users, ClipboardList, BarChart3, Settings, BookOpen,
  UserCheck, FileText, Megaphone, GraduationCap, Calendar, Award, Calendar as CalendarIcon,
  Users2, UserPlus
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
} from "@/components/ui/sidebar";

const adminNav = [
  { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
  { title: "Users", url: "/admin/users", icon: Users },
  { title: "Attendance", url: "/admin/attendance", icon: ClipboardList },
  { title: "Events", url: "/admin/events", icon: CalendarIcon },
  { title: "Announcements", url: "/admin/announcements", icon: Megaphone },
  { title: "Analytics", url: "/admin/analytics", icon: BarChart3 },
];

const teacherNav = [
  { title: "Dashboard", url: "/teacher", icon: LayoutDashboard },
  { title: "Subjects", url: "/teacher/subjects", icon: BookOpen },
  { title: "Enrollments", url: "/teacher/enrollments", icon: Users2 },
  { title: "Bulk Enrollment", url: "/teacher/bulk-enrollment", icon: UserPlus },
  { title: "Marks", url: "/teacher/marks", icon: FileText },
  { title: "Attendance", url: "/teacher/attendance", icon: UserCheck },
  { title: "Events", url: "/teacher/events", icon: CalendarIcon },
  { title: "Announcements", url: "/teacher/announcements", icon: Megaphone },
];

const studentNav = [
  { title: "Dashboard", url: "/student", icon: LayoutDashboard },
  { title: "Enrollment", url: "/student/enrollment", icon: UserPlus },
  { title: "Marks", url: "/student/marks", icon: Award },
  { title: "Attendance", url: "/student/attendance", icon: Calendar },
  { title: "Events", url: "/student/events", icon: CalendarIcon },
  { title: "Announcements", url: "/student/announcements", icon: Megaphone },
];

const AppSidebar = () => {
  const { user } = useAuth();
  const location = useLocation();

  const navItems = user?.role === "admin" ? adminNav : user?.role === "teacher" ? teacherNav : studentNav;

  return (
    <Sidebar className="border-r-0">
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-7 w-7 text-sidebar-primary" />
          <div>
            <h2 className="font-bold text-sm text-sidebar-foreground">KPT Student Portal</h2>
            <p className="text-[10px] text-sidebar-muted">Academic Management System</p>
          </div>
        </div>
      </div>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-muted text-[10px] uppercase tracking-wider">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.url === `/${user?.role}`}
                      className="hover:bg-sidebar-accent/50"
                      activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
};

export default AppSidebar;
